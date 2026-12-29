import test from 'node:test'
import assert from 'node:assert/strict'

import {
    XP_PER_LEVEL,
    computeCurrentStreak,
    computeDailyAdherenceMap,
    computeLevelFromXp,
    computeWindowAdherencePct,
    getLocalDateString,
} from '../src/lib/stats-helpers.ts'
import {
    classifyTimeSlot,
    findDuplicateSlotSchedules,
    groupDuplicateSlotSchedules,
} from '../src/lib/schedule-helpers.ts'
import { buildTimelineSlots } from '../src/lib/library-helpers.ts'
import { resolveProfileIdentity } from '../src/lib/profile-helpers.ts'

test('getLocalDateString respects explicit IANA timeZone across midnight boundaries (Asia/Kolkata)', () => {
    // 2026-12-29T18:31:00Z is 2026-12-30 00:01:00 in Asia/Kolkata (UTC+5:30)
    const justAfterIstMidnight = new Date('2026-12-29T18:31:00Z')
    assert.equal(getLocalDateString(justAfterIstMidnight, 'Asia/Kolkata'), '2026-12-30')
    assert.equal(getLocalDateString(justAfterIstMidnight, 'UTC'), '2026-12-29')

    // 2026-12-29T18:29:00Z is 2026-12-29 23:59:00 in Asia/Kolkata
    const justBeforeIstMidnight = new Date('2026-12-29T18:29:00Z')
    assert.equal(getLocalDateString(justBeforeIstMidnight, 'Asia/Kolkata'), '2026-12-29')
})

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

test('computeCurrentStreak handles empty, today/yesterday, consecutive runs, gaps, duplicate dates, and IST rollover', () => {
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
    assert.equal(
        computeCurrentStreak(['2026-12-28', '2026-12-27', '2026-12-25', '2026-12-24'], today),
        2
    )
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

    // Asia/Kolkata just after midnight: 2026-12-29 is unfinished yesterday's streak still alive on 2026-12-30
    const istToday = getLocalDateString(new Date('2026-12-29T18:31:00Z'), 'Asia/Kolkata')
    assert.equal(istToday, '2026-12-30')
    assert.equal(
        computeCurrentStreak(['2026-12-29', '2026-12-28'], istToday, 'Asia/Kolkata'),
        2
    )
})

test('computeDailyAdherenceMap & computeWindowAdherencePct exclude pre-schedule days and count zero-log days after creation', () => {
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

    // Schedule objects with created_at exclude days before the schedule existed
    const newlyCreatedSchedules = [
        { created_at: '2026-12-27T08:00:00Z', is_active: true },
        { created_at: '2026-12-20T08:00:00Z', is_active: false },
    ]
    // Eligible days: 2026-12-27 (0 taken / 1) and 2026-12-28 (1 taken / 1) -> 50% (not 14%)
    assert.equal(
        computeWindowAdherencePct([{ log_date: '2026-12-28' }], newlyCreatedSchedules, 7, today, 'UTC'),
        50
    )
    // If schedule was created in the future relative to window, return null
    assert.equal(
        computeWindowAdherencePct(
            [{ log_date: '2026-12-28' }],
            [{ created_at: '2026-12-29T00:00:00Z', is_active: true }],
            7,
            today,
            'UTC'
        ),
        null
    )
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

test('findDuplicateSlotSchedules and groupDuplicateSlotSchedules detect duplicates and sum matching units only', () => {
    const schedules = [
        {
            id: 'sc-active-morning',
            supplement_id: 'sup-1',
            is_active: true,
            time_of_day: 'Morning',
            dosage_amount: 200,
            dosage_unit: 'mg',
            supplements: { id: 'sup-1', name: 'Magnesium' },
        },
        {
            id: 'sc-dup-morning',
            supplement_id: 'sup-1',
            is_active: true,
            time_of_day: 'Breakfast AM',
            dosage_amount: 100,
            dosage_unit: 'MG',
            supplements: { id: 'sup-1', name: 'Magnesium' },
        },
        {
            id: 'sc-inactive-morning',
            supplement_id: 'sup-1',
            is_active: false,
            time_of_day: 'Breakfast AM',
            dosage_amount: 100,
            dosage_unit: 'mg',
            supplements: { id: 'sup-1', name: 'Magnesium' },
        },
        {
            id: 'sc-other-supp',
            supplement_id: 'sup-2',
            is_active: true,
            time_of_day: 'Morning',
            dosage_amount: 5,
            dosage_unit: 'g',
            supplements: { id: 'sup-2', name: 'Creatine' },
        },
        {
            id: 'sc-mismatch-1',
            supplement_id: 'sup-2',
            is_active: true,
            time_of_day: 'Breakfast AM',
            dosage_amount: 1,
            dosage_unit: 'scoop',
            supplements: { id: 'sup-2', name: 'Creatine' },
        },
        {
            id: 'sc-active-sunset',
            supplement_id: 'sup-1',
            is_active: true,
            trigger_type: 'sunset',
            dosage_amount: 200,
            dosage_unit: 'mg',
            supplements: { id: 'sup-1', name: 'Magnesium' },
        },
    ]

    const dupMorning = findDuplicateSlotSchedules(schedules, {
        supplementId: 'sup-1',
        timeOfDay: 'Breakfast AM',
    })
    assert.deepEqual(
        dupMorning.map((s) => s.id),
        ['sc-active-morning', 'sc-dup-morning']
    )

    const dupExcluded = findDuplicateSlotSchedules(schedules, {
        supplementId: 'sup-1',
        timeOfDay: 'Morning',
        excludeScheduleId: 'sc-active-morning',
    })
    assert.deepEqual(
        dupExcluded.map((s) => s.id),
        ['sc-dup-morning']
    )

    const grouped = groupDuplicateSlotSchedules(schedules)
    const magMorning = grouped.find((g) => g.key === 'sup-1::Morning')
    assert.ok(magMorning)
    assert.equal(magMorning.hasDuplicates, true)
    assert.equal(magMorning.schedules.length, 2)
    assert.deepEqual(magMorning.matchingUnitTotal, { amount: 300, unit: 'mg' })

    const creatineMorning = grouped.find((g) => g.key === 'sup-2::Morning')
    assert.ok(creatineMorning)
    assert.equal(creatineMorning.hasDuplicates, true)
    assert.equal(creatineMorning.matchingUnitTotal, null)

    const magEvening = grouped.find((g) => g.key === 'sup-1::Evening')
    assert.ok(magEvening)
    assert.equal(magEvening.hasDuplicates, false)
})

test('buildTimelineSlots excludes is_active: false and preserves undefined is_active', () => {
    const sup = {
        id: 'sup-1',
        name: 'Creatine',
        brand: 'Thorne',
        category: 'Recovery',
        color_hex: '#3cc4b4',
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

test('resolveProfileIdentity prefers real profile, falls back to auth metadata/email, and never emits SuppSync Member or @member placeholders', () => {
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

    const fromEmail = resolveProfileIdentity(null, {
        email: 'sam.chen+gym@example.com',
        created_at: '2026-01-15T00:00:00Z',
        user_metadata: {},
    })
    assert.equal(fromEmail.displayName, 'sam.chen+gym')
    assert.equal(fromEmail.username, 'sam_chen_gym')
    assert.equal(fromEmail.memberSince, 'January 2026')
    assert.equal(fromEmail.hasCustomProfile, false)

    const missing = resolveProfileIdentity(undefined, undefined)
    assert.notEqual(missing.displayName, 'SuppSync Member')
    assert.notEqual(missing.username, 'member')
    assert.notEqual(missing.username, 'suppsync_member')
    assert.deepEqual(missing, {
        displayName: 'Account',
        username: '',
        bio: 'Tracking daily supplements and training consistency.',
        memberSince: '—',
        hasCustomProfile: false,
    })
})
