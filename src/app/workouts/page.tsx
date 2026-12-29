'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
    Calendar,
    Check,
    ChevronDown,
    ChevronUp,
    Clock,
    Dumbbell,
    Flame,
    Loader2,
    Minus,
    Plus,
    Trash2,
    TrendingUp,
} from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import { getLocalDateString } from '@/lib/stats-helpers'
import {
    SPLIT_PRESETS,
    WEEKDAY_SHORT,
    calculateSessionMetrics,
    computeWeeklyWorkoutStats,
    getScheduledDayForDate,
    parseInitialReps,
    parseWorkoutSession,
    serializeSplitWorkoutNotes,
    type GymSplitTemplate,
    type LoggedExercise,
    type ParsedWorkoutSession,
    type SplitDayTemplate,
    type WeekdayIndex,
    type WorkoutRecord,
} from '@/lib/workout-split-helpers'
import { Window } from '@/components/haven/haven-controls'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { PageHeader } from '@/components/ui/page-header'
import { SectionCard } from '@/components/ui/section-card'
import { StatTile } from '@/components/ui/stat-tile'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState, LoadingSkeleton } from '@/components/ui/haven-states'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

const ACTIVE_SPLIT_KEY = 'suppsync-active-gym-split'
const UNIT_KEY = 'suppsync-workout-unit'

function readStoredSplit(): GymSplitTemplate {
    if (typeof window === 'undefined') return SPLIT_PRESETS[0]
    try {
        const raw = localStorage.getItem(ACTIVE_SPLIT_KEY)
        if (!raw) return SPLIT_PRESETS[0]
        const parsed = JSON.parse(raw) as Partial<GymSplitTemplate>
        if (parsed && typeof parsed.id === 'string' && Array.isArray(parsed.days) && parsed.days.length > 0 && parsed.schedule) {
            return parsed as GymSplitTemplate
        }
    } catch {
        // Ignore storage read errors
    }
    return SPLIT_PRESETS[0]
}

function buildExercisesFromDay(day: SplitDayTemplate, unit: 'kg' | 'lb'): LoggedExercise[] {
    return day.exercises.map((ex) => ({
        name: ex.name,
        sets: ex.targetSets,
        reps: parseInitialReps(ex.targetReps),
        weight: ex.defaultWeight,
        unit,
        completed: true,
        muscleGroup: ex.muscleGroup,
    }))
}

export default function WorkoutsPage() {
    const [supabase] = useState(() => createClient())
    const { showToast } = useHavenShell()
    const [isLoading, setIsLoading] = useState(true)
    const [loadError, setLoadError] = useState<string | null>(null)
    const [sessions, setSessions] = useState<ParsedWorkoutSession[]>([])

    const [activeSplit, setActiveSplit] = useState<GymSplitTemplate>(SPLIT_PRESETS[0])
    const [selectedDayId, setSelectedDayId] = useState<string>(SPLIT_PRESETS[0].days[0].id)
    const [unit, setUnit] = useState<'kg' | 'lb'>('kg')
    const [exercises, setExercises] = useState<LoggedExercise[]>(() =>
        buildExercisesFromDay(SPLIT_PRESETS[0].days[0], 'kg')
    )
    const [workoutDate, setWorkoutDate] = useState<string>(() => getLocalDateString())
    const [durationMin, setDurationMin] = useState<string>('55')
    const [memo, setMemo] = useState<string>('')
    const [newExerciseName, setNewExerciseName] = useState<string>('')
    const [newExerciseGroup, setNewExerciseGroup] = useState<string>('Accessory')

    const [isSaving, setIsSaving] = useState(false)
    const [saveNotice, setSaveNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)
    const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null)

    useEffect(() => {
        const storedSplit = readStoredSplit()
        let storedUnit: 'kg' | 'lb' = 'kg'
        try {
            const rawUnit = localStorage.getItem(UNIT_KEY)
            if (rawUnit === 'lb') storedUnit = 'lb'
        } catch {
            // ignore
        }
        setActiveSplit(storedSplit)
        setUnit(storedUnit)
        const todayDay = getScheduledDayForDate(storedSplit, new Date()) ?? storedSplit.days[0]
        const nonRest = todayDay.isRest
            ? storedSplit.days.find((d) => !d.isRest) ?? todayDay
            : todayDay
        setSelectedDayId(nonRest.id)
        setExercises(buildExercisesFromDay(nonRest, storedUnit))
    }, [])

    const fetchSessions = useCallback(async () => {
        setLoadError(null)
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const { data, error } = await supabase
                .from('workouts')
                .select('id, workout_date, type, name, duration_min, notes, created_at')
                .eq('user_id', user.id)
                .order('workout_date', { ascending: false })
                .order('created_at', { ascending: false })
                .limit(40)

            if (error) {
                setLoadError('Could not load saved workouts right now.')
                return
            }

            const parsed = (Array.isArray(data) ? (data as WorkoutRecord[]) : []).map(
                parseWorkoutSession
            )
            setSessions(parsed)
        } catch {
            setLoadError('Could not load saved workouts right now.')
        } finally {
            setIsLoading(false)
        }
    }, [supabase])

    useEffect(() => {
        void fetchSessions()
    }, [fetchSessions])

    const handleSelectPreset = (preset: GymSplitTemplate) => {
        setActiveSplit(preset)
        try {
            localStorage.setItem(ACTIVE_SPLIT_KEY, JSON.stringify(preset))
        } catch {
            // ignore storage failures
        }
        const todayDay = getScheduledDayForDate(preset, new Date()) ?? preset.days[0]
        const nextDay = todayDay.isRest
            ? preset.days.find((d) => !d.isRest) ?? todayDay
            : todayDay
        setSelectedDayId(nextDay.id)
        setExercises(buildExercisesFromDay(nextDay, unit))
        setSaveNotice(null)
    }

    const handleSelectDay = (day: SplitDayTemplate) => {
        setSelectedDayId(day.id)
        setExercises(buildExercisesFromDay(day, unit))
        setSaveNotice(null)
    }

    const handleToggleUnit = (nextUnit: 'kg' | 'lb') => {
        setUnit(nextUnit)
        try {
            localStorage.setItem(UNIT_KEY, nextUnit)
        } catch {
            // ignore
        }
        setExercises((prev) => prev.map((ex) => ({ ...ex, unit: nextUnit })))
    }

    const updateExercise = (idx: number, patch: Partial<LoggedExercise>) => {
        setExercises((prev) =>
            prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
        )
    }

    const addCustomExercise = () => {
        const trimmed = newExerciseName.trim()
        if (!trimmed) return
        setExercises((prev) => [
            ...prev,
            {
                name: trimmed,
                sets: 3,
                reps: 10,
                weight: 20,
                unit,
                completed: true,
                muscleGroup: newExerciseGroup.trim() || 'Accessory',
            },
        ])
        setNewExerciseName('')
    }

    const removeExercise = (idx: number) => {
        setExercises((prev) => prev.filter((_, i) => i !== idx))
    }

    const selectedDay = useMemo(
        () => activeSplit.days.find((d) => d.id === selectedDayId) ?? activeSplit.days[0],
        [activeSplit, selectedDayId]
    )

    const draftMetrics = useMemo(() => calculateSessionMetrics(exercises), [exercises])

    const todayStr = getLocalDateString()
    const weeklyStats = useMemo(
        () => computeWeeklyWorkoutStats(sessions, todayStr),
        [sessions, todayStr]
    )

    const weekLoggedDates = useMemo(() => {
        const set = new Set<string>()
        for (const s of sessions) {
            if (s.record.workout_date) set.add(s.record.workout_date)
        }
        return set
    }, [sessions])

    const weekStrip = useMemo(() => {
        const now = new Date()
        const startOfWeek = new Date(now)
        const offsetToMonday = (now.getDay() + 6) % 7
        startOfWeek.setDate(now.getDate() - offsetToMonday)
        return Array.from({ length: 7 }, (_, i) => {
            const d = new Date(startOfWeek)
            d.setDate(startOfWeek.getDate() + i)
            const weekday = d.getDay() as WeekdayIndex
            const dateStr = getLocalDateString(d)
            const day = getScheduledDayForDate(activeSplit, d)
            return {
                weekdayLabel: WEEKDAY_SHORT[weekday],
                dateLabel: d.getDate(),
                dateStr,
                isToday: dateStr === todayStr,
                completed: weekLoggedDates.has(dateStr),
                day,
            }
        })
    }, [activeSplit, todayStr, weekLoggedDates])

    const handleSaveSession = async (e: React.FormEvent) => {
        e.preventDefault()
        setSaveNotice(null)
        if (!selectedDay) return

        const activeExercises = exercises.filter((ex) => ex.completed)
        if (activeExercises.length === 0 && !selectedDay.isRest) {
            setSaveNotice({ tone: 'err', text: 'Mark at least one exercise completed before saving.' })
            return
        }

        setIsSaving(true)
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) {
                setSaveNotice({ tone: 'err', text: 'Please sign in to save your gym split session.' })
                return
            }

            const notesJson = serializeSplitWorkoutNotes({
                splitId: activeSplit.id,
                splitName: activeSplit.name,
                dayId: selectedDay.id,
                dayName: selectedDay.name,
                unit,
                exercises,
                memo,
            })

            const { error } = await supabase.from('workouts').insert({
                user_id: user.id,
                workout_date: workoutDate,
                type: selectedDay.isRest ? 'flexibility' : 'strength',
                name: `${activeSplit.name}: ${selectedDay.name}`,
                duration_min: Math.max(0, parseInt(durationMin, 10) || 0) || null,
                notes: notesJson,
            })

            if (error) {
                setSaveNotice({ tone: 'err', text: `Failed to save session: ${error.message}` })
                return
            }

            setMemo('')
            const msg = `Saved ${selectedDay.name} (${draftMetrics.totalVolume.toLocaleString()} ${unit} volume).`
            setSaveNotice({ tone: 'ok', text: msg })
            showToast(`${selectedDay.name} session saved`)
            await fetchSessions()
        } catch {
            setSaveNotice({ tone: 'err', text: 'Network error while saving workout session.' })
        } finally {
            setIsSaving(false)
        }
    }

    const handleDeleteSession = async (id: string) => {
        setSaveNotice(null)
        const { error } = await supabase.from('workouts').delete().eq('id', id)
        if (!error) {
            setSessions((prev) => prev.filter((s) => s.record.id !== id))
            showToast('Workout session deleted')
        }
    }

    return (
        <Window strong>
            <div className="space-y-6">
                <PageHeader
                    eyebrow="Training & Recovery"
                    title="Gym Split Logger"
                    subtitle="Plan your weekly Push/Pull/Legs, Upper/Lower, or Full Body rotation and log sets, reps, and volume right alongside your supplement protocol."
                    actions={
                        <div
                            role="group"
                            aria-label="Weight unit"
                            className="inline-flex rounded-full border border-[var(--hv-pill-border)] bg-[var(--hv-pill-bg)] p-1"
                        >
                            {(['kg', 'lb'] as const).map((u) => (
                                <button
                                    key={u}
                                    type="button"
                                    aria-pressed={unit === u}
                                    onClick={() => handleToggleUnit(u)}
                                    className={cn(
                                        'px-3.5 py-1.5 rounded-full text-xs font-bold uppercase transition-colors cursor-pointer',
                                        unit === u
                                            ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)]'
                                            : 'text-[var(--hv-mute)] hover:text-[var(--hv-text)]'
                                    )}
                                >
                                    {u}
                                </button>
                            ))}
                        </div>
                    }
                />

                {/* Top metrics */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    <StatTile
                        label="Active Split"
                        value={activeSplit.name.split(' ')[0]}
                        sublabel={activeSplit.name}
                        icon={<Dumbbell className="size-4" aria-hidden="true" />}
                    />
                    <StatTile
                        label="Sessions (7d)"
                        value={weeklyStats.sessionsLast7Days}
                        sublabel="Logged this week"
                        icon={<Calendar className="size-4" aria-hidden="true" />}
                        tone="teal"
                    />
                    <StatTile
                        label="Weekly Volume"
                        value={weeklyStats.volumeLast7Days.toLocaleString()}
                        sublabel={`${unit} lifted (7d)`}
                        icon={<TrendingUp className="size-4" aria-hidden="true" />}
                    />
                    <StatTile
                        label="Training Streak"
                        value={`${weeklyStats.streakDays}d`}
                        sublabel="Consecutive active days"
                        icon={<Flame className="size-4" aria-hidden="true" />}
                        tone="ember"
                    />
                </div>

                {/* Split Preset Selector + Weekly Strip */}
                <SectionCard
                    title="Weekly Split Rotation"
                    subtitle={activeSplit.description}
                    icon={<Calendar className="size-4" aria-hidden="true" />}
                    action={
                        <div className="flex flex-wrap gap-1.5">
                            {SPLIT_PRESETS.map((preset) => {
                                const selected = activeSplit.id === preset.id
                                return (
                                    <button
                                        key={preset.id}
                                        type="button"
                                        aria-pressed={selected}
                                        onClick={() => handleSelectPreset(preset)}
                                        className={cn(
                                            'px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer',
                                            selected
                                                ? 'bg-[var(--hv-btn-bg)] border-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)]'
                                                : 'bg-[var(--hv-pill-bg)] border-[var(--hv-pill-border)] text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)]'
                                        )}
                                    >
                                        {preset.name}
                                    </button>
                                )
                            })}
                        </div>
                    }
                >
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                        {weekStrip.map((slot) => {
                            const isSelected = slot.day?.id === selectedDay?.id && slot.isToday
                            return (
                                <button
                                    key={slot.dateStr}
                                    type="button"
                                    onClick={() => {
                                        if (slot.day) {
                                            handleSelectDay(slot.day)
                                            setWorkoutDate(slot.dateStr)
                                        }
                                    }}
                                    className={cn(
                                        'flex flex-col items-start justify-between gap-2 rounded-2xl border p-3 text-left transition-colors cursor-pointer min-w-0',
                                        slot.completed
                                            ? 'bg-[var(--hv-badge-bg)] border-[var(--hv-badge-border)] text-[var(--hv-text)]'
                                            : slot.isToday || isSelected
                                              ? 'bg-[var(--hv-btn-bg)] border-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)]'
                                              : 'bg-[var(--hv-card)] border-[var(--hv-line)] text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)]'
                                    )}
                                >
                                    <div className="flex w-full items-center justify-between gap-1">
                                        <span
                                            className={cn(
                                                'text-[11px] font-semibold tabular-nums',
                                                slot.isToday && !slot.completed
                                                    ? 'opacity-80'
                                                    : 'text-[var(--hv-mute)]'
                                            )}
                                        >
                                            {slot.weekdayLabel} {slot.dateLabel}
                                        </span>
                                        {slot.completed && (
                                            <span className="inline-flex size-5 items-center justify-center rounded-full bg-[#8ef0d6] text-[#1d3a35]">
                                                <Check className="size-3" aria-hidden="true" />
                                            </span>
                                        )}
                                    </div>
                                    <div className="min-w-0 w-full">
                                        <p className="text-sm font-semibold truncate">
                                            {slot.day?.name || 'Rest'}
                                        </p>
                                        <p
                                            className={cn(
                                                'text-[11px] truncate',
                                                slot.isToday && !slot.completed
                                                    ? 'opacity-80'
                                                    : 'text-[var(--hv-mute)]'
                                            )}
                                        >
                                            {slot.day?.focus || 'Recovery'}
                                        </p>
                                    </div>
                                </button>
                            )
                        })}
                    </div>
                </SectionCard>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Active Session Logger */}
                    <div className="lg:col-span-7">
                        <SectionCard
                            title={`Log ${selectedDay?.name || 'Session'}`}
                            subtitle={selectedDay?.focus || 'Adjust sets, reps, and weights for today'}
                            icon={<Dumbbell className="size-4" aria-hidden="true" />}
                            action={
                                <span className="inline-flex items-center rounded-full bg-[#8ef0d6] px-3 py-1 text-xs font-bold text-[#1d3a35] tabular-nums">
                                    {draftMetrics.totalVolume.toLocaleString()} {unit} · {draftMetrics.totalSets} sets
                                </span>
                            }
                        >
                            <form onSubmit={handleSaveSession} className="space-y-4">
                                {/* Day Tabs */}
                                <div className="flex flex-wrap gap-1.5">
                                    {activeSplit.days.map((day) => {
                                        const active = day.id === selectedDay?.id
                                        return (
                                            <button
                                                key={day.id}
                                                type="button"
                                                aria-pressed={active}
                                                onClick={() => handleSelectDay(day)}
                                                className={cn(
                                                    'px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer',
                                                    active
                                                        ? 'bg-[#8ef0d6] border-[#8ef0d6] text-[#1d3a35]'
                                                        : 'bg-[var(--hv-pill-bg)] border-[var(--hv-pill-border)] text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)]'
                                                )}
                                            >
                                                {day.name}
                                            </button>
                                        )
                                    })}
                                </div>

                                {/* Date & Duration */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div className="space-y-1">
                                        <label htmlFor="split-date" className="text-xs font-semibold text-[var(--hv-text)]">
                                            Session Date
                                        </label>
                                        <Input
                                            id="split-date"
                                            type="date"
                                            value={workoutDate}
                                            onChange={(e) => setWorkoutDate(e.target.value)}
                                            className="h-10 text-sm"
                                            required
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label htmlFor="split-duration" className="text-xs font-semibold text-[var(--hv-text)]">
                                            Duration (minutes)
                                        </label>
                                        <Input
                                            id="split-duration"
                                            type="number"
                                            min="1"
                                            max="360"
                                            value={durationMin}
                                            onChange={(e) => setDurationMin(e.target.value)}
                                            placeholder="55"
                                            className="h-10 text-sm"
                                        />
                                    </div>
                                </div>

                                {/* Exercise Cards */}
                                {exercises.length === 0 ? (
                                    <div className="rounded-2xl border border-dashed border-[var(--hv-border-strong)] bg-[var(--hv-card)] p-5 text-center space-y-1">
                                        <p className="text-sm font-semibold text-[var(--hv-text)]">
                                            Active Rest &amp; Recovery Day
                                        </p>
                                        <p className="text-xs text-[var(--hv-mute)]">
                                            Log this as a recovery session, or add accessory/mobility movements below.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-2.5">
                                        {exercises.map((ex, idx) => (
                                            <div
                                                key={`${ex.name}-${idx}`}
                                                className={cn(
                                                    'rounded-2xl border p-3.5 transition-colors space-y-3',
                                                    ex.completed
                                                        ? 'bg-[var(--hv-badge-bg)] border-[var(--hv-badge-border)]'
                                                        : 'bg-[var(--hv-card)] border-[var(--hv-line)]'
                                                )}
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => updateExercise(idx, { completed: !ex.completed })}
                                                        className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
                                                    >
                                                        <span
                                                            className={cn(
                                                                'inline-flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors',
                                                                ex.completed
                                                                    ? 'bg-[#3cc4b4] border-[#7ee8d0] text-[#1d3a35]'
                                                                    : 'bg-[var(--hv-pill-bg)] border-[var(--hv-pill-border)] text-transparent'
                                                            )}
                                                        >
                                                            <Check className="size-3.5" aria-hidden="true" />
                                                        </span>
                                                        <div className="min-w-0">
                                                            <p className="text-sm font-semibold text-[var(--hv-text)] truncate">
                                                                {ex.name}
                                                            </p>
                                                            <p className="text-[11px] font-medium text-[var(--hv-mute)]">
                                                                {ex.muscleGroup || 'Compound'}
                                                            </p>
                                                        </div>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        aria-label={`Remove ${ex.name}`}
                                                        onClick={() => removeExercise(idx)}
                                                        className="p-1.5 rounded-lg text-[var(--hv-mute)] hover:text-[var(--hv-destructive-text)] hover:bg-[var(--hv-destructive-bg)] cursor-pointer"
                                                    >
                                                        <Trash2 className="size-4" aria-hidden="true" />
                                                    </button>
                                                </div>

                                                <div className="grid grid-cols-3 gap-2">
                                                    {/* Sets */}
                                                    <div className="rounded-xl bg-[var(--hv-card)] border border-[var(--hv-line)] p-2 flex flex-col gap-1">
                                                        <span className="text-[10px] font-semibold text-[var(--hv-mute)]">
                                                            Sets
                                                        </span>
                                                        <div className="flex items-center justify-between gap-1">
                                                            <button
                                                                type="button"
                                                                aria-label={`Decrease sets for ${ex.name}`}
                                                                onClick={() => updateExercise(idx, { sets: Math.max(1, ex.sets - 1) })}
                                                                className="size-6 rounded-full bg-[var(--hv-pill-bg)] text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)] inline-flex items-center justify-center cursor-pointer"
                                                            >
                                                                <Minus className="size-3" />
                                                            </button>
                                                            <span className="text-sm font-bold tabular-nums text-[var(--hv-text)]">
                                                                {ex.sets}
                                                            </span>
                                                            <button
                                                                type="button"
                                                                aria-label={`Increase sets for ${ex.name}`}
                                                                onClick={() => updateExercise(idx, { sets: Math.min(20, ex.sets + 1) })}
                                                                className="size-6 rounded-full bg-[var(--hv-pill-bg)] text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)] inline-flex items-center justify-center cursor-pointer"
                                                            >
                                                                <Plus className="size-3" />
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {/* Reps */}
                                                    <div className="rounded-xl bg-[var(--hv-card)] border border-[var(--hv-line)] p-2 flex flex-col gap-1">
                                                        <span className="text-[10px] font-semibold text-[var(--hv-mute)]">
                                                            Reps
                                                        </span>
                                                        <div className="flex items-center justify-between gap-1">
                                                            <button
                                                                type="button"
                                                                aria-label={`Decrease reps for ${ex.name}`}
                                                                onClick={() => updateExercise(idx, { reps: Math.max(1, ex.reps - 1) })}
                                                                className="size-6 rounded-full bg-[var(--hv-pill-bg)] text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)] inline-flex items-center justify-center cursor-pointer"
                                                            >
                                                                <Minus className="size-3" />
                                                            </button>
                                                            <span className="text-sm font-bold tabular-nums text-[var(--hv-text)]">
                                                                {ex.reps}
                                                            </span>
                                                            <button
                                                                type="button"
                                                                aria-label={`Increase reps for ${ex.name}`}
                                                                onClick={() => updateExercise(idx, { reps: Math.min(100, ex.reps + 1) })}
                                                                className="size-6 rounded-full bg-[var(--hv-pill-bg)] text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)] inline-flex items-center justify-center cursor-pointer"
                                                            >
                                                                <Plus className="size-3" />
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {/* Weight */}
                                                    <div className="rounded-xl bg-[var(--hv-card)] border border-[var(--hv-line)] p-2 flex flex-col gap-1">
                                                        <label
                                                            htmlFor={`weight-${idx}`}
                                                            className="text-[10px] font-semibold text-[var(--hv-mute)]"
                                                        >
                                                            Weight ({unit})
                                                        </label>
                                                        <input
                                                            id={`weight-${idx}`}
                                                            type="number"
                                                            step="0.5"
                                                            min="0"
                                                            value={ex.weight}
                                                            onChange={(e) =>
                                                                updateExercise(idx, {
                                                                    weight: Math.max(0, parseFloat(e.target.value) || 0),
                                                                })
                                                            }
                                                            className="w-full rounded-lg border border-[var(--hv-input-border)] bg-[var(--hv-input-bg)] px-2 py-0.5 text-sm font-bold text-[var(--hv-text)] tabular-nums focus:outline-none focus:border-[var(--hv-ring)]"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Add Exercise Row */}
                                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                                    <Input
                                        aria-label="New exercise name"
                                        placeholder="Add exercise (e.g. Cable Flyes)"
                                        value={newExerciseName}
                                        onChange={(e) => setNewExerciseName(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault()
                                                addCustomExercise()
                                            }
                                        }}
                                        className="flex-1 h-9 text-xs"
                                    />
                                    <Input
                                        aria-label="Muscle group"
                                        placeholder="Muscle group"
                                        value={newExerciseGroup}
                                        onChange={(e) => setNewExerciseGroup(e.target.value)}
                                        className="sm:w-32 h-9 text-xs"
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={addCustomExercise}
                                        className="h-9"
                                    >
                                        <Plus className="size-3.5" aria-hidden="true" />
                                        Add
                                    </Button>
                                </div>

                                <div className="space-y-1">
                                    <label htmlFor="split-memo" className="text-xs font-semibold text-[var(--hv-text)]">
                                        Session Notes (optional)
                                    </label>
                                    <Input
                                        id="split-memo"
                                        placeholder="Felt strong on top set, add +2.5 next week..."
                                        value={memo}
                                        onChange={(e) => setMemo(e.target.value)}
                                        className="h-10 text-sm"
                                    />
                                </div>

                                {saveNotice && (
                                    <div
                                        role={saveNotice.tone === 'err' ? 'alert' : 'status'}
                                        className={cn(
                                            'rounded-2xl border px-4 py-3 text-xs font-semibold',
                                            saveNotice.tone === 'ok'
                                                ? 'bg-[var(--hv-badge-bg)] border-[var(--hv-badge-border)] text-[var(--hv-accent-ink)]'
                                                : 'bg-[var(--hv-destructive-bg)] border-[var(--hv-destructive-border)] text-[var(--hv-destructive-text)]'
                                        )}
                                    >
                                        {saveNotice.text}
                                    </div>
                                )}

                                <Button
                                    type="submit"
                                    disabled={isSaving}
                                    className="w-full h-11 text-sm font-semibold"
                                >
                                    {isSaving ? (
                                        <>
                                            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                                            Saving session...
                                        </>
                                    ) : (
                                        <>
                                            <Check className="size-4" aria-hidden="true" />
                                            Save {selectedDay?.name || 'Session'} ({draftMetrics.totalVolume.toLocaleString()} {unit})
                                        </>
                                    )}
                                </Button>
                            </form>
                        </SectionCard>
                    </div>

                    {/* Recent Sessions History */}
                    <div className="lg:col-span-5">
                        <SectionCard
                            title="Session History"
                            subtitle="Synced to your workout log"
                            icon={<Clock className="size-4" aria-hidden="true" />}
                        >
                            {isLoading ? (
                                <LoadingSkeleton rows={2} />
                            ) : loadError ? (
                                <ErrorState
                                    title="Unable to load history"
                                    message={loadError}
                                    onRetry={() => {
                                        setIsLoading(true)
                                        void fetchSessions()
                                    }}
                                />
                            ) : sessions.length === 0 ? (
                                <EmptyState
                                    icon={<Dumbbell className="size-5" aria-hidden="true" />}
                                    title="No gym sessions logged yet"
                                    description="Save your first split day on the left to start tracking weekly volume and consistency."
                                />
                            ) : (
                                <div className="space-y-2.5">
                                    {sessions.map((session) => {
                                        const expanded = expandedSessionId === session.record.id
                                        return (
                                            <div
                                                key={session.record.id}
                                                className="rounded-2xl border border-[var(--hv-line)] bg-[var(--hv-card)] overflow-hidden"
                                            >
                                                <div className="p-3.5 flex items-center justify-between gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setExpandedSessionId(expanded ? null : session.record.id)
                                                        }
                                                        className="flex-1 min-w-0 text-left cursor-pointer"
                                                    >
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <p className="text-sm font-semibold text-[var(--hv-text)] truncate">
                                                                {session.record.name || session.record.type}
                                                            </p>
                                                            {session.totalVolume > 0 && (
                                                                <span className="rounded-full bg-[#8ef0d6] px-2 py-0.5 text-[10px] font-bold text-[#1d3a35] tabular-nums">
                                                                    {session.totalVolume.toLocaleString()} {session.unit}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-[11px] text-[var(--hv-mute)] mt-0.5 tabular-nums">
                                                            {session.record.workout_date}
                                                            {session.record.duration_min ? ` · ${session.record.duration_min} min` : ''}
                                                            {session.totalSets > 0 ? ` · ${session.totalSets} sets` : ''}
                                                        </p>
                                                    </button>
                                                    <div className="flex items-center gap-1 shrink-0">
                                                        <button
                                                            type="button"
                                                            aria-label={expanded ? 'Collapse session' : 'Expand session'}
                                                            onClick={() =>
                                                                setExpandedSessionId(expanded ? null : session.record.id)
                                                            }
                                                            className="p-1.5 rounded-lg text-[var(--hv-mute)] hover:text-[var(--hv-text)] hover:bg-[var(--hv-pill-bg)] cursor-pointer"
                                                        >
                                                            {expanded ? (
                                                                <ChevronUp className="size-4" />
                                                            ) : (
                                                                <ChevronDown className="size-4" />
                                                            )}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            aria-label="Delete workout session"
                                                            onClick={() => void handleDeleteSession(session.record.id)}
                                                            className="p-1.5 rounded-lg text-[var(--hv-mute)] hover:text-[var(--hv-destructive-text)] hover:bg-[var(--hv-destructive-bg)] cursor-pointer"
                                                        >
                                                            <Trash2 className="size-3.5" />
                                                        </button>
                                                    </div>
                                                </div>

                                                {expanded && (
                                                    <div className="border-t border-[var(--hv-line)] bg-[var(--hv-card)] px-3.5 py-3 space-y-2 text-xs">
                                                        {session.splitPayload && session.splitPayload.exercises.length > 0 ? (
                                                            <ul className="space-y-1.5">
                                                                {session.splitPayload.exercises.map((ex, idx) => (
                                                                    <li
                                                                        key={idx}
                                                                        className="flex items-center justify-between gap-2 text-[var(--hv-text)]"
                                                                    >
                                                                        <span className={cn('truncate', !ex.completed && 'line-through text-[var(--hv-mute)]')}>
                                                                            {ex.name}
                                                                        </span>
                                                                        <span className="shrink-0 font-semibold tabular-nums text-[var(--hv-accent-ink)]">
                                                                            {ex.sets} × {ex.reps} @ {ex.weight} {ex.unit}
                                                                        </span>
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        ) : session.record.notes ? (
                                                            <p className="text-[var(--hv-mute)]">{session.record.notes}</p>
                                                        ) : (
                                                            <p className="text-[var(--hv-mute)]">No detailed exercises recorded.</p>
                                                        )}
                                                        {session.splitPayload?.memo && (
                                                            <p className="text-[var(--hv-mute)] border-l-2 border-[var(--hv-accent-ink)] pl-2">
                                                                {session.splitPayload.memo}
                                                            </p>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </SectionCard>
                    </div>
                </div>
            </div>
        </Window>
    )
}
