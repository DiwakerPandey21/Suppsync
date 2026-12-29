export type WeekdayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

export interface SplitExerciseTemplate {
    id: string
    name: string
    targetSets: number
    targetReps: string
    defaultWeight: number
    muscleGroup: string
}

export interface SplitDayTemplate {
    id: string
    name: string
    focus: string
    isRest?: boolean
    exercises: SplitExerciseTemplate[]
}

export interface GymSplitTemplate {
    id: string
    name: string
    description: string
    schedule: Record<WeekdayIndex, string> // weekday -> SplitDayTemplate.id
    days: SplitDayTemplate[]
}

export interface LoggedExercise {
    name: string
    sets: number
    reps: number
    weight: number
    unit: 'kg' | 'lb'
    completed: boolean
    muscleGroup?: string
}

export interface GymSplitWorkoutPayload {
    kind: 'gym_split'
    version: 1
    splitId: string
    splitName: string
    dayId: string
    dayName: string
    totalVolume: number
    unit: 'kg' | 'lb'
    exercises: LoggedExercise[]
    memo?: string
}

export interface WorkoutRecord {
    id: string
    workout_date: string
    type: string
    name: string | null
    duration_min: number | null
    notes: string | null
    created_at?: string
}

export interface ParsedWorkoutSession {
    record: WorkoutRecord
    splitPayload: GymSplitWorkoutPayload | null
    totalSets: number
    totalReps: number
    totalVolume: number
    unit: 'kg' | 'lb'
}

export const SPLIT_PRESETS: GymSplitTemplate[] = [
    {
        id: 'ppl-6',
        name: 'Push / Pull / Legs',
        description: 'Classic 6-day hypertrophy rotation targeting each muscle group twice weekly.',
        schedule: {
            1: 'ppl-push',
            2: 'ppl-pull',
            3: 'ppl-legs',
            4: 'ppl-push',
            5: 'ppl-pull',
            6: 'ppl-legs',
            0: 'ppl-rest',
        },
        days: [
            {
                id: 'ppl-push',
                name: 'Push',
                focus: 'Chest · Shoulders · Triceps',
                exercises: [
                    { id: 'ex-bench', name: 'Barbell Bench Press', targetSets: 4, targetReps: '6-8', defaultWeight: 60, muscleGroup: 'Chest' },
                    { id: 'ex-incline-db', name: 'Incline Dumbbell Press', targetSets: 3, targetReps: '8-12', defaultWeight: 22.5, muscleGroup: 'Chest' },
                    { id: 'ex-ohp', name: 'Seated Overhead Press', targetSets: 3, targetReps: '8-10', defaultWeight: 40, muscleGroup: 'Shoulders' },
                    { id: 'ex-lat-raise', name: 'Lateral Raises', targetSets: 3, targetReps: '12-15', defaultWeight: 10, muscleGroup: 'Shoulders' },
                    { id: 'ex-tri-push', name: 'Tricep Rope Pushdown', targetSets: 3, targetReps: '10-12', defaultWeight: 25, muscleGroup: 'Triceps' },
                ],
            },
            {
                id: 'ppl-pull',
                name: 'Pull',
                focus: 'Back · Rear Delts · Biceps',
                exercises: [
                    { id: 'ex-row', name: 'Barbell Bent-Over Row', targetSets: 4, targetReps: '6-10', defaultWeight: 60, muscleGroup: 'Back' },
                    { id: 'ex-lat-pull', name: 'Lat Pulldown / Pull-Ups', targetSets: 3, targetReps: '8-12', defaultWeight: 55, muscleGroup: 'Back' },
                    { id: 'ex-cable-row', name: 'Seated Cable Row', targetSets: 3, targetReps: '10-12', defaultWeight: 50, muscleGroup: 'Back' },
                    { id: 'ex-face-pull', name: 'Face Pulls', targetSets: 3, targetReps: '12-15', defaultWeight: 20, muscleGroup: 'Rear Delts' },
                    { id: 'ex-curl', name: 'Incline Dumbbell Curl', targetSets: 3, targetReps: '10-12', defaultWeight: 12, muscleGroup: 'Biceps' },
                ],
            },
            {
                id: 'ppl-legs',
                name: 'Legs',
                focus: 'Quads · Hamstrings · Calves',
                exercises: [
                    { id: 'ex-squat', name: 'Barbell Back Squat', targetSets: 4, targetReps: '5-8', defaultWeight: 80, muscleGroup: 'Quads' },
                    { id: 'ex-rdl', name: 'Romanian Deadlift', targetSets: 3, targetReps: '8-10', defaultWeight: 70, muscleGroup: 'Hamstrings' },
                    { id: 'ex-leg-press', name: 'Leg Press', targetSets: 3, targetReps: '10-12', defaultWeight: 140, muscleGroup: 'Quads' },
                    { id: 'ex-leg-curl', name: 'Seated Leg Curl', targetSets: 3, targetReps: '12-15', defaultWeight: 45, muscleGroup: 'Hamstrings' },
                    { id: 'ex-calf', name: 'Standing Calf Raise', targetSets: 4, targetReps: '12-15', defaultWeight: 60, muscleGroup: 'Calves' },
                ],
            },
            {
                id: 'ppl-rest',
                name: 'Rest & Recovery',
                focus: 'Mobility · Steps · Hydration',
                isRest: true,
                exercises: [],
            },
        ],
    },
    {
        id: 'ul-4',
        name: 'Upper / Lower',
        description: 'Balanced 4-day strength & hypertrophy split with ample recovery days.',
        schedule: {
            1: 'ul-upper-a',
            2: 'ul-lower-a',
            3: 'ul-rest',
            4: 'ul-upper-b',
            5: 'ul-lower-b',
            6: 'ul-rest',
            0: 'ul-rest',
        },
        days: [
            {
                id: 'ul-upper-a',
                name: 'Upper A',
                focus: 'Horizontal Push & Pull',
                exercises: [
                    { id: 'ul-bench', name: 'Bench Press', targetSets: 4, targetReps: '6-8', defaultWeight: 60, muscleGroup: 'Chest' },
                    { id: 'ul-row', name: 'Chest-Supported Row', targetSets: 4, targetReps: '8-10', defaultWeight: 50, muscleGroup: 'Back' },
                    { id: 'ul-ohp', name: 'Dumbbell Shoulder Press', targetSets: 3, targetReps: '8-12', defaultWeight: 20, muscleGroup: 'Shoulders' },
                    { id: 'ul-curl', name: 'EZ-Bar Curl', targetSets: 3, targetReps: '10-12', defaultWeight: 25, muscleGroup: 'Biceps' },
                ],
            },
            {
                id: 'ul-lower-a',
                name: 'Lower A',
                focus: 'Quad Focus & Core',
                exercises: [
                    { id: 'ul-sq', name: 'Back Squat', targetSets: 4, targetReps: '6-8', defaultWeight: 80, muscleGroup: 'Quads' },
                    { id: 'ul-rdl', name: 'Romanian Deadlift', targetSets: 3, targetReps: '8-10', defaultWeight: 70, muscleGroup: 'Hamstrings' },
                    { id: 'ul-lunge', name: 'Walking Lunges', targetSets: 3, targetReps: '10/leg', defaultWeight: 16, muscleGroup: 'Glutes' },
                    { id: 'ul-calf', name: 'Calf Raise', targetSets: 4, targetReps: '12-15', defaultWeight: 55, muscleGroup: 'Calves' },
                ],
            },
            {
                id: 'ul-upper-b',
                name: 'Upper B',
                focus: 'Vertical Push & Pull',
                exercises: [
                    { id: 'ul-ohp2', name: 'Barbell Overhead Press', targetSets: 4, targetReps: '6-8', defaultWeight: 45, muscleGroup: 'Shoulders' },
                    { id: 'ul-pullup', name: 'Weighted Pull-Ups', targetSets: 4, targetReps: '6-10', defaultWeight: 10, muscleGroup: 'Back' },
                    { id: 'ul-incline', name: 'Incline DB Press', targetSets: 3, targetReps: '10-12', defaultWeight: 22.5, muscleGroup: 'Chest' },
                    { id: 'ul-tri', name: 'Overhead Cable Extension', targetSets: 3, targetReps: '10-12', defaultWeight: 25, muscleGroup: 'Triceps' },
                ],
            },
            {
                id: 'ul-lower-b',
                name: 'Lower B',
                focus: 'Posterior Chain & Glutes',
                exercises: [
                    { id: 'ul-dl', name: 'Conventional Deadlift', targetSets: 3, targetReps: '5', defaultWeight: 100, muscleGroup: 'Posterior' },
                    { id: 'ul-lp', name: 'Hack Squat / Leg Press', targetSets: 3, targetReps: '10-12', defaultWeight: 130, muscleGroup: 'Quads' },
                    { id: 'ul-curl-leg', name: 'Lying Leg Curl', targetSets: 3, targetReps: '12-15', defaultWeight: 40, muscleGroup: 'Hamstrings' },
                    { id: 'ul-abs', name: 'Cable Crunch', targetSets: 3, targetReps: '12-15', defaultWeight: 35, muscleGroup: 'Core' },
                ],
            },
            {
                id: 'ul-rest',
                name: 'Rest & Recovery',
                focus: 'Zone 2 Walk · Mobility',
                isRest: true,
                exercises: [],
            },
        ],
    },
    {
        id: 'fb-3',
        name: 'Full Body 3-Day',
        description: 'Time-efficient compound sessions Monday, Wednesday, and Friday.',
        schedule: {
            1: 'fb-a',
            2: 'fb-rest',
            3: 'fb-b',
            4: 'fb-rest',
            5: 'fb-a',
            6: 'fb-rest',
            0: 'fb-rest',
        },
        days: [
            {
                id: 'fb-a',
                name: 'Full Body A',
                focus: 'Squat · Bench · Row',
                exercises: [
                    { id: 'fb-sq', name: 'Barbell Squat', targetSets: 3, targetReps: '6-8', defaultWeight: 75, muscleGroup: 'Legs' },
                    { id: 'fb-bp', name: 'Bench Press', targetSets: 3, targetReps: '6-8', defaultWeight: 60, muscleGroup: 'Chest' },
                    { id: 'fb-rw', name: 'Bent-Over Row', targetSets: 3, targetReps: '8-10', defaultWeight: 55, muscleGroup: 'Back' },
                    { id: 'fb-lr', name: 'Lateral Raises', targetSets: 3, targetReps: '12-15', defaultWeight: 10, muscleGroup: 'Shoulders' },
                ],
            },
            {
                id: 'fb-b',
                name: 'Full Body B',
                focus: 'Hinge · Press · Pull',
                exercises: [
                    { id: 'fb-rdl', name: 'Romanian Deadlift', targetSets: 3, targetReps: '8-10', defaultWeight: 70, muscleGroup: 'Hamstrings' },
                    { id: 'fb-ohp', name: 'Overhead Press', targetSets: 3, targetReps: '6-8', defaultWeight: 42.5, muscleGroup: 'Shoulders' },
                    { id: 'fb-pu', name: 'Pull-Ups / Lat Pulldown', targetSets: 3, targetReps: '8-12', defaultWeight: 55, muscleGroup: 'Back' },
                    { id: 'fb-pl', name: 'Hanging Knee Raise', targetSets: 3, targetReps: '12-15', defaultWeight: 0, muscleGroup: 'Core' },
                ],
            },
            {
                id: 'fb-rest',
                name: 'Rest & Recovery',
                focus: 'Active Recovery · Mobility',
                isRest: true,
                exercises: [],
            },
        ],
    },
]

export function calculateSessionMetrics(exercises: readonly LoggedExercise[]): {
    totalSets: number
    totalReps: number
    totalVolume: number
    completedCount: number
} {
    if (!Array.isArray(exercises)) {
        return { totalSets: 0, totalReps: 0, totalVolume: 0, completedCount: 0 }
    }
    let totalSets = 0
    let totalReps = 0
    let totalVolume = 0
    let completedCount = 0

    for (const ex of exercises) {
        if (!ex || typeof ex !== 'object') continue
        const sets = Number.isFinite(ex.sets) && ex.sets > 0 ? Math.round(ex.sets) : 0
        const reps = Number.isFinite(ex.reps) && ex.reps > 0 ? Math.round(ex.reps) : 0
        const weight = Number.isFinite(ex.weight) && ex.weight >= 0 ? ex.weight : 0
        if (ex.completed) {
            completedCount++
            totalSets += sets
            totalReps += sets * reps
            totalVolume += sets * reps * weight
        }
    }

    return {
        totalSets,
        totalReps,
        totalVolume: Math.round(totalVolume * 10) / 10,
        completedCount,
    }
}

export function serializeSplitWorkoutNotes(payload: Omit<GymSplitWorkoutPayload, 'kind' | 'version' | 'totalVolume'>): string {
    const metrics = calculateSessionMetrics(payload.exercises)
    const envelope: GymSplitWorkoutPayload = {
        kind: 'gym_split',
        version: 1,
        splitId: payload.splitId,
        splitName: payload.splitName,
        dayId: payload.dayId,
        dayName: payload.dayName,
        totalVolume: metrics.totalVolume,
        unit: payload.unit,
        exercises: payload.exercises,
        ...(payload.memo && payload.memo.trim() ? { memo: payload.memo.trim() } : {}),
    }
    return JSON.stringify(envelope)
}

export function parseWorkoutSession(record: WorkoutRecord): ParsedWorkoutSession {
    let splitPayload: GymSplitWorkoutPayload | null = null
    if (record.notes && typeof record.notes === 'string' && record.notes.trim().startsWith('{')) {
        try {
            const parsed = JSON.parse(record.notes) as Record<string, unknown>
            if (parsed && parsed.kind === 'gym_split' && Array.isArray(parsed.exercises)) {
                const exercises: LoggedExercise[] = parsed.exercises
                    .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
                    .map((e) => ({
                        name: typeof e.name === 'string' && e.name.trim() ? e.name.trim() : 'Exercise',
                        sets: Number.isFinite(Number(e.sets)) ? Math.max(0, Math.round(Number(e.sets))) : 0,
                        reps: Number.isFinite(Number(e.reps)) ? Math.max(0, Math.round(Number(e.reps))) : 0,
                        weight: Number.isFinite(Number(e.weight)) ? Math.max(0, Number(e.weight)) : 0,
                        unit: e.unit === 'lb' ? 'lb' : 'kg',
                        completed: typeof e.completed === 'boolean' ? e.completed : true,
                        ...(typeof e.muscleGroup === 'string' ? { muscleGroup: e.muscleGroup } : {}),
                    }))
                const unit = parsed.unit === 'lb' ? 'lb' : 'kg'
                const computed = calculateSessionMetrics(exercises)
                splitPayload = {
                    kind: 'gym_split',
                    version: 1,
                    splitId: typeof parsed.splitId === 'string' ? parsed.splitId : 'custom',
                    splitName: typeof parsed.splitName === 'string' ? parsed.splitName : 'Gym Split',
                    dayId: typeof parsed.dayId === 'string' ? parsed.dayId : 'session',
                    dayName: typeof parsed.dayName === 'string' ? parsed.dayName : record.name || 'Training',
                    totalVolume: Number.isFinite(Number(parsed.totalVolume))
                        ? Math.max(0, Number(parsed.totalVolume))
                        : computed.totalVolume,
                    unit,
                    exercises,
                    ...(typeof parsed.memo === 'string' && parsed.memo.trim() ? { memo: parsed.memo.trim() } : {}),
                }
            }
        } catch {
            splitPayload = null
        }
    }

    if (splitPayload) {
        const metrics = calculateSessionMetrics(splitPayload.exercises)
        return {
            record,
            splitPayload,
            totalSets: metrics.totalSets,
            totalReps: metrics.totalReps,
            totalVolume: splitPayload.totalVolume,
            unit: splitPayload.unit,
        }
    }

    return {
        record,
        splitPayload: null,
        totalSets: 0,
        totalReps: 0,
        totalVolume: 0,
        unit: 'kg',
    }
}

export function getScheduledDayForDate(split: GymSplitTemplate, date: Date): SplitDayTemplate | null {
    const weekday = date.getDay() as WeekdayIndex
    const dayId = split.schedule[weekday]
    if (!dayId) return split.days[0] ?? null
    return split.days.find((d) => d.id === dayId) ?? split.days[0] ?? null
}

export function parseInitialReps(targetReps: string): number {
    const match = targetReps.match(/\d+/)
    return match ? Math.max(1, parseInt(match[0], 10)) : 10
}

export function computeWeeklyWorkoutStats(
    sessions: readonly ParsedWorkoutSession[],
    todayStr: string
): {
    sessionsLast7Days: number
    volumeLast7Days: number
    streakDays: number
} {
    const today = new Date(`${todayStr}T12:00:00`)
    if (Number.isNaN(today.getTime())) {
        return { sessionsLast7Days: 0, volumeLast7Days: 0, streakDays: 0 }
    }
    const cutoff = new Date(today)
    cutoff.setDate(cutoff.getDate() - 6)
    const cutoffStr = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}-${String(cutoff.getDate()).padStart(2, '0')}`

    let sessionsLast7Days = 0
    let volumeLast7Days = 0
    const dates = new Set<string>()

    for (const s of sessions) {
        const d = s.record.workout_date
        if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) continue
        dates.add(d)
        if (d >= cutoffStr && d <= todayStr) {
            sessionsLast7Days++
            volumeLast7Days += s.totalVolume
        }
    }

    let streakDays = 0
    const cursor = new Date(today)
    if (!dates.has(todayStr)) {
        cursor.setDate(cursor.getDate() - 1)
    }
    while (streakDays < 365) {
        const ds = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`
        if (!dates.has(ds)) break
        streakDays++
        cursor.setDate(cursor.getDate() - 1)
    }

    return {
        sessionsLast7Days,
        volumeLast7Days: Math.round(volumeLast7Days),
        streakDays,
    }
}
