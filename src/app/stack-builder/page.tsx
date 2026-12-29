'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
    Layers, Loader2, Plus, CheckCircle2, ArrowLeft, Zap, Moon, Brain,
    Dumbbell, Shield, Wind, HeartPulse, Sun, Activity, Library
} from 'lucide-react'
import { Window } from '@/components/haven/haven-controls'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { Button } from '@/components/ui/button'
import { DEFAULT_SUPPLEMENT_COLOR } from '@/lib/library-helpers'
import { createClient } from '@/utils/supabase/client'
import Link from 'next/link'
import { cn } from '@/lib/utils'

const GOALS = [
    { id: 'energy', label: 'Energy', icon: Zap },
    { id: 'sleep', label: 'Better Sleep', icon: Moon },
    { id: 'focus', label: 'Focus & Clarity', icon: Brain },
    { id: 'muscle', label: 'Muscle & Recovery', icon: Dumbbell },
    { id: 'immunity', label: 'Immunity', icon: Shield },
    { id: 'stress', label: 'Stress Relief', icon: Wind },
    { id: 'longevity', label: 'Longevity', icon: HeartPulse },
    { id: 'skin', label: 'Skin & Hair', icon: Sun },
    { id: 'gut', label: 'Gut Health', icon: Activity },
]

type Recommendation = {
    name: string
    dosage: string
    timing: string
    reason: string
    category?: string
    form?: string
}

const CATEGORY_COLORS: Record<string, string> = {
    Vitamin: '#e3fbb0',
    Mineral: '#7ee8d0',
    'Amino Acid': '#3cc4b4',
    Herb: '#8ef0d6',
    'Fatty Acid': '#9fb8ad',
    Performance: '#3cc4b4',
    General: DEFAULT_SUPPLEMENT_COLOR,
}

export default function StackBuilderPage() {
    const [supabase] = useState(() => createClient())
    const { showToast } = useHavenShell()
    const [selectedGoals, setSelectedGoals] = useState<string[]>([])
    const [recommendations, setRecommendations] = useState<Recommendation[]>([])
    const [isLoading, setIsLoading] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [addedSupps, setAddedSupps] = useState<Set<string>>(new Set())
    const [addingName, setAddingName] = useState<string | null>(null)

    const toggleGoal = (id: string) => {
        setSelectedGoals(prev =>
            prev.includes(id) ? prev.filter(g => g !== id) : [...prev, id]
        )
    }

    const generateStack = async () => {
        if (selectedGoals.length === 0) return
        setIsLoading(true)
        setErrorMsg(null)

        const goalLabels = selectedGoals.map(id => GOALS.find(g => g.id === id)?.label || id).join(', ')

        const prompt = `You are a supplement protocol advisor. Based on the user's selected goals, recommend an evidence-informed supplement stack.

User's Goals: ${goalLabels}

Respond with ONLY a JSON array of 5-7 supplements. Each object must have:
- "name": supplement name (e.g. "Creatine Monohydrate")
- "dosage": recommended daily dose (e.g. "5g")
- "timing": when to take it (e.g. "Morning or post-workout")
- "category": one of "Vitamin", "Mineral", "Amino Acid", "Herb", "Fatty Acid", "Performance", "General"
- "form": one of "Powder", "Pill", "Liquid", "Gummy"
- "reason": one concise sentence explaining why it supports the selected goals

No markdown, no backticks, just the JSON array.`

        try {
            const res = await fetch('/api/gemini', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt })
            })

            if (!res.ok) {
                const errData = await res.json().catch(() => null)
                throw new Error(
                    typeof errData?.error === 'string' && errData.error.trim()
                        ? errData.error
                        : `Failed to generate recommendations (HTTP ${res.status}).`
                )
            }

            const data = await res.json()
            let parsed = data.response
            if (typeof parsed === 'string') {
                parsed = parsed.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
                parsed = JSON.parse(parsed)
            }

            if (Array.isArray(parsed) && parsed.length > 0) {
                setRecommendations(parsed)
            } else {
                setErrorMsg('No recommendations returned. Please try again.')
            }
        } catch (err) {
            console.error('Stack builder error:', err)
            setErrorMsg(
                err instanceof Error && err.message
                    ? err.message
                    : 'Unable to generate stack right now. Please try again.'
            )
        } finally {
            setIsLoading(false)
        }
    }

    const addToLibrary = async (rec: Recommendation) => {
        setAddingName(rec.name)
        setErrorMsg(null)
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) {
                setErrorMsg('Please sign in to save supplements to your library.')
                return
            }

            const category = rec.category || 'General'
            const form = ['Powder', 'Pill', 'Liquid', 'Gummy'].includes(rec.form || '') ? rec.form! : 'Pill'
            const colorHex = CATEGORY_COLORS[category] || DEFAULT_SUPPLEMENT_COLOR

            const { error } = await supabase.from('supplements').insert({
                user_id: user.id,
                name: rec.name,
                brand: '',
                category,
                form,
                color_hex: colorHex,
            })

            if (error) throw error

            setAddedSupps(prev => new Set(prev).add(rec.name))
            showToast(`${rec.name} added to library`)
        } catch (err) {
            console.error('Error adding supplement to library:', err)
            setErrorMsg(`Failed to add ${rec.name} to your library.`)
        } finally {
            setAddingName(null)
        }
    }

    return (
        <Window strong>
            <div className="flex flex-col space-y-6 text-[var(--hv-text)]">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--hv-line)] pb-5">
                    <div>
                        <Link
                            href="/dashboard"
                            className="text-[var(--hv-mute)] text-xs font-semibold inline-flex items-center mb-2.5 hover:text-[var(--hv-text)] transition-colors"
                        >
                            <ArrowLeft className="w-3.5 h-3.5 mr-1.5" /> Back to Dashboard
                        </Link>
                        <div className="flex items-center space-x-2.5">
                            <Layers className="w-6 h-6 text-[var(--hv-accent-ink)]" />
                            <h1 className="text-[26px] font-semibold text-[var(--hv-text)] tracking-tight">
                                Stack Builder
                            </h1>
                        </div>
                        <p className="text-[var(--hv-mute)] text-sm mt-1">
                            Select your health and training priorities to draft a tailored supplement list.
                        </p>
                    </div>

                    <Button asChild variant="outline" size="sm" className="self-start sm:self-auto">
                        <Link href="/library" className="inline-flex items-center space-x-2">
                            <Library className="w-4 h-4 text-[var(--hv-accent-ink)]" />
                            <span>Open Library</span>
                        </Link>
                    </Button>
                </div>

                {errorMsg && (
                    <div
                        role="alert"
                        className="p-3.5 rounded-2xl bg-[var(--destructive)]/15 border border-[var(--destructive)]/35 text-xs font-medium text-[var(--destructive-text)]"
                    >
                        {errorMsg}
                    </div>
                )}

                {/* Goal Picker */}
                <AnimatePresence>
                    {recommendations.length === 0 && (
                        <motion.div
                            exit={{ opacity: 0, height: 0 }}
                            className="bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-[28px] p-6 sm:p-8 space-y-6"
                        >
                            <div>
                                <h2 className="text-base font-semibold text-[var(--hv-text)]">
                                    1. Choose your priorities
                                </h2>
                                <p className="text-xs text-[var(--hv-mute)] mt-1">
                                    Pick one or more areas to focus on.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                {GOALS.map(goal => {
                                    const selected = selectedGoals.includes(goal.id)
                                    const Icon = goal.icon
                                    return (
                                        <button
                                            type="button"
                                            key={goal.id}
                                            onClick={() => toggleGoal(goal.id)}
                                            aria-pressed={selected}
                                            className={cn(
                                                'flex items-center space-x-3 px-4 py-3.5 rounded-2xl border text-sm font-semibold transition-colors text-left cursor-pointer',
                                                selected
                                                    ? 'bg-[image:var(--hv-grad)] border-transparent text-[var(--hv-ink-grad)]'
                                                    : 'bg-[var(--hv-card)] border-[var(--hv-line)] text-[var(--hv-text)] hover:border-[var(--hv-accent-ink)] hover:bg-[var(--hv-pill-bg)]'
                                            )}
                                        >
                                            <Icon className="w-4 h-4 shrink-0" />
                                            <span>{goal.label}</span>
                                        </button>
                                    )
                                })}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <Button
                                    type="button"
                                    onClick={generateStack}
                                    disabled={selectedGoals.length === 0 || isLoading}
                                    className="w-full sm:w-auto px-8 h-11 font-semibold"
                                >
                                    {isLoading ? (
                                        <>
                                            <Loader2 className="w-4 h-4 animate-spin mr-2" /> Building stack...
                                        </>
                                    ) : (
                                        <>Build Stack ({selectedGoals.length} selected)</>
                                    )}
                                </Button>

                                <p className="text-[11px] text-[var(--hv-mute)]">
                                    AI-assisted ideas, not medical advice.{' '}
                                    <Link
                                        href="/disclaimer"
                                        className="text-[var(--hv-accent-ink)] underline underline-offset-2 hover:text-[var(--hv-accent-warm)]"
                                    >
                                        Health disclaimer
                                    </Link>
                                </p>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Results */}
                {recommendations.length > 0 && (
                    <div className="space-y-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="text-xl font-semibold text-[var(--hv-text)]">
                                    Suggested Stack
                                </h2>
                                <p className="text-xs text-[var(--hv-mute)] mt-0.5">
                                    Add items directly to your library, then configure schedules there.{' '}
                                    <Link
                                        href="/disclaimer"
                                        className="text-[var(--hv-accent-ink)] underline underline-offset-2 hover:text-[var(--hv-accent-warm)]"
                                    >
                                        Health disclaimer
                                    </Link>
                                </p>
                            </div>
                            <div className="flex items-center space-x-3">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => { setRecommendations([]); setAddedSupps(new Set()); setErrorMsg(null) }}
                                >
                                    Start Over
                                </Button>
                                <Button asChild size="sm">
                                    <Link href="/library">View in Library</Link>
                                </Button>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {recommendations.map((rec, i) => {
                                const isAdded = addedSupps.has(rec.name)
                                const isAdding = addingName === rec.name
                                return (
                                    <motion.div
                                        key={rec.name}
                                        className="bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-[24px] p-5 flex flex-col justify-between space-y-4"
                                        initial={{ opacity: 0, y: 12 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: i * 0.05 }}
                                    >
                                        <div>
                                            <div className="flex items-start justify-between gap-3 mb-2">
                                                <div>
                                                    <h3 className="font-semibold text-[var(--hv-text)] text-base">
                                                        {rec.name}
                                                    </h3>
                                                    <div className="flex flex-wrap items-center gap-2 mt-1">
                                                        <span className="text-xs text-[var(--hv-accent-ink)] font-semibold">
                                                            {rec.dosage}
                                                        </span>
                                                        <span className="text-xs text-[var(--hv-mute)]">&bull;</span>
                                                        <span className="text-xs text-[var(--hv-accent-warm)] font-semibold">
                                                            {rec.timing}
                                                        </span>
                                                        {rec.form && (
                                                            <>
                                                                <span className="text-xs text-[var(--hv-mute)]">&bull;</span>
                                                                <span className="text-xs text-[var(--hv-mute)] font-medium">
                                                                    {rec.form}
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant={isAdded ? 'mint' : 'default'}
                                                    className="h-8 text-xs shrink-0"
                                                    onClick={() => void addToLibrary(rec)}
                                                    disabled={isAdded || isAdding}
                                                >
                                                    {isAdding ? (
                                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                    ) : isAdded ? (
                                                        <><CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Added</>
                                                    ) : (
                                                        <><Plus className="w-3.5 h-3.5 mr-1" /> Add</>
                                                    )}
                                                </Button>
                                            </div>
                                            <p className="text-xs text-[var(--hv-mute)] leading-relaxed">
                                                {rec.reason}
                                            </p>
                                        </div>
                                    </motion.div>
                                )
                            })}
                        </div>
                    </div>
                )}
            </div>
        </Window>
    )
}
