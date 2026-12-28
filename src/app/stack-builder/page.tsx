'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
    Layers, Loader2, Plus, CheckCircle2, ArrowLeft, Zap, Moon, Brain,
    Dumbbell, Shield, Wind, HeartPulse, Sun, Activity, Library
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { createClient } from '@/utils/supabase/client'
import Link from 'next/link'
import { cn } from '@/lib/utils'

const GOALS = [
    { id: 'energy', label: 'Energy', icon: Zap, color: 'bg-amber-500/15 border-amber-500/30 text-amber-300' },
    { id: 'sleep', label: 'Better Sleep', icon: Moon, color: 'bg-indigo-500/15 border-indigo-500/30 text-indigo-300' },
    { id: 'focus', label: 'Focus & Clarity', icon: Brain, color: 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300' },
    { id: 'muscle', label: 'Muscle & Recovery', icon: Dumbbell, color: 'bg-rose-500/15 border-rose-500/30 text-rose-300' },
    { id: 'immunity', label: 'Immunity', icon: Shield, color: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' },
    { id: 'stress', label: 'Stress Relief', icon: Wind, color: 'bg-violet-500/15 border-violet-500/30 text-violet-300' },
    { id: 'longevity', label: 'Longevity', icon: HeartPulse, color: 'bg-pink-500/15 border-pink-500/30 text-pink-300' },
    { id: 'skin', label: 'Skin & Hair', icon: Sun, color: 'bg-orange-500/15 border-orange-500/30 text-orange-300' },
    { id: 'gut', label: 'Gut Health', icon: Activity, color: 'bg-teal-500/15 border-teal-500/30 text-teal-300' },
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
    Vitamin: '#f59e0b',
    Mineral: '#3b82f6',
    'Amino Acid': '#a855f7',
    Herb: '#10b981',
    'Fatty Acid': '#06b6d4',
    Performance: '#ef4444',
}

export default function StackBuilderPage() {
    const supabase = createClient()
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
                throw new Error('Failed to generate recommendations.')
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
            setErrorMsg('Unable to generate stack right now. Please try again.')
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
            const colorHex = CATEGORY_COLORS[category] || '#3b82f6'

            const { error } = await supabase.from('supplements').insert({
                user_id: user.id,
                name: rec.name,
                brand: 'Recommended',
                category,
                form,
                color_hex: colorHex,
            })

            if (error) throw error

            setAddedSupps(prev => new Set(prev).add(rec.name))
        } catch (err) {
            console.error('Error adding supplement to library:', err)
            setErrorMsg(`Failed to add ${rec.name} to your library.`)
        } finally {
            setAddingName(null)
        }
    }

    return (
        <div className="flex min-h-screen flex-col pt-8 pb-32">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.08] pb-5 mb-8">
                <div>
                    <Link href="/dashboard" className="text-slate-400 text-xs font-medium inline-flex items-center mb-3 hover:text-white transition-colors">
                        <ArrowLeft className="w-3.5 h-3.5 mr-1.5" /> Back to Dashboard
                    </Link>
                    <div className="flex items-center space-x-2.5">
                        <Layers className="w-6 h-6 text-amber-400" />
                        <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Stack Builder</h1>
                    </div>
                    <p className="text-slate-400 text-sm mt-1">
                        Select your health and training priorities to draft a tailored supplement list.
                    </p>
                </div>

                <Link
                    href="/library"
                    className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-slate-900 border border-white/[0.08] hover:border-white/20 text-xs font-semibold text-slate-200 transition-colors self-start sm:self-auto"
                >
                    <Library className="w-4 h-4 text-blue-400" />
                    <span>Open Library</span>
                </Link>
            </div>

            {errorMsg && (
                <div className="mb-6 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300">
                    {errorMsg}
                </div>
            )}

            {/* Goal Picker */}
            <AnimatePresence>
                {recommendations.length === 0 && (
                    <motion.div exit={{ opacity: 0, height: 0 }} className="bg-slate-900/60 border border-white/[0.08] rounded-3xl p-6 sm:p-8 space-y-6">
                        <div>
                            <h2 className="text-base font-bold text-white">1. Choose your priorities</h2>
                            <p className="text-xs text-slate-400 mt-1">Pick one or more areas to focus on.</p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                            {GOALS.map(goal => {
                                const selected = selectedGoals.includes(goal.id)
                                const Icon = goal.icon
                                return (
                                    <button
                                        key={goal.id}
                                        onClick={() => toggleGoal(goal.id)}
                                        className={cn(
                                            'flex items-center space-x-3 px-4 py-3.5 rounded-2xl border text-sm font-semibold transition-colors text-left cursor-pointer',
                                            selected
                                                ? goal.color
                                                : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20 hover:text-white'
                                        )}
                                    >
                                        <Icon className="w-4 h-4 shrink-0" />
                                        <span>{goal.label}</span>
                                    </button>
                                )
                            })}
                        </div>

                        <Button
                            onClick={generateStack}
                            disabled={selectedGoals.length === 0 || isLoading}
                            className="w-full sm:w-auto px-8 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold h-11 rounded-xl cursor-pointer"
                        >
                            {isLoading ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin mr-2" /> Building stack...
                                </>
                            ) : (
                                <>Build Stack ({selectedGoals.length} selected)</>
                            )}
                        </Button>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Results */}
            {recommendations.length > 0 && (
                <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-xl font-bold text-white">Suggested Stack</h2>
                            <p className="text-xs text-slate-400 mt-0.5">Add items directly to your library, then configure schedules there.</p>
                        </div>
                        <div className="flex items-center space-x-3">
                            <button
                                onClick={() => { setRecommendations([]); setAddedSupps(new Set()); setErrorMsg(null) }}
                                className="text-xs font-semibold text-slate-400 hover:text-white px-3 py-2 rounded-xl bg-slate-900 border border-white/[0.08] cursor-pointer"
                            >
                                Start Over
                            </button>
                            <Link
                                href="/library"
                                className="text-xs font-semibold text-white px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 transition-colors"
                            >
                                View in Library
                            </Link>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {recommendations.map((rec, i) => {
                            const isAdded = addedSupps.has(rec.name)
                            const isAdding = addingName === rec.name
                            return (
                                <motion.div
                                    key={rec.name}
                                    className="bg-slate-900/70 border border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between space-y-4"
                                    initial={{ opacity: 0, y: 12 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: i * 0.05 }}
                                >
                                    <div>
                                        <div className="flex items-start justify-between gap-3 mb-2">
                                            <div>
                                                <h3 className="font-bold text-white text-base">{rec.name}</h3>
                                                <div className="flex flex-wrap items-center gap-2 mt-1">
                                                    <span className="text-xs text-blue-400 font-semibold">{rec.dosage}</span>
                                                    <span className="text-xs text-slate-600">•</span>
                                                    <span className="text-xs text-amber-400 font-medium">{rec.timing}</span>
                                                    {rec.form && (
                                                        <>
                                                            <span className="text-xs text-slate-600">•</span>
                                                            <span className="text-xs text-slate-400">{rec.form}</span>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                            <Button
                                                size="sm"
                                                variant={isAdded ? 'outline' : 'default'}
                                                className={isAdded
                                                    ? 'border-emerald-500/30 text-emerald-400 h-8 text-xs shrink-0'
                                                    : 'bg-blue-600 hover:bg-blue-500 h-8 text-xs shrink-0 cursor-pointer'
                                                }
                                                onClick={() => addToLibrary(rec)}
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
                                        <p className="text-xs text-slate-300 leading-relaxed">{rec.reason}</p>
                                    </div>
                                </motion.div>
                            )
                        })}
                    </div>
                </div>
            )}
        </div>
    )
}
