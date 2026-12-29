'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { motion, AnimatePresence } from 'framer-motion'
import {
    Target,
    Plus,
    X,
    Loader2,
    Dumbbell,
    Moon,
    Zap,
    Brain,
    Heart,
    Activity,
    Flame,
    Droplets,
    Utensils,
    ChevronRight,
    ArrowLeft,
    CheckCircle2,
    Pencil,
    Check,
    Calendar,
    Sparkles,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AnimatedCounter } from '@/components/ui/animated-counter'
import { ConfettiBurst } from '@/components/dashboard/confetti-burst'
import { Card, Window } from '@/components/haven/haven-controls'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { PageHeader } from '@/components/ui/page-header'
import { SectionCard } from '@/components/ui/section-card'
import { StatTile } from '@/components/ui/stat-tile'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState, LoadingSkeleton } from '@/components/ui/haven-states'
import { cn } from '@/lib/utils'
import { computeCurrentStreak, computeLevelFromXp, getLocalDateString } from '@/lib/stats-helpers'

type Goal = {
    id: string
    title: string | null
    category: string | null
    target_value: number | null
    current_value: number | null
    unit?: string | null
    deadline?: string | null
    created_at?: string
}

const CATEGORIES = [
    { id: 'muscle', label: 'Muscle & Strength', icon: Dumbbell, color: 'text-[var(--hv-accent-ink)]' },
    { id: 'sleep', label: 'Sleep', icon: Moon, color: 'text-[var(--hv-accent-warm)]' },
    { id: 'energy', label: 'Energy', icon: Zap, color: 'text-[var(--hv-accent-warm)]' },
    { id: 'focus', label: 'Focus', icon: Brain, color: 'text-[var(--hv-accent-ink)]' },
    { id: 'health', label: 'General Health', icon: Heart, color: 'text-[var(--hv-destructive-text)]' },
    { id: 'recovery', label: 'Recovery', icon: Activity, color: 'text-[var(--hv-accent-ink)]' },
    { id: 'hydration', label: 'Hydration', icon: Droplets, color: 'text-[var(--hv-accent-ink)]' },
    { id: 'nutrition', label: 'Nutrition', icon: Utensils, color: 'text-[var(--hv-accent-warm)]' },
    { id: 'consistency', label: 'Consistency', icon: Flame, color: 'text-[var(--hv-accent-warm)]' },
]

const GOAL_TEMPLATES = [
    { title: '30-Day Supplement Consistency', category: 'consistency', target: 30, unit: 'days' },
    { title: '5-Day Strength Training Split', category: 'muscle', target: 20, unit: 'sessions' },
    { title: '14-Day 8-Hour Sleep Target', category: 'sleep', target: 14, unit: 'nights' },
    { title: 'Daily 3.5L Hydration Target', category: 'hydration', target: 30, unit: 'days' },
    { title: 'High-Protein Intake (160g+ Daily)', category: 'nutrition', target: 30, unit: 'days' },
    { title: '21-Day Morning Focus Routine', category: 'focus', target: 21, unit: 'days' },
    { title: 'Active Recovery & Mobility', category: 'recovery', target: 12, unit: 'sessions' },
    { title: 'Morning Sunlight Exposure (15 min)', category: 'health', target: 30, unit: 'days' },
]

function parseLocalDate(dateStr: string | null | undefined): string | null {
    if (!dateStr) return null
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr)
    const d = isoMatch
        ? new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]))
        : new Date(dateStr)
    if (Number.isNaN(d.getTime())) return null
    return d.toLocaleDateString()
}

export default function GoalsPage() {
    const [supabase] = useState(() => createClient())
    const { showToast } = useHavenShell()
    const [goals, setGoals] = useState<Goal[]>([])
    const [profileXp, setProfileXp] = useState(0)
    const [profileLevel, setProfileLevel] = useState(1)
    const [loggingStreak, setLoggingStreak] = useState(0)
    const [isLoading, setIsLoading] = useState(true)
    const [loadError, setLoadError] = useState<string | null>(null)
    const [showForm, setShowForm] = useState(false)
    const [editingGoalId, setEditingGoalId] = useState<string | null>(null)
    const [formTitle, setFormTitle] = useState('')
    const [formCat, setFormCat] = useState('muscle')
    const [formTarget, setFormTarget] = useState(30)
    const [formUnit, setFormUnit] = useState('days')
    const [formDeadline, setFormDeadline] = useState('')
    const [saving, setSaving] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [confettiTrigger, setConfettiTrigger] = useState(false)
    const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all')

    const loadData = useCallback(async () => {
        setIsLoading(true)
        setLoadError(null)
        setErrorMsg(null)
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const today = new Date()
            const sixtyDaysAgo = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 60)
            const startStr = getLocalDateString(sixtyDaysAgo)
            const todayStr = getLocalDateString(today)

            const [goalsRes, profileRes, logsRes] = await Promise.all([
                supabase
                    .from('goals')
                    .select('*')
                    .eq('user_id', user.id)
                    .order('created_at', { ascending: false }),
                supabase
                    .from('profiles')
                    .select('xp, level')
                    .eq('id', user.id)
                    .maybeSingle(),
                supabase
                    .from('logs')
                    .select('log_date')
                    .eq('user_id', user.id)
                    .eq('status', 'taken')
                    .gte('log_date', startStr),
            ])

            if (goalsRes.error) {
                setLoadError('Unable to load goals. Please try again.')
            } else if (goalsRes.data) {
                setGoals(goalsRes.data as Goal[])
            }

            const levelSummary = computeLevelFromXp(profileRes.data?.xp ?? 0)
            setProfileXp(levelSummary.xp)
            setProfileLevel(levelSummary.level)

            if (logsRes.data) {
                const dates = logsRes.data.map((r: { log_date: string }) => r.log_date).filter(Boolean)
                setLoggingStreak(computeCurrentStreak(dates, todayStr))
            } else {
                setLoggingStreak(0)
            }
        } catch (err) {
            console.error('Error loading goals:', err)
            setLoadError('Failed to load goals data.')
        } finally {
            setIsLoading(false)
        }
    }, [supabase])

    useEffect(() => {
        loadData()
    }, [loadData])

    const resetForm = () => {
        setEditingGoalId(null)
        setFormTitle('')
        setFormCat('muscle')
        setFormTarget(30)
        setFormUnit('days')
        setFormDeadline('')
        setShowForm(false)
    }

    const openCustomGoalForm = () => {
        setEditingGoalId(null)
        setShowForm(true)
    }

    const startEdit = (goal: Goal) => {
        setEditingGoalId(goal.id)
        setFormTitle(goal.title || 'Untitled Goal')
        setFormCat(goal.category || 'muscle')
        setFormTarget(Math.max(1, goal.target_value ?? 1))
        setFormUnit(goal.unit || 'units')
        setFormDeadline(goal.deadline || '')
        setShowForm(true)
    }

    const saveGoal = async (override?: {
        title: string
        category: string
        target: number
        unit: string
    }) => {
        const titleToUse = (override?.title ?? formTitle).trim()
        const catToUse = override?.category ?? formCat
        const targetToUse = Math.max(1, override?.target ?? formTarget)
        const unitToUse = (override?.unit ?? formUnit).trim() || '%'
        const deadlineToUse = override ? null : formDeadline || null

        if (!titleToUse) return
        setSaving(true)
        setErrorMsg(null)

        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            if (editingGoalId && !override) {
                const existing = goals.find((g) => g.id === editingGoalId)
                const existingCurrent = existing?.current_value ?? 0
                const clampedCurrent = existing ? Math.min(existingCurrent, targetToUse) : 0
                const { error } = await supabase
                    .from('goals')
                    .update({
                        title: titleToUse,
                        category: catToUse,
                        target_value: targetToUse,
                        current_value: clampedCurrent,
                        unit: unitToUse,
                        deadline: deadlineToUse,
                    })
                    .eq('id', editingGoalId)
                    .eq('user_id', user.id)

                if (error) throw error
                showToast('Goal updated')
            } else {
                const { error } = await supabase.from('goals').insert({
                    user_id: user.id,
                    title: titleToUse,
                    category: catToUse,
                    target_value: targetToUse,
                    current_value: 0,
                    unit: unitToUse,
                    deadline: deadlineToUse,
                })
                if (error) throw error
                showToast(`Added "${titleToUse}"`)
            }

            resetForm()
            await loadData()
        } catch (err) {
            console.error('Error saving goal:', err)
            setErrorMsg('Could not save goal. Please try again.')
        } finally {
            setSaving(false)
        }
    }

    const updateProgress = async (id: string, delta: number) => {
        const goal = goals.find((g) => g.id === id)
        if (!goal) return
        const currentVal = goal.current_value ?? 0
        const targetVal = Math.max(1, goal.target_value ?? 1)
        const newVal = Math.max(0, Math.min(targetVal, currentVal + delta))
        if (newVal === currentVal) return

        if (newVal >= targetVal && currentVal < targetVal) {
            setConfettiTrigger(true)
            setTimeout(() => setConfettiTrigger(false), 200)
            showToast(`Completed "${goal.title || 'Goal'}"`)
        }

        setGoals((prev) => prev.map((g) => (g.id === id ? { ...g, current_value: newVal } : g)))
        const { error } = await supabase.from('goals').update({ current_value: newVal }).eq('id', id)
        if (error) {
            setGoals((prev) => prev.map((g) => (g.id === id ? { ...g, current_value: currentVal } : g)))
            setErrorMsg('Failed to update progress.')
        }
    }

    const deleteGoal = async (id: string) => {
        const previous = goals
        const removed = goals.find((g) => g.id === id)
        setGoals((prev) => prev.filter((g) => g.id !== id))
        const { error } = await supabase.from('goals').delete().eq('id', id)
        if (error) {
            setGoals(previous)
            setErrorMsg('Failed to delete goal.')
            return
        }
        showToast(`Deleted "${removed?.title || 'goal'}"`)
    }

    const getCatMeta = (cat: string | null | undefined) =>
        CATEGORIES.find((c) => c.id === cat) || CATEGORIES[0]

    const totalGoals = goals.length
    const completedGoals = goals.filter((g) => {
        const targetVal = Math.max(1, g.target_value ?? 1)
        const currentVal = g.current_value ?? 0
        return currentVal >= targetVal
    }).length
    const activeGoals = totalGoals - completedGoals
    const avgProgress =
        totalGoals > 0
            ? Math.round(
                  goals.reduce((sum, g) => {
                      const currentVal = g.current_value ?? 0
                      const targetVal = Math.max(1, g.target_value ?? 1)
                      return sum + Math.min(100, (currentVal / targetVal) * 100)
                  }, 0) / totalGoals
              )
            : 0

    const categoryCounts = useMemo(() => {
        const counts: Record<string, number> = {}
        for (const g of goals) {
            const catKey = g.category || 'muscle'
            counts[catKey] = (counts[catKey] || 0) + 1
        }
        return counts
    }, [goals])

    const filteredGoals = useMemo(() => {
        if (selectedCategoryFilter === 'all') return goals
        return goals.filter((g) => (g.category || 'muscle') === selectedCategoryFilter)
    }, [goals, selectedCategoryFilter])

    const templatesSection = (
        <SectionCard
            title="Goal Templates"
            subtitle={
                goals.length === 0
                    ? 'Start with a proven starter goal in one tap, or create a custom target.'
                    : 'Add a pre-configured goal to your tracker with one tap.'
            }
            icon={<Sparkles className="w-4 h-4" />}
        >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {GOAL_TEMPLATES.map((tmpl, idx) => {
                    const cat = getCatMeta(tmpl.category)
                    return (
                        <div
                            key={idx}
                            className="p-4 rounded-2xl bg-[var(--hv-card)] border border-[var(--hv-line)] hover:border-[var(--hv-border-strong)] transition-colors space-y-4 flex flex-col justify-between"
                        >
                            <div className="space-y-2">
                                <div className="flex justify-between items-center gap-2">
                                    <span className="text-[11px] font-semibold text-[var(--hv-mute)] flex items-center space-x-1.5">
                                        <cat.icon className={cn('w-3.5 h-3.5', cat.color)} aria-hidden="true" />
                                        <span>{cat.label}</span>
                                    </span>
                                    <span className="text-[11px] font-semibold text-[var(--hv-accent-ink)] shrink-0 tabular-nums">
                                        {tmpl.target} {tmpl.unit}
                                    </span>
                                </div>
                                <h3 className="text-sm font-semibold text-[var(--hv-text)] leading-snug">{tmpl.title}</h3>
                            </div>

                            <button
                                type="button"
                                onClick={() =>
                                    saveGoal({
                                        title: tmpl.title,
                                        category: tmpl.category,
                                        target: tmpl.target,
                                        unit: tmpl.unit,
                                    })
                                }
                                disabled={saving}
                                className="w-full py-2 px-3 rounded-full bg-[var(--hv-pill-bg)] hover:bg-[var(--hv-btn-bg)] text-[var(--hv-text)] hover:text-[var(--hv-btn-ink)] border border-[var(--hv-pill-border)] font-semibold text-xs transition-colors flex items-center justify-center space-x-1 cursor-pointer"
                            >
                                <span>Add goal</span>
                                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                        </div>
                    )
                })}
            </div>
        </SectionCard>
    )

    const goalsSection = (
        <SectionCard
            title="Your Goals"
            subtitle="Filter by category or update daily progress."
            icon={<Target className="w-4 h-4" />}
            action={
                goals.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 justify-end">
                        <button
                            type="button"
                            onClick={() => setSelectedCategoryFilter('all')}
                            className={cn(
                                'px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer',
                                selectedCategoryFilter === 'all'
                                    ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)] border-[var(--hv-btn-bg)]'
                                    : 'bg-[var(--hv-pill-bg)] border-[var(--hv-pill-border)] text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)]'
                            )}
                        >
                            All ({goals.length})
                        </button>
                        {CATEGORIES.map((cat) => {
                            const count = categoryCounts[cat.id] || 0
                            if (count === 0 && selectedCategoryFilter !== cat.id) return null
                            return (
                                <button
                                    type="button"
                                    key={cat.id}
                                    onClick={() => setSelectedCategoryFilter(cat.id)}
                                    className={cn(
                                        'px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer flex items-center space-x-1.5',
                                        selectedCategoryFilter === cat.id
                                            ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)] border-[var(--hv-btn-bg)]'
                                            : 'bg-[var(--hv-pill-bg)] border-[var(--hv-pill-border)] text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)]'
                                    )}
                                >
                                    <cat.icon className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>
                                        {cat.label} ({count})
                                    </span>
                                </button>
                            )
                        })}
                    </div>
                ) : undefined
            }
        >
            {filteredGoals.length === 0 ? (
                <EmptyState
                    icon={<Target className="w-5 h-5" />}
                    title={goals.length === 0 ? 'No active goals yet' : 'No goals in this category'}
                    description={
                        goals.length === 0
                            ? 'Pick any starter template above to add it in one tap, or create your own custom goal.'
                            : 'Switch back to All to see your other targets.'
                    }
                    action={
                        goals.length > 0 ? (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setSelectedCategoryFilter('all')}
                                className="text-xs"
                            >
                                Show all goals
                            </Button>
                        ) : (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={openCustomGoalForm}
                                className="text-xs"
                            >
                                Create custom goal
                            </Button>
                        )
                    }
                />
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {filteredGoals.map((goal, idx) => {
                        const title = goal.title || 'Untitled Goal'
                        const currentVal = goal.current_value ?? 0
                        const targetVal = Math.max(1, goal.target_value ?? 1)
                        const cat = getCatMeta(goal.category)
                        const pct = Math.min(100, Math.round((currentVal / targetVal) * 100))
                        const isComplete = currentVal >= targetVal
                        const unitLabel = goal.unit || 'units'
                        const formattedDeadline = parseLocalDate(goal.deadline)

                        return (
                            <Card
                                key={goal.id}
                                index={idx}
                                className={cn(
                                    'flex flex-col justify-between text-[var(--hv-text)]',
                                    isComplete && 'border-[var(--hv-badge-border)]'
                                )}
                            >
                                <div className="flex items-start justify-between gap-2 mb-3">
                                    <div className="flex items-center space-x-2 min-w-0">
                                        <cat.icon className={cn('w-4 h-4 shrink-0', cat.color)} aria-hidden="true" />
                                        <h3 className="text-sm font-semibold text-[var(--hv-text)] truncate">{title}</h3>
                                    </div>
                                    <div className="flex items-center space-x-1 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => startEdit(goal)}
                                            aria-label={`Edit ${title}`}
                                            className="p-1 text-[var(--hv-mute)] hover:text-[var(--hv-text)] transition-colors cursor-pointer"
                                        >
                                            <Pencil className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => deleteGoal(goal.id)}
                                            aria-label={`Delete ${title}`}
                                            className="p-1 text-[var(--hv-mute)] hover:text-[var(--hv-destructive-text)] transition-colors cursor-pointer"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>

                                <div className="flex items-baseline justify-between mb-2">
                                    <span className="text-2xl font-bold text-[var(--hv-text)] tabular-nums">
                                        <AnimatedCounter value={pct} suffix="%" />
                                    </span>
                                    <span className="text-xs text-[var(--hv-mute)] font-semibold tabular-nums">
                                        {currentVal} / {targetVal} {unitLabel}
                                    </span>
                                </div>

                                <div className="h-2.5 bg-[var(--hv-track)] rounded-full overflow-hidden mb-3 border border-[var(--hv-line)]">
                                    <div
                                        className={cn(
                                            'h-full rounded-full transition-all duration-300',
                                            isComplete
                                                ? 'bg-[image:var(--hv-grad)]'
                                                : 'bg-[#3cc4b4]'
                                        )}
                                        style={{ width: `${pct}%` }}
                                    />
                                </div>

                                {formattedDeadline && (
                                    <div className="flex items-center space-x-1.5 text-[11px] text-[var(--hv-mute)] mb-3 font-medium">
                                        <Calendar className="w-3 h-3" aria-hidden="true" />
                                        <span>Target: {formattedDeadline}</span>
                                    </div>
                                )}

                                <div className="flex space-x-2">
                                    <button
                                        type="button"
                                        onClick={() => updateProgress(goal.id, -1)}
                                        className="flex-1 bg-[var(--hv-pill-bg)] hover:bg-[var(--hv-card-hover)] text-[var(--hv-text)] rounded-full py-1.5 text-xs font-semibold transition-colors border border-[var(--hv-pill-border)] cursor-pointer"
                                    >
                                        -1
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => updateProgress(goal.id, 1)}
                                        className="flex-1 bg-[var(--hv-btn-bg)] hover:opacity-90 text-[var(--hv-btn-ink)] rounded-full py-1.5 text-xs font-semibold transition-opacity cursor-pointer"
                                    >
                                        +1
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => updateProgress(goal.id, 5)}
                                        className="flex-1 bg-[var(--hv-pill-bg)] hover:bg-[var(--hv-card-hover)] text-[var(--hv-text)] rounded-full py-1.5 text-xs font-semibold transition-colors border border-[var(--hv-pill-border)] cursor-pointer"
                                    >
                                        +5
                                    </button>
                                    {!isComplete ? (
                                        <button
                                            type="button"
                                            onClick={() => updateProgress(goal.id, targetVal - currentVal)}
                                            title="Mark complete"
                                            aria-label="Mark complete"
                                            className="px-2.5 bg-[var(--hv-badge-bg)] hover:bg-[#3cc4b4] text-[var(--hv-accent-ink)] hover:text-[#1d3a35] rounded-full py-1.5 text-xs font-bold transition-colors border border-[var(--hv-badge-border)] cursor-pointer"
                                        >
                                            <Check className="w-3.5 h-3.5" />
                                        </button>
                                    ) : (
                                        <span
                                            aria-label="Completed"
                                            className="px-2.5 bg-[var(--hv-badge-bg)] text-[var(--hv-accent-ink)] rounded-full py-1.5 text-xs font-semibold flex items-center border border-[var(--hv-badge-border)]"
                                        >
                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                        </span>
                                    )}
                                </div>
                            </Card>
                        )
                    })}
                </div>
            )}
        </SectionCard>
    )

    return (
        <Window strong className="space-y-6">
            <ConfettiBurst trigger={confettiTrigger} />

            <PageHeader
                eyebrow={
                    <Link
                        href="/dashboard"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--hv-mute)] hover:text-[var(--hv-accent-warm)] transition-colors"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Back to Dashboard</span>
                    </Link>
                }
                title={
                    <span className="inline-flex items-center gap-2.5">
                        <Target className="w-6 h-6 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                        <span>Goals &amp; Planning</span>
                    </span>
                }
                subtitle="Set training, sleep, and supplement targets and track completion over time."
                actions={
                    <Button
                        type="button"
                        onClick={() => {
                            if (showForm) {
                                resetForm()
                            } else {
                                openCustomGoalForm()
                            }
                        }}
                        size="sm"
                        className="h-10 px-5 rounded-full font-bold text-xs cursor-pointer"
                    >
                        <Plus className="w-4 h-4" />
                        <span>{showForm ? 'Close form' : 'New goal'}</span>
                    </Button>
                }
            />

            {errorMsg && (
                <div
                    role="alert"
                    className="p-3.5 rounded-2xl bg-[var(--hv-destructive-bg)] border border-[var(--hv-destructive-border)] text-xs font-medium text-[var(--hv-destructive-text)] flex items-center justify-between gap-3"
                >
                    <span>{errorMsg}</span>
                    <button
                        type="button"
                        onClick={() => setErrorMsg(null)}
                        aria-label="Dismiss error"
                        className="text-[var(--hv-mute)] hover:text-[var(--hv-text)] cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatTile
                    label="Active Goals"
                    value={activeGoals}
                    sublabel={`${completedGoals} completed`}
                    icon={<Target className="w-4 h-4" />}
                    tone="teal"
                />
                <StatTile
                    label="Overall Progress"
                    value={`${avgProgress}%`}
                    sublabel={`Across ${totalGoals} ${totalGoals === 1 ? 'goal' : 'goals'}`}
                    icon={<Activity className="w-4 h-4" />}
                />
                <StatTile
                    label="Logging Streak"
                    value={`${loggingStreak} ${loggingStreak === 1 ? 'Day' : 'Days'}`}
                    sublabel="From supplement logs"
                    icon={<Flame className="w-4 h-4" />}
                    tone="ember"
                />
                <StatTile
                    label="Profile Level"
                    value={`Level ${profileLevel}`}
                    sublabel={`${profileXp} XP earned`}
                    icon={<Zap className="w-4 h-4" />}
                />
            </div>

            <AnimatePresence>
                {showForm && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                    >
                        <SectionCard
                            title={editingGoalId ? 'Edit Goal' : 'Create Custom Goal'}
                            action={
                                <button
                                    type="button"
                                    onClick={resetForm}
                                    aria-label="Close goal form"
                                    className="text-[var(--hv-mute)] hover:text-[var(--hv-text)] cursor-pointer"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            }
                        >
                            <div className="space-y-4">
                                <div>
                                    <label
                                        htmlFor="goal-title"
                                        className="text-xs font-semibold text-[var(--hv-text)] block mb-1.5"
                                    >
                                        Goal title
                                    </label>
                                    <Input
                                        id="goal-title"
                                        value={formTitle}
                                        onChange={(e) => setFormTitle(e.target.value)}
                                        placeholder="e.g. Hit 8 hours of sleep for 14 nights"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <span className="text-xs font-semibold text-[var(--hv-text)] block">
                                        Category
                                    </span>
                                    <div className="flex flex-wrap gap-2">
                                        {CATEGORIES.map((cat) => (
                                            <button
                                                type="button"
                                                key={cat.id}
                                                onClick={() => setFormCat(cat.id)}
                                                className={cn(
                                                    'flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer border',
                                                    formCat === cat.id
                                                        ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)] border-[var(--hv-btn-bg)]'
                                                        : 'bg-[var(--hv-pill-bg)] border-[var(--hv-pill-border)] text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)]'
                                                )}
                                            >
                                                <cat.icon className="w-3.5 h-3.5" aria-hidden="true" />
                                                <span>{cat.label}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div>
                                        <label
                                            htmlFor="goal-target"
                                            className="text-xs font-semibold text-[var(--hv-text)] block mb-1.5"
                                        >
                                            Target value
                                        </label>
                                        <Input
                                            id="goal-target"
                                            type="number"
                                            min={1}
                                            value={formTarget}
                                            onChange={(e) =>
                                                setFormTarget(Math.max(1, parseInt(e.target.value, 10) || 1))
                                            }
                                        />
                                    </div>
                                    <div>
                                        <label
                                            htmlFor="goal-unit"
                                            className="text-xs font-semibold text-[var(--hv-text)] block mb-1.5"
                                        >
                                            Unit
                                        </label>
                                        <Input
                                            id="goal-unit"
                                            value={formUnit}
                                            onChange={(e) => setFormUnit(e.target.value)}
                                            placeholder="days, sessions, %"
                                        />
                                    </div>
                                    <div>
                                        <label
                                            htmlFor="goal-deadline"
                                            className="text-xs font-semibold text-[var(--hv-text)] block mb-1.5"
                                        >
                                            Target date (optional)
                                        </label>
                                        <Input
                                            id="goal-deadline"
                                            type="date"
                                            value={formDeadline}
                                            onChange={(e) => setFormDeadline(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div className="flex justify-end space-x-3 pt-2">
                                    <Button type="button" variant="outline" onClick={resetForm}>
                                        Cancel
                                    </Button>
                                    <Button
                                        type="button"
                                        onClick={() => saveGoal()}
                                        disabled={saving || !formTitle.trim()}
                                        className="font-bold"
                                    >
                                        {saving ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : editingGoalId ? (
                                            'Save changes'
                                        ) : (
                                            'Save goal'
                                        )}
                                    </Button>
                                </div>
                            </div>
                        </SectionCard>
                    </motion.div>
                )}
            </AnimatePresence>

            {isLoading ? (
                <LoadingSkeleton rows={4} />
            ) : loadError ? (
                <ErrorState message={loadError} onRetry={loadData} />
            ) : goals.length === 0 ? (
                <>
                    {templatesSection}
                    {goalsSection}
                </>
            ) : (
                <>
                    {goalsSection}
                    {templatesSection}
                </>
            )}
        </Window>
    )
}
