'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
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
import { GlassCard } from '@/components/dashboard/glass-card'
import { AnimatedCounter } from '@/components/ui/animated-counter'
import { ConfettiBurst } from '@/components/dashboard/confetti-burst'
import { PageContainer } from '@/components/ui/page-container'
import { PageHeader } from '@/components/ui/page-header'
import { SectionCard } from '@/components/ui/section-card'
import { StatTile } from '@/components/ui/stat-tile'
import { EmptyState } from '@/components/ui/empty-state'
import Link from 'next/link'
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
    { id: 'muscle', label: 'Muscle & Strength', icon: Dumbbell, color: 'text-[#2D4B3A]' },
    { id: 'sleep', label: 'Sleep', icon: Moon, color: 'text-[#445642]' },
    { id: 'energy', label: 'Energy', icon: Zap, color: 'text-[#7D2A1B]' },
    { id: 'focus', label: 'Focus', icon: Brain, color: 'text-[#2D4B3A]' },
    { id: 'health', label: 'General Health', icon: Heart, color: 'text-[#7D2A1B]' },
    { id: 'recovery', label: 'Recovery', icon: Activity, color: 'text-[#445642]' },
    { id: 'hydration', label: 'Hydration', icon: Droplets, color: 'text-[#445642]' },
    { id: 'nutrition', label: 'Nutrition', icon: Utensils, color: 'text-[#825130]' },
    { id: 'consistency', label: 'Consistency', icon: Flame, color: 'text-[#7D2A1B]' },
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
    const [goals, setGoals] = useState<Goal[]>([])
    const [profileXp, setProfileXp] = useState(0)
    const [profileLevel, setProfileLevel] = useState(1)
    const [loggingStreak, setLoggingStreak] = useState(0)
    const [isLoading, setIsLoading] = useState(true)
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
                setErrorMsg('Unable to load goals.')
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
            setErrorMsg('Failed to load goals data.')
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

    const saveGoal = async (override?: { title: string; category: string; target: number; unit: string }) => {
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
        setGoals((prev) => prev.filter((g) => g.id !== id))
        const { error } = await supabase.from('goals').delete().eq('id', id)
        if (error) {
            setGoals(previous)
            setErrorMsg('Failed to delete goal.')
        }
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
                    ? 'Adopt a proven starter goal in one click, or create a custom target.'
                    : 'Add a pre-configured goal to your tracker with one click.'
            }
            icon={<Sparkles className="w-4 h-4 text-[#445642]" />}
            action={
                goals.length === 0 ? (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={openCustomGoalForm}
                        className="text-xs font-semibold border-[rgba(45, 75, 58,0.35)] bg-[#F6F1E5] text-[#2D4B3A] hover:bg-[#E4EBE0]"
                    >
                        Create Custom Goal
                    </Button>
                ) : undefined
            }
        >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {GOAL_TEMPLATES.map((tmpl, idx) => {
                    const cat = getCatMeta(tmpl.category)
                    return (
                        <div
                            key={idx}
                            className="p-4 rounded-2xl bg-[#F6F1E5]/75 border border-[#2D4B3A]/14 hover:border-[#2D4B3A]/30 transition-colors space-y-4 flex flex-col justify-between"
                        >
                            <div className="space-y-2">
                                <div className="flex justify-between items-center gap-2">
                                    <span className="text-[11px] font-semibold text-[#4A5D4D] flex items-center space-x-1.5">
                                        <cat.icon className={`w-3.5 h-3.5 ${cat.color}`} />
                                        <span>{cat.label}</span>
                                    </span>
                                    <span className="text-[11px] font-semibold text-[#4A5D4D] shrink-0">
                                        {tmpl.target} {tmpl.unit}
                                    </span>
                                </div>
                                <h3 className="text-sm font-bold text-[#2D4B3A] leading-snug">{tmpl.title}</h3>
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
                                className="w-full py-2 rounded-xl bg-[#EFE2D6] hover:bg-[#2D4B3A] text-[#2D4B3A] hover:text-[#F6F1E5] border border-[#2D4B3A]/18 font-semibold text-xs transition-colors flex items-center justify-center space-x-1 cursor-pointer"
                            >
                                <span>Add Goal</span>
                                <ChevronRight className="w-3.5 h-3.5" />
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
            icon={<Target className="w-4 h-4 text-[#2D4B3A]" />}
            action={
                goals.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 justify-end">
                        <button
                            type="button"
                            onClick={() => setSelectedCategoryFilter('all')}
                            className={cn(
                                'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer',
                                selectedCategoryFilter === 'all'
                                    ? 'bg-[#2D4B3A] text-[#F6F1E5] border-[#2D4B3A]'
                                    : 'bg-[#F6F1E5] border-[#2D4B3A]/16 text-[#2D4B3A] hover:bg-[#E4EBE0]'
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
                                        'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer flex items-center space-x-1.5',
                                        selectedCategoryFilter === cat.id
                                            ? 'bg-[#2D4B3A] text-[#F6F1E5] border-[#2D4B3A]'
                                            : 'bg-[#F6F1E5] border-[#2D4B3A]/16 text-[#2D4B3A] hover:bg-[#E4EBE0]'
                                    )}
                                >
                                    <cat.icon className="w-3.5 h-3.5" />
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
            {isLoading ? (
                <div className="flex justify-center py-16">
                    <Loader2 className="w-6 h-6 animate-spin text-[#2D4B3A]" />
                </div>
            ) : filteredGoals.length === 0 ? (
                <EmptyState
                    icon={<Target className="w-5 h-5" />}
                    title={goals.length === 0 ? 'No active goals yet' : 'No goals in this category'}
                    description={
                        goals.length === 0
                            ? 'Pick any starter template above to adopt it in one click, or use Create Custom Goal.'
                            : 'Select All Goals to see your other targets.'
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
                                Show All Goals
                            </Button>
                        ) : undefined
                    }
                />
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {filteredGoals.map((goal) => {
                        const title = goal.title || 'Untitled Goal'
                        const currentVal = goal.current_value ?? 0
                        const targetVal = Math.max(1, goal.target_value ?? 1)
                        const cat = getCatMeta(goal.category)
                        const pct = Math.min(100, Math.round((currentVal / targetVal) * 100))
                        const isComplete = currentVal >= targetVal
                        const unitLabel = goal.unit || 'units'
                        const formattedDeadline = parseLocalDate(goal.deadline)

                        return (
                            <GlassCard key={goal.id} gradient={isComplete ? 'emerald' : 'blue'} glow={isComplete}>
                                <div className="flex items-start justify-between gap-2 mb-3">
                                    <div className="flex items-center space-x-2 min-w-0">
                                        <cat.icon className={`w-4 h-4 shrink-0 ${cat.color}`} />
                                        <h3 className="text-sm font-bold text-[#2D4B3A] truncate">{title}</h3>
                                    </div>
                                    <div className="flex items-center space-x-1 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => startEdit(goal)}
                                            aria-label={`Edit ${title}`}
                                            className="p-1 text-[#4A5D4D] hover:text-[#2D4B3A] transition-colors cursor-pointer"
                                        >
                                            <Pencil className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => deleteGoal(goal.id)}
                                            aria-label={`Delete ${title}`}
                                            className="p-1 text-[#4A5D4D] hover:text-[#7D2A1B] transition-colors cursor-pointer"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>

                                <div className="flex items-baseline justify-between mb-2">
                                    <span className="text-2xl font-black text-[#2D4B3A]">
                                        <AnimatedCounter value={pct} suffix="%" />
                                    </span>
                                    <span className="text-xs text-[#4A5D4D] font-semibold">
                                        {currentVal} / {targetVal} {unitLabel}
                                    </span>
                                </div>

                                <div className="h-2.5 bg-[#EFE2D6] rounded-full overflow-hidden mb-3 border border-[#2D4B3A]/15">
                                    <div
                                        className={cn(
                                            'h-full rounded-full transition-all duration-300',
                                            isComplete ? 'bg-[#445642]' : 'bg-[#2D4B3A]'
                                        )}
                                        style={{ width: `${pct}%` }}
                                    />
                                </div>

                                {formattedDeadline && (
                                    <div className="flex items-center space-x-1.5 text-[11px] text-[#4A5D4D] mb-3 font-medium">
                                        <Calendar className="w-3 h-3" />
                                        <span>Target: {formattedDeadline}</span>
                                    </div>
                                )}

                                <div className="flex space-x-2">
                                    <button
                                        type="button"
                                        onClick={() => updateProgress(goal.id, -1)}
                                        className="flex-1 bg-[#F6F1E5] hover:bg-[#EFE2D6] text-[#2D4B3A] rounded-xl py-1.5 text-xs font-semibold transition-colors border border-[#2D4B3A]/18 cursor-pointer"
                                    >
                                        -1
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => updateProgress(goal.id, 1)}
                                        className="flex-1 bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] rounded-xl py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                                    >
                                        +1
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => updateProgress(goal.id, 5)}
                                        className="flex-1 bg-[#EFE2D6] hover:bg-[#D5DFCE] text-[#2D4B3A] rounded-xl py-1.5 text-xs font-semibold transition-colors border border-[#2D4B3A]/15 cursor-pointer"
                                    >
                                        +5
                                    </button>
                                    {!isComplete ? (
                                        <button
                                            type="button"
                                            onClick={() => updateProgress(goal.id, targetVal - currentVal)}
                                            title="Mark complete"
                                            aria-label="Mark complete"
                                            className="px-2.5 bg-[#E4EBE0] hover:bg-[#445642] text-[#445642] hover:text-[#FFFFFF] rounded-xl py-1.5 text-xs font-bold transition-colors border border-[#445642]/30 cursor-pointer"
                                        >
                                            <Check className="w-3.5 h-3.5" />
                                        </button>
                                    ) : (
                                        <span className="px-2.5 bg-[#E4EBE0] text-[#445642] rounded-xl py-1.5 text-xs font-semibold flex items-center border border-[#445642]/25">
                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                        </span>
                                    )}
                                </div>
                            </GlassCard>
                        )
                    })}
                </div>
            )}
        </SectionCard>
    )

    return (
        <PageContainer className="px-0 sm:px-0 lg:px-0 space-y-8 pb-24">
            <ConfettiBurst trigger={confettiTrigger} />

            <PageHeader
                eyebrow={
                    <Link
                        href="/dashboard"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A5D4D] hover:text-[#2D4B3A] transition-colors"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Back to Dashboard</span>
                    </Link>
                }
                title={
                    <span className="inline-flex items-center gap-2.5">
                        <Target className="w-6 h-6 text-[#445642]" />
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
                        className="bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] font-bold text-xs px-4 h-10 rounded-xl cursor-pointer"
                    >
                        <Plus className="w-4 h-4 mr-1.5" />
                        {showForm ? 'Close Form' : 'New Goal'}
                    </Button>
                }
            />

            {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-[#9A3422]/10 border border-[#9A3422]/30 text-xs font-medium text-[#7D2A1B] flex items-center justify-between">
                    <span>{errorMsg}</span>
                    <button
                        type="button"
                        onClick={() => setErrorMsg(null)}
                        aria-label="Dismiss error"
                        className="text-[#2D4B3A] hover:text-[#1A2E23] cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            {/* Grounded Summary Metrics */}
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

            {/* Create / Edit Goal Form */}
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
                                    className="text-[#4A5D4D] hover:text-[#2D4B3A] cursor-pointer"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            }
                        >
                            <div className="space-y-4">
                                <div>
                                    <label htmlFor="goal-title" className="text-xs font-semibold text-[#2D4B3A] block mb-1.5">
                                        Goal Title
                                    </label>
                                    <input
                                        id="goal-title"
                                        value={formTitle}
                                        onChange={(e) => setFormTitle(e.target.value)}
                                        placeholder="e.g. Hit 8 hours of sleep for 14 nights"
                                        className="w-full bg-[#FFFFFF] border border-[rgba(45, 75, 58,0.55)] rounded-xl px-4 py-3 text-sm text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/40"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <span className="text-xs font-semibold text-[#2D4B3A] block">Category</span>
                                    <div className="flex flex-wrap gap-2">
                                        {CATEGORIES.map((cat) => (
                                            <button
                                                type="button"
                                                key={cat.id}
                                                onClick={() => setFormCat(cat.id)}
                                                className={cn(
                                                    'flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer border',
                                                    formCat === cat.id
                                                        ? 'bg-[#2D4B3A] text-[#F6F1E5] border-[#2D4B3A]'
                                                        : 'bg-[#F6F1E5] border-[#2D4B3A]/20 text-[#2D4B3A] hover:bg-[#E4EBE0]'
                                                )}
                                            >
                                                <cat.icon className="w-3.5 h-3.5" />
                                                <span>{cat.label}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div>
                                        <label htmlFor="goal-target" className="text-xs font-semibold text-[#2D4B3A] block mb-1.5">
                                            Target Value
                                        </label>
                                        <input
                                            id="goal-target"
                                            type="number"
                                            min={1}
                                            value={formTarget}
                                            onChange={(e) =>
                                                setFormTarget(Math.max(1, parseInt(e.target.value, 10) || 1))
                                            }
                                            className="w-full bg-[#FFFFFF] border border-[rgba(45, 75, 58,0.55)] rounded-xl px-3 py-2.5 text-sm text-[#2D4B3A] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/40"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="goal-unit" className="text-xs font-semibold text-[#2D4B3A] block mb-1.5">
                                            Unit
                                        </label>
                                        <input
                                            id="goal-unit"
                                            value={formUnit}
                                            onChange={(e) => setFormUnit(e.target.value)}
                                            placeholder="days, sessions, %"
                                            className="w-full bg-[#FFFFFF] border border-[rgba(45, 75, 58,0.55)] rounded-xl px-3 py-2.5 text-sm text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/40"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="goal-deadline" className="text-xs font-semibold text-[#2D4B3A] block mb-1.5">
                                            Target Date (Optional)
                                        </label>
                                        <input
                                            id="goal-deadline"
                                            type="date"
                                            value={formDeadline}
                                            onChange={(e) => setFormDeadline(e.target.value)}
                                            className="w-full bg-[#FFFFFF] border border-[rgba(45, 75, 58,0.55)] rounded-xl px-3 py-2.5 text-sm text-[#2D4B3A] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/40 [color-scheme:light]"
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
                                        className="bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] font-bold"
                                    >
                                        {saving ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : editingGoalId ? (
                                            'Save Changes'
                                        ) : (
                                            'Save Goal'
                                        )}
                                    </Button>
                                </div>
                            </div>
                        </SectionCard>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Lead prominently with Goal Templates when goals.length === 0 */}
            {!isLoading && goals.length === 0 ? (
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
        </PageContainer>
    )
}
