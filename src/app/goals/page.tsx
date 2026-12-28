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
    title: string | null
    category: string | null
    target_value: number | null
    current_value: number | null
    unit?: string | null
    deadline?: string | null
    created_at?: string
}

const CATEGORIES = [
    { id: 'muscle', label: 'Muscle & Strength', icon: Dumbbell, color: 'text-[#7B1928]' },
    { id: 'sleep', label: 'Sleep', icon: Moon, color: 'text-[#1B6B78]' },
    { id: 'energy', label: 'Energy', icon: Zap, color: 'text-[#C84B28]' },
    { id: 'focus', label: 'Focus', icon: Brain, color: 'text-[#7B1928]' },
    { id: 'health', label: 'General Health', icon: Heart, color: 'text-[#A82117]' },
    { id: 'recovery', label: 'Recovery', icon: Activity, color: 'text-[#1B6B78]' },
    { id: 'hydration', label: 'Hydration', icon: Droplets, color: 'text-[#1B6B78]' },
    { id: 'nutrition', label: 'Nutrition', icon: Utensils, color: 'text-[#9E5847]' },
    { id: 'consistency', label: 'Consistency', icon: Flame, color: 'text-[#A82117]' }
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

function parseLocalDate(dateStr: string | null | undefined): string | null {
    if (!dateStr) return null
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr)
    const d = isoMatch
        ? new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]))
        : new Date(dateStr)
    if (Number.isNaN(d.getTime())) return null
    return d.toLocaleDateString()
}

function computeLoggingStreak(logDates: string[]): number {
    if (logDates.length === 0) return 0
    const uniqueDates = new Set(logDates)
    let streak = 0
    const cursor = new Date()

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
                const dates = logsRes.data.map((r: { log_date: string }) => r.log_date).filter(Boolean)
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
        const deadlineToUse = override ? null : (formDeadline || null)

        if (!titleToUse) return
        setSaving(true)
        setErrorMsg(null)

        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            if (editingGoalId && !override) {
                const existing = goals.find(g => g.id === editingGoalId)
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
        const currentVal = goal.current_value ?? 0
        const targetVal = Math.max(1, goal.target_value ?? 1)
        const newVal = Math.max(0, Math.min(targetVal, currentVal + delta))
        if (newVal === currentVal) return

        if (newVal >= targetVal && currentVal < targetVal) {
            setConfettiTrigger(true)
            setTimeout(() => setConfettiTrigger(false), 200)
        }

        setGoals(prev => prev.map(g => g.id === id ? { ...g, current_value: newVal } : g))
        const { error } = await supabase.from('goals').update({ current_value: newVal }).eq('id', id)
        if (error) {
            setGoals(prev => prev.map(g => g.id === id ? { ...g, current_value: currentVal } : g))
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

    const getCatMeta = (cat: string | null | undefined) =>
        CATEGORIES.find(c => c.id === cat) || CATEGORIES[0]

    const totalGoals = goals.length
    const completedGoals = goals.filter(g => {
        const targetVal = Math.max(1, g.target_value ?? 1)
        const currentVal = g.current_value ?? 0
        return currentVal >= targetVal
    }).length
    const activeGoals = totalGoals - completedGoals
    const avgProgress = totalGoals > 0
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
        return goals.filter(g => (g.category || 'muscle') === selectedCategoryFilter)
    }, [goals, selectedCategoryFilter])

    return (
        <div className="min-h-screen text-[#7B1928] pb-32 w-full">
            <ConfettiBurst trigger={confettiTrigger} />

            <div className="w-full space-y-8 pt-6">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#7B1928]/14 pb-5">
                    <div className="flex items-center space-x-3">
                        <Link
                            href="/dashboard"
                            aria-label="Back to Dashboard"
                            className="p-2.5 rounded-xl bg-[#FBF5EE] border border-[#7B1928]/16 text-[#8B313C] hover:text-[#7B1928] hover:bg-[#E5F9FC] transition-colors"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <div>
                            <div className="flex items-center space-x-2">
                                <Target className="w-5 h-5 text-[#1B6B78]" />
                                <h1 className="text-2xl sm:text-3xl font-black text-[#7B1928] tracking-tight">Goals &amp; Planning</h1>
                            </div>
                            <p className="text-xs sm:text-sm text-[#8B313C] mt-0.5">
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
                        className="bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] font-bold text-xs px-4 h-10 rounded-xl cursor-pointer self-start sm:self-auto"
                    >
                        <Plus className="w-4 h-4 mr-1.5" />
                        {showForm ? 'Close Form' : 'New Goal'}
                    </Button>
                </div>

                {errorMsg && (
                    <div className="p-3.5 rounded-2xl bg-[#CF2D20]/10 border border-[#CF2D20]/30 text-xs font-medium text-[#A82117] flex items-center justify-between">
                        <span>{errorMsg}</span>
                        <button
                            type="button"
                            onClick={() => setErrorMsg(null)}
                            aria-label="Dismiss error"
                            className="text-[#7B1928] hover:text-[#3D0B13] cursor-pointer"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                )}

                {/* Grounded Summary Metrics */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-5 rounded-2xl bg-[#FBF5EE] border border-[#7B1928]/14 shadow-xs">
                        <span className="text-xs font-semibold text-[#8B313C] block">Active Goals</span>
                        <span className="text-2xl font-black text-[#1B6B78] block mt-1">{activeGoals}</span>
                        <span className="text-xs text-[#8B313C] mt-0.5 block">{completedGoals} completed</span>
                    </div>
                    <div className="p-5 rounded-2xl bg-[#FBF5EE] border border-[#7B1928]/14 shadow-xs">
                        <span className="text-xs font-semibold text-[#8B313C] block">Overall Progress</span>
                        <span className="text-2xl font-black text-[#7B1928] block mt-1">{avgProgress}%</span>
                        <span className="text-xs text-[#8B313C] mt-0.5 block">Across {totalGoals} {totalGoals === 1 ? 'goal' : 'goals'}</span>
                    </div>
                    <div className="p-5 rounded-2xl bg-[#FBF5EE] border border-[#7B1928]/14 shadow-xs">
                        <span className="text-xs font-semibold text-[#8B313C] block">Logging Streak</span>
                        <span className="text-2xl font-black text-[#C84B28] block mt-1">
                            {loggingStreak} {loggingStreak === 1 ? 'Day' : 'Days'}
                        </span>
                        <span className="text-xs text-[#8B313C] mt-0.5 block">From supplement logs</span>
                    </div>
                    <div className="p-5 rounded-2xl bg-[#FBF5EE] border border-[#7B1928]/14 shadow-xs">
                        <span className="text-xs font-semibold text-[#8B313C] block">Profile Level</span>
                        <span className="text-2xl font-black text-[#7B1928] block mt-1">Level {profileLevel}</span>
                        <span className="text-xs text-[#8B313C] mt-0.5 block">{profileXp} XP earned</span>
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
                                    <div className="flex justify-between items-center border-b border-[#7B1928]/14 pb-3">
                                        <h2 className="text-sm font-bold text-[#7B1928] uppercase tracking-wider">
                                            {editingGoalId ? 'Edit Goal' : 'Create Custom Goal'}
                                        </h2>
                                        <button
                                            type="button"
                                            onClick={resetForm}
                                            aria-label="Close goal form"
                                            className="text-[#8B313C] hover:text-[#7B1928] cursor-pointer"
                                        >
                                            <X className="w-4 h-4" />
                                        </button>
                                    </div>

                                    <div>
                                        <label className="text-xs font-semibold text-[#7B1928] block mb-1.5">Goal Title</label>
                                        <input
                                            value={formTitle}
                                            onChange={e => setFormTitle(e.target.value)}
                                            placeholder="e.g. Hit 8 hours of sleep for 14 nights"
                                            className="w-full bg-[#FFFFFF] border border-[rgba(123,25,40,0.55)] rounded-xl px-4 py-3 text-sm text-[#7B1928] placeholder:text-[#8B313C] focus:outline-none focus:ring-2 focus:ring-[#CF2D20]/40"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <span className="text-xs font-semibold text-[#7B1928] block">Category</span>
                                        <div className="flex flex-wrap gap-2">
                                            {CATEGORIES.map(cat => (
                                                <button
                                                    type="button"
                                                    key={cat.id}
                                                    onClick={() => setFormCat(cat.id)}
                                                    className={cn(
                                                        'flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer border',
                                                        formCat === cat.id
                                                            ? 'bg-[#7B1928] text-[#F8ECE1] border-[#7B1928]'
                                                            : 'bg-[#FBF5EE] border-[#7B1928]/20 text-[#7B1928] hover:bg-[#E5F9FC]'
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
                                            <label className="text-xs font-semibold text-[#7B1928] block mb-1.5">Target Value</label>
                                            <input
                                                type="number"
                                                min={1}
                                                value={formTarget}
                                                onChange={e => setFormTarget(Math.max(1, parseInt(e.target.value, 10) || 1))}
                                                className="w-full bg-[#FFFFFF] border border-[rgba(123,25,40,0.55)] rounded-xl px-3 py-2.5 text-sm text-[#7B1928] focus:outline-none focus:ring-2 focus:ring-[#CF2D20]/40"
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-semibold text-[#7B1928] block mb-1.5">Unit</label>
                                            <input
                                                value={formUnit}
                                                onChange={e => setFormUnit(e.target.value)}
                                                placeholder="days, sessions, %"
                                                className="w-full bg-[#FFFFFF] border border-[rgba(123,25,40,0.55)] rounded-xl px-3 py-2.5 text-sm text-[#7B1928] placeholder:text-[#8B313C] focus:outline-none focus:ring-2 focus:ring-[#CF2D20]/40"
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-semibold text-[#7B1928] block mb-1.5">Target Date (Optional)</label>
                                            <input
                                                type="date"
                                                value={formDeadline}
                                                onChange={e => setFormDeadline(e.target.value)}
                                                className="w-full bg-[#FFFFFF] border border-[rgba(123,25,40,0.55)] rounded-xl px-3 py-2.5 text-sm text-[#7B1928] focus:outline-none focus:ring-2 focus:ring-[#CF2D20]/40 [color-scheme:light]"
                                            />
                                        </div>
                                    </div>

                                    <div className="flex justify-end space-x-3 pt-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={resetForm}
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            type="button"
                                            onClick={() => saveGoal()}
                                            disabled={saving || !formTitle.trim()}
                                            className="bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] font-bold"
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
                            <h2 className="text-lg font-bold text-[#7B1928]">Your Goals</h2>
                            <p className="text-xs text-[#8B313C]">Filter by category or update daily progress.</p>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                            <button
                                onClick={() => setSelectedCategoryFilter('all')}
                                className={cn(
                                    'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer',
                                    selectedCategoryFilter === 'all'
                                        ? 'bg-[#7B1928] text-[#F8ECE1] border-[#7B1928]'
                                        : 'bg-[#FBF5EE] border-[#7B1928]/16 text-[#7B1928] hover:bg-[#E5F9FC]'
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
                                            'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer flex items-center space-x-1.5',
                                            selectedCategoryFilter === cat.id
                                                ? 'bg-[#7B1928] text-[#F8ECE1] border-[#7B1928]'
                                                : 'bg-[#FBF5EE] border-[#7B1928]/16 text-[#7B1928] hover:bg-[#E5F9FC]'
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
                            <Loader2 className="w-6 h-6 animate-spin text-[#7B1928]" />
                        </div>
                    ) : filteredGoals.length === 0 ? (
                        <div className="p-8 rounded-3xl bg-[#FBF5EE] border border-[#7B1928]/14 text-center space-y-4 shadow-xs">
                            <div className="w-12 h-12 rounded-2xl bg-[#E5F9FC] border border-[#1B6B78]/25 flex items-center justify-center text-[#1B6B78] mx-auto">
                                <Target className="w-6 h-6" />
                            </div>
                            <div className="space-y-1 max-w-md mx-auto">
                                <h3 className="text-base font-bold text-[#7B1928]">
                                    {goals.length === 0 ? 'No goals yet' : 'No goals in this category'}
                                </h3>
                                <p className="text-xs text-[#8B313C]">
                                    {goals.length === 0
                                        ? 'Create a custom goal or pick one of the starter templates below to begin tracking.'
                                        : 'Try selecting All or create a goal in this category.'}
                                </p>
                            </div>
                            {goals.length === 0 ? (
                                <Button
                                    onClick={() => setShowForm(true)}
                                    className="bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] font-bold text-xs"
                                >
                                    Create Your First Goal
                                </Button>
                            ) : (
                                <Button
                                    variant="outline"
                                    onClick={() => setSelectedCategoryFilter('all')}
                                    className="text-xs"
                                >
                                    Show All Goals
                                </Button>
                            )}
                        </div>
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
                                                <h3 className="text-sm font-bold text-[#7B1928] truncate">{title}</h3>
                                            </div>
                                            <div className="flex items-center space-x-1 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => startEdit(goal)}
                                                    aria-label={`Edit ${title}`}
                                                    className="p-1 text-[#8B313C] hover:text-[#7B1928] transition-colors cursor-pointer"
                                                >
                                                    <Pencil className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => deleteGoal(goal.id)}
                                                    aria-label={`Delete ${title}`}
                                                    className="p-1 text-[#8B313C] hover:text-[#A82117] transition-colors cursor-pointer"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>

                                        <div className="flex items-baseline justify-between mb-2">
                                            <span className="text-2xl font-black text-[#7B1928]">
                                                <AnimatedCounter value={pct} suffix="%" />
                                            </span>
                                            <span className="text-xs text-[#8B313C] font-semibold">
                                                {currentVal} / {targetVal} {unitLabel}
                                            </span>
                                        </div>

                                        <div className="h-2.5 bg-[#F3DDD4] rounded-full overflow-hidden mb-3 border border-[#7B1928]/15">
                                            <div
                                                className={cn(
                                                    'h-full rounded-full transition-all duration-300',
                                                    isComplete ? 'bg-[#1B6B78]' : 'bg-[#7B1928]'
                                                )}
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>

                                        {formattedDeadline && (
                                            <div className="flex items-center space-x-1.5 text-[11px] text-[#8B313C] mb-3 font-medium">
                                                <Calendar className="w-3 h-3" />
                                                <span>Target: {formattedDeadline}</span>
                                            </div>
                                        )}

                                        <div className="flex space-x-2">
                                            <button
                                                type="button"
                                                onClick={() => updateProgress(goal.id, -1)}
                                                className="flex-1 bg-[#F8ECE1] hover:bg-[#F3DDD4] text-[#7B1928] rounded-xl py-1.5 text-xs font-semibold transition-colors border border-[#7B1928]/18 cursor-pointer"
                                            >
                                                -1
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => updateProgress(goal.id, 1)}
                                                className="flex-1 bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] rounded-xl py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                                            >
                                                +1
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => updateProgress(goal.id, 5)}
                                                className="flex-1 bg-[#F3DDD4] hover:bg-[#E7BCAD] text-[#7B1928] rounded-xl py-1.5 text-xs font-semibold transition-colors border border-[#7B1928]/15 cursor-pointer"
                                            >
                                                +5
                                            </button>
                                            {!isComplete ? (
                                                <button
                                                    type="button"
                                                    onClick={() => updateProgress(goal.id, targetVal - currentVal)}
                                                    title="Mark complete"
                                                    aria-label="Mark complete"
                                                    className="px-2.5 bg-[#E5F9FC] hover:bg-[#1B6B78] text-[#1B6B78] hover:text-[#FFFFFF] rounded-xl py-1.5 text-xs font-bold transition-colors border border-[#1B6B78]/30 cursor-pointer"
                                                >
                                                    <Check className="w-3.5 h-3.5" />
                                                </button>
                                            ) : (
                                                <span className="px-2.5 bg-[#E5F9FC] text-[#1B6B78] rounded-xl py-1.5 text-xs font-semibold flex items-center border border-[#1B6B78]/25">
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
                        <h2 className="text-lg font-bold text-[#7B1928]">Goal Templates</h2>
                        <p className="text-xs text-[#8B313C]">Add a pre-configured goal to your tracker with one click.</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {GOAL_TEMPLATES.map((tmpl, idx) => {
                            const cat = getCatMeta(tmpl.category)
                            return (
                                <div
                                    key={idx}
                                    className="p-5 rounded-2xl bg-[#FBF5EE] border border-[#7B1928]/14 hover:border-[#7B1928]/30 transition-colors space-y-4 flex flex-col justify-between shadow-xs"
                                >
                                    <div className="space-y-2">
                                        <div className="flex justify-between items-center gap-2">
                                            <span className="text-[11px] font-semibold text-[#8B313C] flex items-center space-x-1.5">
                                                <cat.icon className={`w-3.5 h-3.5 ${cat.color}`} />
                                                <span>{cat.label}</span>
                                            </span>
                                            <span className="text-[11px] font-semibold text-[#8B313C] shrink-0">
                                                {tmpl.target} {tmpl.unit}
                                            </span>
                                        </div>
                                        <h3 className="text-sm font-bold text-[#7B1928] leading-snug">{tmpl.title}</h3>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => saveGoal({
                                            title: tmpl.title,
                                            category: tmpl.category,
                                            target: tmpl.target,
                                            unit: tmpl.unit
                                        })}
                                        disabled={saving}
                                        className="w-full py-2 rounded-xl bg-[#F3DDD4] hover:bg-[#7B1928] text-[#7B1928] hover:text-[#F8ECE1] border border-[#7B1928]/18 font-semibold text-xs transition-colors flex items-center justify-center space-x-1 cursor-pointer"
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
