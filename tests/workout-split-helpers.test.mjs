import test from 'node:test'
import assert from 'node:assert/strict'
import {
    SPLIT_PRESETS,
    calculateSessionMetrics,
    computeWeeklyWorkoutStats,
    getScheduledDayForDate,
    parseInitialReps,
    parseWorkoutSession,
    serializeSplitWorkoutNotes,
} from '../src/lib/workout-split-helpers.ts'

test('SPLIT_PRESETS contain valid schedules referencing defined days', () => {
    assert.ok(SPLIT_PRESETS.length >= 3)
    for (const preset of SPLIT_PRESETS) {
        const dayIds = new Set(preset.days.map((d) => d.id))
        for (let wd = 0; wd < 7; wd++) {
            const mapped = preset.schedule[wd]
            assert.ok(dayIds.has(mapped), `${preset.id} weekday ${wd} missing day ${mapped}`)
        }
    }
})

test('calculateSessionMetrics sums only completed exercises accurately', () => {
    const metrics = calculateSessionMetrics([
        { name: 'Bench', sets: 4, reps: 8, weight: 60, unit: 'kg', completed: true },
        { name: 'OHP', sets: 3, reps: 10, weight: 40, unit: 'kg', completed: true },
        { name: 'Skipped Fly', sets: 3, reps: 15, weight: 12, unit: 'kg', completed: false },
    ])
    assert.equal(metrics.totalSets, 7)
    assert.equal(metrics.totalReps, 62)
    assert.equal(metrics.totalVolume, 4 * 8 * 60 + 3 * 10 * 40)
    assert.equal(metrics.completedCount, 2)
})

test('serializeSplitWorkoutNotes and parseWorkoutSession round-trip cleanly and handle legacy notes', () => {
    const serialized = serializeSplitWorkoutNotes({
        splitId: 'ppl-6',
        splitName: 'Push / Pull / Legs',
        dayId: 'ppl-push',
        dayName: 'Push',
        unit: 'kg',
        exercises: [{ name: 'Bench', sets: 3, reps: 8, weight: 70, unit: 'kg', completed: true }],
        memo: 'Clean lockouts',
    })
    const parsed = parseWorkoutSession({
        id: 'w1',
        workout_date: '2026-12-29',
        type: 'strength',
        name: 'Push / Pull / Legs: Push',
        duration_min: 50,
        notes: serialized,
    })
    assert.ok(parsed.splitPayload)
    assert.equal(parsed.totalVolume, 1680)
    assert.equal(parsed.splitPayload.memo, 'Clean lockouts')

    const legacy = parseWorkoutSession({
        id: 'w2',
        workout_date: '2026-12-28',
        type: 'cardio',
        name: 'Evening Run',
        duration_min: 30,
        notes: 'Easy 5k pace',
    })
    assert.equal(legacy.splitPayload, null)
    assert.equal(legacy.totalVolume, 0)
})

test('getScheduledDayForDate, parseInitialReps, and computeWeeklyWorkoutStats behave deterministically', () => {
    const monday = new Date('2026-12-28T12:00:00')
    assert.equal(getScheduledDayForDate(SPLIT_PRESETS[0], monday)?.name, 'Push')
    assert.equal(parseInitialReps('8-12'), 8)
    assert.equal(parseInitialReps('AMRAP'), 10)

    const sessions = [
        parseWorkoutSession({
            id: 'a',
            workout_date: '2026-12-29',
            type: 'strength',
            name: 'Push',
            duration_min: 50,
            notes: serializeSplitWorkoutNotes({
                splitId: 'ppl-6',
                splitName: 'PPL',
                dayId: 'ppl-push',
                dayName: 'Push',
                unit: 'kg',
                exercises: [{ name: 'Bench', sets: 4, reps: 8, weight: 60, unit: 'kg', completed: true }],
            }),
        }),
        parseWorkoutSession({
            id: 'b',
            workout_date: '2026-12-28',
            type: 'strength',
            name: 'Legs',
            duration_min: 60,
            notes: serializeSplitWorkoutNotes({
                splitId: 'ppl-6',
                splitName: 'PPL',
                dayId: 'ppl-legs',
                dayName: 'Legs',
                unit: 'kg',
                exercises: [{ name: 'Squat', sets: 4, reps: 6, weight: 100, unit: 'kg', completed: true }],
            }),
        }),
    ]
    const stats = computeWeeklyWorkoutStats(sessions, '2026-12-29')
    assert.equal(stats.sessionsLast7Days, 2)
    assert.equal(stats.volumeLast7Days, 4320)
    assert.equal(stats.streakDays, 2)
})
