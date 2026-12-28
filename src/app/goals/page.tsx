'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import { motion, AnimatePresence } from 'framer-motion'
import {
    Target, Plus, X, Loader2, Dumbbell, Moon, Zap, Brain, Heart,
    Activity, Flame, Droplets, Utensils, ChevronRight, ArrowLeft,
    CheckCircle2, Pencil, Check, Calendar
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { GlassCard } from '@/components/dashboard/glass-card'
import { AnimatedCounter } from '@/components/ui/animated-counter'
import { ConfettiBurst } from '@/components/dashboard/confetti-burst'
import Link from 'next/link'
import { cn } from '@/lib/utils'

type Goal = {
    id: string
    title: string
    category: string
    target_value: number
    current_value: number
    unit?: string | null
    deadline?: string | null
    created_at?: string
}

const CATEGORIES = [
    { id: 'muscle', label: 'Muscle & Strength', icon: Dumbbell, color: 'text-blue-400' },
    { id: 'sleep', label: 'Sleep', icon: Moon, color: 'text-indigo-400' },
    { id: 'energy', label: 'Energy', icon: Zap, color: 'text-amber-400' },
    { id: 'focus', label: 'Focus', icon: Brain, color: 'text-cyan-400' },
    { id: 'health', label: 'General Health', icon: Heart, color: 'text-rose-400' },
    { id: 'recovery', label: 'Recovery', icon: Activity, color: 'text-emerald-400' },
    { id: 'hydration', label: 'Hydration', icon: Droplets, color: 'text-sky-400' },
    { id: 'nutrition', label: 'Nutrition', icon: Utensils, color: 'text-orange-400' },
    { id: 'consistency', label: 'Consistency', icon: Flame, color: 'text-red-400' }
]

const GOAL_TEMPLATES = [
    { title: '30-Day Supplement Consistency', category: 'consistency', target: 30, unit: 'days' },
    { title: '5-Day Strength Training Split', category: 'muscle', target: 20, unit: 'sessions' },
    { title: '14-Day 8-Hour Sleep Target', category: 'sleep', target: 14, unit: 'nights' },
    { title: 'Daily 3.5L Hydration Target', category: 'hydration', target: 30, unit: 'days' },
    { title: 'High-Protein Intake (160g+ Daily)', category: 'nutrition', target: 30, unit: 'days' },
    { title: '21-Day Morning Focus Routine', category: 'focus', target: 21, unit: 'days' },
    { title: 'Active Recovery & Mobility', category: 'recovery', target: 12, unit: 'sessions' },
    { title: 'Morning Sunlight Exposure (15 min)', category: 'health', target: 30, unit: 'days' }
]

function computeLoggingStreak(logDates: string[]): number {
    if (logDates.length === 0) return 0
    const uniqueDates = new Set(logDates)
    let streak = 0
    const cursor = new Date()

    // Check today first; if nothing logged today yet, check starting from yesterday
    const todayStr = cursor.toLocaleDateString('en-CA')
    if (!uniqueDates.has(todayStr)) {
        cursor.setDate(cursor.getDate() - 1)
    }

    for (let i = 0; i < 60; i++) {
        const dStr = cursor.toLocaleDateString('en-CA')
        if (uniqueDates.has(dStr)) {
            streak++
            cursor.setDate(cursor.getDate() - 1)
        } else {
            break
        }
    }
    return streak
}

export default function GoalsPage() {
    const supabase = createClient()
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
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            const sixtyDaysAgo = new Date()
            sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60)
            const startStr = sixtyDaysAgo.toLocaleDateString('en-CA')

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
                    .gte('log_date', startStr)
            ])

            if (goalsRes.error) {
                setErrorMsg('Unable to load goals.')
            } else if (goalsRes.data) {
                setGoals(goalsRes.data as Goal[])
            }

            if (profileRes.data) {
                setProfileXp(profileRes.data.xp || 0)
                setProfileLevel(profileRes.data.level || 1)
            }

            if (logsRes.data) {
                const dates = logsRes.data.map((r: { log_date: string }) => r.log_date)
                setLoggingStreak(computeLoggingStreak(dates))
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

    const startEdit = (goal: Goal) => {
        setEditingGoalId(goal.id)
        setFormTitle(goal.title)
        setFormCat(goal.category)
        setFormTarget(goal.target_value)
        setFormUnit(goal.unit || 'units')
        setFormDeadline(goal.deadline || '')
        setShowForm(true)
    }

    const saveGoal = async (override?: { title: string; category: string; target: number; unit: string }) => {
        const titleToUse = (override?.title ?? formTitle).trim()
        const catToUse = override?.category ?? formCat
        const targetToUse = Math.max(1, override?.target ?? formTarget)
        const unitToUse = (override?.unit ?? formUnit).trim() || '%'
        const deadlineToUse = override ? null : (formDeadline || null)

        if (!titleToUse) return
        setSaving(true)
        setErrorMsg(null)

        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            if (editingGoalId && !override) {
                const existing = goals.find(g => g.id === editingGoalId)
                const clampedCurrent = existing ? Math.min(existing.current_value, targetToUse) : 0
                const { error } = await supabase
                    .from('goals')
                    .update({
                        title: titleToUse,
                        category: catToUse,
                        target_value: targetToUse,
                        current_value: clampedCurrent,
                        unit: unitToUse,
                        deadline: deadlineToUse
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
                    deadline: deadlineToUse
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
        const goal = goals.find(g => g.id === id)
        if (!goal) return
        const newVal = Math.max(0, Math.min(goal.target_value, goal.current_value + delta))
        if (newVal === goal.current_value) return

        if (newVal >= goal.target_value && goal.current_value < goal.target_value) {
            setConfettiTrigger(true)
            setTimeout(() => setConfettiTrigger(false), 200)
        }

        setGoals(prev => prev.map(g => g.id === id ? { ...g, current_value: newVal } : g))
        const { error } = await supabase.from('goals').update({ current_value: newVal }).eq('id', id)
        if (error) {
            setGoals(prev => prev.map(g => g.id === id ? { ...g, current_value: goal.current_value } : g))
            setErrorMsg('Failed to update progress.')
        }
    }

    const deleteGoal = async (id: string) => {
        const previous = goals
        setGoals(prev => prev.filter(g => g.id !== id))
        const { error } = await supabase.from('goals').delete().eq('id', id)
        if (error) {
            setGoals(previous)
            setErrorMsg('Failed to delete goal.')
        }
    }

    const getCatMeta = (cat: string) => CATEGORIES.find(c => c.id === cat) || CATEGORIES[0]

    const totalGoals = goals.length
    const completedGoals = goals.filter(g => g.target_value > 0 && g.current_value >= g.target_value).length
    const activeGoals = totalGoals - completedGoals
    const avgProgress = totalGoals > 0
        ? Math.round(goals.reduce((sum, g) => sum + Math.min(100, (g.current_value / Math.max(1, g.target_value)) * 100), 0) / totalGoals)
        : 0

    const categoryCounts = useMemo(() => {
        const counts: Record<string, number> = {}
        for (const g of goals) {
            counts[g.category] = (counts[g.category] || 0) + 1
        }
        return counts
    }, [goals])

    const filteredGoals = useMemo(() => {
        if (selectedCategoryFilter === 'all') return goals
        return goals.filter(g => g.category === selectedCategoryFilter)
    }, [goals, selectedCategoryFilter])

    return (
        <div className="min-h-screen text-slate-100 pb-32 w-full">
            <ConfettiBurst trigger={confettiTrigger} />

            <div className="w-full space-y-8 pt-6">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
                    <div className="flex items-center space-x-3">
                        <Link
                            href="/dashboard"
                            aria-label="Back to Dashboard"
                            className="p-2.5 rounded-xl bg-slate-900 border border-white/[0.08] text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <div>
                            <div className="flex items-center space-x-2">
                                <Target className="w-5 h-5 text-emerald-400" />
                                <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Goals &amp; Planning</h1>
                            </div>
                            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                                Set training, sleep, and supplement targets and track completion over time.
                            </p>
                        </div>
                    </div>

                    <Button
                        onClick={() => {
                            if (showForm) {
                                resetForm()
                            } else {
                                setEditingGoalId(null)
                                setShowForm(true)
                            }
                        }}
                        size="sm"
                        className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs px-4 h-10 rounded-xl cursor-pointer self-start sm:self-auto"
                    >
                        <Plus className="w-4 h-4 mr-1.5" />
                        {showForm ? 'Close Form' : 'New Goal'}
                    </Button>
                </div>

                {errorMsg && (
                    <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-center justify-between">
                        <span>{errorMsg}</span>
                        <button onClick={() => setErrorMsg(null)} className="text-rose-200 hover:text-white">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                )}

                {/* Grounded Summary Metrics */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-5 rounded-2xl bg-slate-900/70 border border-white/[0.08]">
                        <span className="text-xs font-medium text-slate-400 block">Active Goals</span>
                        <span className="text-2xl font-black text-emerald-400 block mt-1">{activeGoals}</span>
                        <span className="text-xs text-slate-500 mt-0.5 block">{completedGoals} completed</span>
                    </div>
                    <div className="p-5 rounded-2xl bg-slate-900/70 border border-white/[0.08]">
                        <span className="text-xs font-medium text-slate-400 block">Overall Progress</span>
                        <span className="text-2xl font-black text-blue-400 block mt-1">{avgProgress}%</span>
                        <span className="text-xs text-slate-500 mt-0.5 block">Across {totalGoals} {totalGoals === 1 ? 'goal' : 'goals'}</span>
                    </div>
                    <div className="p-5 rounded-2xl bg-slate-900/70 border border-white/[0.08]">
                        <span className="text-xs font-medium text-slate-400 block">Logging Streak</span>
                        <span className="text-2xl font-black text-amber-400 block mt-1">
                            {loggingStreak} {loggingStreak === 1 ? 'Day' : 'Days'}
                        </span>
                        <span className="text-xs text-slate-500 mt-0.5 block">From supplement logs</span>
                    </div>
                    <div className="p-5 rounded-2xl bg-slate-900/70 border border-white/[0.08]">
                        <span className="text-xs font-medium text-slate-400 block">Profile Level</span>
                        <span className="text-2xl font-black text-white block mt-1">Level {profileLevel}</span>
                        <span className="text-xs text-slate-500 mt-0.5 block">{profileXp} XP earned</span>
                    </div>
                </div>

                {/* Create / Edit Goal Form */}
                <AnimatePresence>
                    {showForm && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                        >
                            <GlassCard gradient="emerald">
                                <div className="space-y-4">
                                    <div className="flex justify-between items-center border-b border-white/10 pb-3">
                                        <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                                            {editingGoalId ? 'Edit Goal' : 'Create Custom Goal'}
                                        </h2>
                                        <button onClick={resetForm} className="text-slate-400 hover:text-white cursor-pointer">
                                            <X className="w-4 h-4" />
                                        </button>
                                    </div>

                                    <div>
                                        <label className="text-xs font-semibold text-slate-400 block mb-1.5">Goal Title</label>
                                        <input
                                            value={formTitle}
                                            onChange={e => setFormTitle(e.target.value)}
                                            placeholder="e.g. Hit 8 hours of sleep for 14 nights"
                                            className="w-full bg-slate-950/70 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <span className="text-xs font-semibold text-slate-400 block">Category</span>
                                        <div className="flex flex-wrap gap-2">
                                            {CATEGORIES.map(cat => (
                                                <button
                                                    type="button"
                                                    key={cat.id}
                                                    onClick={() => setFormCat(cat.id)}
                                                    className={cn(
                                                        "flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer",
                                                        formCat === cat.id
                                                            ? "bg-emerald-500 text-slate-950"
                                                            : "bg-slate-900 border border-white/10 text-slate-400 hover:text-white"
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
                                            <label className="text-xs font-semibold text-slate-400 block mb-1.5">Target Value</label>
                                            <input
                                                type="number"
                                                min={1}
                                                value={formTarget}
                                                onChange={e => setFormTarget(Math.max(1, parseInt(e.target.value, 10) || 1))}
                                                className="w-full bg-slate-950/70 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-semibold text-slate-400 block mb-1.5">Unit</label>
                                            <input
                                                value={formUnit}
                                                onChange={e => setFormUnit(e.target.value)}
                                                placeholder="days, sessions, %"
                                                className="w-full bg-slate-950/70 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-semibold text-slate-400 block mb-1.5">Target Date (Optional)</label>
                                            <input
                                                type="date"
                                                value={formDeadline}
                                                onChange={e => setFormDeadline(e.target.value)}
                                                className="w-full bg-slate-950/70 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 [color-scheme:dark]"
                                            />
                                        </div>
                                    </div>

                                    <div className="flex justify-end space-x-3 pt-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={resetForm}
                                            className="border-slate-700 text-slate-300"
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            type="button"
                                            onClick={() => saveGoal()}
                                            disabled={saving || !formTitle.trim()}
                                            className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold"
                                        >
                                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : editingGoalId ? 'Save Changes' : 'Create Goal'}
                                        </Button>
                                    </div>
                                </div>
                            </GlassCard>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Active Goals Section with Category Filter Tabs */}
                <div className="space-y-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-bold text-white">Your Goals</h2>
                            <p className="text-xs text-slate-400">Filter by category or update daily progress.</p>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                            <button
                                onClick={() => setSelectedCategoryFilter('all')}
                                className={cn(
                                    "px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer",
                                    selectedCategoryFilter === 'all'
                                        ? 'bg-white text-slate-950 border-white'
                                        : 'bg-slate-900 border-white/[0.08] text-slate-400 hover:text-white'
                                )}
                            >
                                All ({goals.length})
                            </button>
                            {CATEGORIES.map(cat => {
                                const count = categoryCounts[cat.id] || 0
                                if (count === 0 && selectedCategoryFilter !== cat.id) return null
                                return (
                                    <button
                                        key={cat.id}
                                        onClick={() => setSelectedCategoryFilter(cat.id)}
                                        className={cn(
                                            "px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer flex items-center space-x-1.5",
                                            selectedCategoryFilter === cat.id
                                                ? 'bg-white text-slate-950 border-white'
                                                : 'bg-slate-900 border-white/[0.08] text-slate-400 hover:text-white'
                                        )}
                                    >
                                        <cat.icon className="w-3.5 h-3.5" />
                                        <span>{cat.label} ({count})</span>
                                    </button>
                                )
                            })}
                        </div>
                    </div>

                    {isLoading ? (
                        <div className="flex justify-center py-16">
                            <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
                        </div>
                    ) : filteredGoals.length === 0 ? (
                        <div className="p-8 rounded-3xl bg-slate-900/60 border border-white/[0.08] text-center space-y-4">
                            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mx-auto">
                                <Target className="w-6 h-6" />
                            </div>
                            <div className="space-y-1 max-w-md mx-auto">
                                <h3 className="text-base font-bold text-white">
                                    {goals.length === 0 ? 'No goals yet' : 'No goals in this category'}
                                </h3>
                                <p className="text-xs text-slate-400">
                                    {goals.length === 0
                                        ? 'Create a custom goal or pick one of the starter templates below to begin tracking.'
                                        : 'Try selecting All or create a goal in this category.'}
                                </p>
                            </div>
                            {goals.length === 0 ? (
                                <Button
                                    onClick={() => setShowForm(true)}
                                    className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
                                >
                                    Create Your First Goal
                                </Button>
                            ) : (
                                <Button
                                    variant="outline"
                                    onClick={() => setSelectedCategoryFilter('all')}
                                    className="border-slate-700 text-slate-300 text-xs"
                                >
                                    Show All Goals
                                </Button>
                            )}
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                            {filteredGoals.map((goal) => {
                                const cat = getCatMeta(goal.category)
                                const pct = Math.min(100, Math.round((goal.current_value / Math.max(1, goal.target_value)) * 100))
                                const isComplete = goal.current_value >= goal.target_value
                                const unitLabel = goal.unit || 'units'
                                return (
                                    <GlassCard key={goal.id} gradient={isComplete ? 'emerald' : 'blue'} glow={isComplete}>
                                        <div className="flex items-start justify-between gap-2 mb-3">
                                            <div className="flex items-center space-x-2 min-w-0">
                                                <cat.icon className={`w-4 h-4 shrink-0 ${cat.color}`} />
                                                <h3 className="text-sm font-bold text-white truncate">{goal.title}</h3>
                                            </div>
                                            <div className="flex items-center space-x-1 shrink-0">
                                                <button
                                                    onClick={() => startEdit(goal)}
                                                    aria-label={`Edit ${goal.title}`}
                                                    className="p-1 text-slate-500 hover:text-white transition-colors cursor-pointer"
                                                >
                                                    <Pencil className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    onClick={() => deleteGoal(goal.id)}
                                                    aria-label={`Delete ${goal.title}`}
                                                    className="p-1 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>

                                        <div className="flex items-baseline justify-between mb-2">
                                            <span className="text-2xl font-black text-white">
                                                <AnimatedCounter value={pct} suffix="%" />
                                            </span>
                                            <span className="text-xs text-slate-400 font-medium">
                                                {goal.current_value} / {goal.target_value} {unitLabel}
                                            </span>
                                        </div>

                                        <div className="h-2 bg-slate-950 rounded-full overflow-hidden mb-3 border border-white/[0.06]">
                                            <div
                                                className={cn("h-full rounded-full transition-all duration-300", isComplete ? 'bg-emerald-500' : 'bg-blue-500')}
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>

                                        {goal.deadline && (
                                            <div className="flex items-center space-x-1.5 text-[11px] text-slate-400 mb-3">
                                                <Calendar className="w-3 h-3" />
                                                <span>Target: {new Date(goal.deadline).toLocaleDateString()}</span>
                                            </div>
                                        )}

                                        <div className="flex space-x-2">
                                            <button
                                                onClick={() => updateProgress(goal.id, -1)}
                                                className="flex-1 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-xl py-1.5 text-xs font-semibold transition-colors border border-white/[0.06] cursor-pointer"
                                            >
                                                -1
                                            </button>
                                            <button
                                                onClick={() => updateProgress(goal.id, 1)}
                                                className="flex-1 bg-blue-600 hover:bg-blue-500 text-white rounded-xl py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                                            >
                                                +1
                                            </button>
                                            <button
                                                onClick={() => updateProgress(goal.id, 5)}
                                                className="flex-1 bg-slate-800 hover:bg-slate-700 text-white rounded-xl py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                                            >
                                                +5
                                            </button>
                                            {!isComplete ? (
                                                <button
                                                    onClick={() => updateProgress(goal.id, goal.target_value - goal.current_value)}
                                                    title="Mark complete"
                                                    aria-label="Mark complete"
                                                    className="px-2.5 bg-emerald-500/15 hover:bg-emerald-500 text-emerald-400 hover:text-slate-950 rounded-xl py-1.5 text-xs font-bold transition-colors border border-emerald-500/30 cursor-pointer"
                                                >
                                                    <Check className="w-3.5 h-3.5" />
                                                </button>
                                            ) : (
                                                <span className="px-2.5 bg-emerald-500/20 text-emerald-400 rounded-xl py-1.5 text-xs font-semibold flex items-center">
                                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                                </span>
                                            )}
                                        </div>
                                    </GlassCard>
                                )
                            })}
                        </div>
                    )}
                </div>

                {/* 1-Click Starter Templates */}
                <div className="space-y-4">
                    <div>
                        <h2 className="text-lg font-bold text-white">Goal Templates</h2>
                        <p className="text-xs text-slate-400">Add a pre-configured goal to your tracker with one click.</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {GOAL_TEMPLATES.map((tmpl, idx) => {
                            const cat = getCatMeta(tmpl.category)
                            return (
                                <div
                                    key={idx}
                                    className="p-5 rounded-2xl bg-slate-900/60 border border-white/[0.08] hover:border-emerald-500/30 transition-colors space-y-4 flex flex-col justify-between"
                                >
                                    <div className="space-y-2">
                                        <div className="flex justify-between items-center">
                                            <span className="text-[11px] font-semibold text-slate-400 flex items-center space-x-1.5">
                                                <cat.icon className={`w-3.5 h-3.5 ${cat.color}`} />
                                                <span>{cat.label}</span>
                                            </span>
                                            <span className="text-[11px] font-semibold text-slate-400">
                                                {tmpl.target} {tmpl.unit}
                                            </span>
                                        </div>
                                        <h3 className="text-sm font-bold text-white leading-snug">{tmpl.title}</h3>
                                    </div>

                                    <button
                                        onClick={() => saveGoal({
                                            title: tmpl.title,
                                            category: tmpl.category,
                                            target: tmpl.target,
                                            unit: tmpl.unit
                                        })}
                                        disabled={saving}
                                        className="w-full py-2 rounded-xl bg-white/[0.04] hover:bg-emerald-500 hover:text-slate-950 border border-white/[0.08] text-slate-200 font-semibold text-xs transition-colors flex items-center justify-center space-x-1 cursor-pointer"
                                    >
                                        <span>Add Goal</span>
                                        <ChevronRight className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            )
                        })}
                    </div>
                </div>
            </div>
        </div>
    )
}
