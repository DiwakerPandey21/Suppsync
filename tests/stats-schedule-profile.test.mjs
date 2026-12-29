import test from 'node:test'
import assert from 'node:assert/strict'

import {
    XP_PER_LEVEL,
    computeCurrentStreak,
    computeDailyAdherenceMap,
    computeLevelFromXp,
    computeWindowAdherencePct,
} from '../src/lib/stats-helpers.ts'
import { classifyTimeSlot, findDuplicateSlotSchedules } from '../src/lib/schedule-helpers.ts'
import { buildTimelineSlots } from '../src/lib/library-helpers.ts'
import { resolveProfileIdentity } from '../src/lib/profile-helpers.ts'

test('computeLevelFromXp calculates levels, progress, titles, and clamps negative/invalid XP', () => {
    assert.equal(XP_PER_LEVEL, 200)

    const cases = [
        { input: 0, level: 1, xp: 0, xpInLevel: 0, progressPct: 0, title: 'Starter' },
        { input: 199, level: 1, xp: 199, xpInLevel: 199, progressPct: 100, title: 'Starter' },
        { input: 200, level: 2, xp: 200, xpInLevel: 0, progressPct: 0, title: 'Starter' },
        { input: 450, level: 3, xp: 450, xpInLevel: 50, progressPct: 25, title: 'Consistent' },
        { input: -50, level: 1, xp: 0, xpInLevel: 0, progressPct: 0, title: 'Starter' },
        { input: -1, level: 1, xp: 0, xpInLevel: 0, progressPct: 0, title: 'Starter' },
        { input: Number.NaN, level: 1, xp: 0, xpInLevel: 0, progressPct: 0, title: 'Starter' },
    ]

    for (const c of cases) {
        const res = computeLevelFromXp(c.input)
        assert.deepEqual(
            res,
            {
                level: c.level,
                xp: c.xp,
                xpInLevel: c.xpInLevel,
                xpPerLevel: XP_PER_LEVEL,
                progressPct: c.progressPct,
                title: c.title,
            },
            `XP case: ${String(c.input)}`
        )
    }
})

test('computeCurrentStreak handles empty, today/yesterday, consecutive runs, gaps, and duplicate dates', () => {
    const today = '2026-12-28'

    assert.equal(computeCurrentStreak([], today), 0)
    assert.equal(computeCurrentStreak(['2026-12-28'], today), 1)
    assert.equal(computeCurrentStreak(['2026-12-27'], today), 1)
    assert.equal(
        computeCurrentStreak(['2026-12-28', '2026-12-27', '2026-12-26', '2026-12-25'], today),
        4
    )
    assert.equal(
        computeCurrentStreak(['2026-12-27', '2026-12-26', '2026-12-25'], today),
        3
    )
    // Gap on 2026-12-26 breaks streak before 2026-12-25
    assert.equal(
        computeCurrentStreak(['2026-12-28', '2026-12-27', '2026-12-25', '2026-12-24'], today),
        2
    )
    // Duplicate dates (including ISO timestamps) are deduplicated
    assert.equal(
        computeCurrentStreak(
            [
                '2026-12-28',
                '2026-12-28',
                '2026-12-27',
                '2026-12-27T08:30:00Z',
                '2026-12-26',
            ],
            today
        ),
        3
    )
})

test('computeDailyAdherenceMap & computeWindowAdherencePct compute accurate window averages and cap daily logs at 100%', () => {
    const today = '2026-12-28'

    // 0 active schedules -> window returns null, daily map returns 0%
    assert.equal(computeWindowAdherencePct([{ log_date: today }], 0, 7, today), null)
    const zeroMap = computeDailyAdherenceMap([{ log_date: today }], 0, 7, today)
    assert.equal(zeroMap.length, 7)
    assert.ok(zeroMap.every((pt) => pt.percentage === 0))

    // 1 active day out of 7 with 2 schedules -> ~14% (NOT 100%)
    const oneDayLogs = [{ log_date: today }, { log_date: today }]
    assert.equal(computeWindowAdherencePct(oneDayLogs, 2, 7, today), 14)

    // 7/7 days with 2 logs per day for 2 schedules -> 100%
    const sevenDates = [
        '2026-12-22',
        '2026-12-23',
        '2026-12-24',
        '2026-12-25',
        '2026-12-26',
        '2026-12-27',
        '2026-12-28',
    ]
    const fullWeekLogs = sevenDates.flatMap((d) => [{ log_date: d }, { log_date: d }])
    assert.equal(computeWindowAdherencePct(fullWeekLogs, 2, 7, today), 100)

    // Capping >100% logs per day at 100%
    const overLoggedSingleDay = Array.from({ length: 6 }, () => ({ log_date: today }))
    const overLoggedMap = computeDailyAdherenceMap(overLoggedSingleDay, 2, 7, today)
    assert.equal(overLoggedMap[6].takenCount, 6)
    assert.equal(overLoggedMap[6].percentage, 100)
    assert.equal(computeWindowAdherencePct(overLoggedSingleDay, 2, 7, today), 14)

    const overLoggedFullWeek = sevenDates.flatMap((d) =>
        Array.from({ length: 5 }, () => ({ log_date: d }))
    )
    assert.equal(computeWindowAdherencePct(overLoggedFullWeek, 2, 7, today), 100)
})

test('classifyTimeSlot maps canonical labels, workout timings, anytime fallback, and trigger types', () => {
    const cases = [
        [{ time_of_day: 'Morning' }, 'Morning'],
        [{ time_of_day: 'Afternoon' }, 'Afternoon'],
        [{ time_of_day: 'Evening' }, 'Evening'],
        [{ time_of_day: 'Night' }, 'Night'],
        [{ time_of_day: 'Breakfast AM' }, 'Morning'],
        [{ time_of_day: 'Pre-Workout' }, 'Afternoon'],
        [{ time_of_day: 'Post-Workout' }, 'Evening'],
        [{ time_of_day: 'Bedtime' }, 'Night'],
        [{ time_of_day: 'anytime' }, 'Morning'],
        [{ trigger_type: 'sunrise' }, 'Morning'],
        [{ trigger_type: 'solar_noon' }, 'Afternoon'],
        [{ trigger_type: 'sunset' }, 'Evening'],
        [null, 'Morning'],
    ]

    for (const [input, expected] of cases) {
        assert.equal(
            classifyTimeSlot(input),
            expected,
            `classifyTimeSlot(${JSON.stringify(input)})`
        )
    }
})

test('findDuplicateSlotSchedules detects active same-slot matches and ignores inactive, different supplements, or excluded IDs', () => {
    const schedules = [
        { id: 'sc-active-morning', supplement_id: 'sup-1', is_active: true, time_of_day: 'Morning' },
        { id: 'sc-inactive-morning', supplement_id: 'sup-1', is_active: false, time_of_day: 'Breakfast AM' },
        { id: 'sc-other-supp', supplement_id: 'sup-2', is_active: true, time_of_day: 'Morning' },
        { id: 'sc-active-sunset', supplement_id: 'sup-1', is_active: true, trigger_type: 'sunset' },
    ]

    const dupMorning = findDuplicateSlotSchedules(schedules, {
        supplementId: 'sup-1',
        timeOfDay: 'Breakfast AM',
    })
    assert.deepEqual(
        dupMorning.map((s) => s.id),
        ['sc-active-morning']
    )

    const dupExcluded = findDuplicateSlotSchedules(schedules, {
        supplementId: 'sup-1',
        timeOfDay: 'Morning',
        excludeScheduleId: 'sc-active-morning',
    })
    assert.deepEqual(dupExcluded, [])

    const dupEvening = findDuplicateSlotSchedules(schedules, {
        supplementId: 'sup-1',
        timeOfDay: 'Post-Workout',
    })
    assert.deepEqual(
        dupEvening.map((s) => s.id),
        ['sc-active-sunset']
    )
})

test('buildTimelineSlots excludes is_active: false and preserves undefined is_active', () => {
    const sup = {
        id: 'sup-1',
        name: 'Creatine',
        brand: 'Thorne',
        category: 'Recovery',
        color_hex: '#445642',
        form: 'Powder',
    }

    const slots = buildTimelineSlots([
        {
            id: 'sc-active',
            supplement_id: 'sup-1',
            time_of_day: 'Morning',
            dosage_unit: 'g',
            dosage_amount: 5,
            is_active: true,
            supplements: sup,
        },
        {
            id: 'sc-inactive',
            supplement_id: 'sup-1',
            time_of_day: 'Afternoon',
            dosage_unit: 'g',
            dosage_amount: 5,
            is_active: false,
            supplements: sup,
        },
        {
            id: 'sc-undefined-active',
            supplement_id: 'sup-1',
            time_of_day: 'Bedtime',
            dosage_unit: 'g',
            dosage_amount: 5,
            is_active: undefined,
            supplements: sup,
        },
    ])

    assert.deepEqual(
        slots.Morning.map((s) => s.id),
        ['sc-active']
    )
    assert.deepEqual(slots.Afternoon, [])
    assert.deepEqual(slots.Evening, [])
    assert.deepEqual(
        slots.Night.map((s) => s.id),
        ['sc-undefined-active']
    )
})

test('resolveProfileIdentity prefers real profile, falls back to auth metadata/email, and handles missing fields', () => {
    // Real profile overrides auth metadata
    const custom = resolveProfileIdentity(
        {
            display_name: 'Alex Rivera',
            username: 'arivera',
            bio: 'Powerlifting and longevity.',
            created_at: '2025-03-15T12:00:00Z',
        },
        {
            email: 'old.handle@example.com',
            created_at: '2024-01-01T00:00:00Z',
            user_metadata: { full_name: 'Metadata Name' },
        }
    )
    assert.equal(custom.displayName, 'Alex Rivera')
    assert.equal(custom.username, 'arivera')
    assert.equal(custom.bio, 'Powerlifting and longevity.')
    assert.equal(custom.memberSince, 'March 2025')
    assert.equal(custom.hasCustomProfile, true)

    // Empty profile falls back to user_metadata.full_name, email prefix, and auth created_at
    const fromMeta = resolveProfileIdentity(
        { display_name: '  ', username: null, bio: '' },
        {
            email: 'Jordan.Lee@example.com',
            created_at: '2026-06-10T00:00:00Z',
            user_metadata: { full_name: 'Jordan Lee' },
        }
    )
    assert.equal(fromMeta.displayName, 'Jordan Lee')
    assert.equal(fromMeta.username, 'jordan_lee')
    assert.equal(fromMeta.memberSince, 'June 2026')
    assert.equal(fromMeta.hasCustomProfile, false)

    // Email-only fallback when user_metadata lacks name
    const fromEmail = resolveProfileIdentity(null, {
        email: 'sam.chen+gym@example.com',
        created_at: '2026-01-15T00:00:00Z',
        user_metadata: {},
    })
    assert.equal(fromEmail.displayName, 'sam.chen+gym')
    assert.equal(fromEmail.username, 'sam_chen_gym')
    assert.equal(fromEmail.memberSince, 'January 2026')
    assert.equal(fromEmail.hasCustomProfile, false)

    // Completely missing fields do not throw
    const missing = resolveProfileIdentity(undefined, undefined)
    assert.deepEqual(missing, {
        displayName: 'SuppSync Member',
        username: 'suppsync_member',
        bio: 'Tracking daily supplements and training consistency.',
        memberSince: '—',
        hasCustomProfile: false,
    })
})
