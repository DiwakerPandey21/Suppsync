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
    { id: 'energy', label: 'Energy', icon: Zap, color: 'bg-[#E7BCAD]/65 border-[#7B1928]/35 text-[#3D0B13]' },
    { id: 'sleep', label: 'Better Sleep', icon: Moon, color: 'bg-[#E5F9FC] border-[#1B6B78]/40 text-[#1B6B78]' },
    { id: 'focus', label: 'Focus & Clarity', icon: Brain, color: 'bg-[#7B1928] border-[#7B1928] text-[#F8ECE1]' },
    { id: 'muscle', label: 'Muscle & Recovery', icon: Dumbbell, color: 'bg-[#CF2D20]/15 border-[#CF2D20]/40 text-[#A82117]' },
    { id: 'immunity', label: 'Immunity', icon: Shield, color: 'bg-[#E5F9FC] border-[#1B6B78]/40 text-[#1B6B78]' },
    { id: 'stress', label: 'Stress Relief', icon: Wind, color: 'bg-[#F3DDD4] border-[#7B1928]/35 text-[#7B1928]' },
    { id: 'longevity', label: 'Longevity', icon: HeartPulse, color: 'bg-[#E7BCAD]/65 border-[#7B1928]/35 text-[#3D0B13]' },
    { id: 'skin', label: 'Skin & Hair', icon: Sun, color: 'bg-[#E6623D]/20 border-[#C84B28]/45 text-[#7B1928]' },
    { id: 'gut', label: 'Gut Health', icon: Activity, color: 'bg-[#E5F9FC] border-[#1B6B78]/40 text-[#1B6B78]' },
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
    Vitamin: '#C84B28',
    Mineral: '#1B6B78',
    'Amino Acid': '#7B1928',
    Herb: '#1B6B78',
    'Fatty Acid': '#9E5847',
    Performance: '#A82117',
    General: '#7B1928',
}

export default function StackBuilderPage() {
    const [supabase] = useState(() => createClient())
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
            const colorHex = CATEGORY_COLORS[category] || '#7B1928'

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
        <div className="flex min-h-screen flex-col pt-8 pb-32 text-[#7B1928]">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#7B1928]/14 pb-5 mb-8">
                <div>
                    <Link href="/dashboard" className="text-[#8B313C] text-xs font-semibold inline-flex items-center mb-3 hover:text-[#7B1928] transition-colors">
                        <ArrowLeft className="w-3.5 h-3.5 mr-1.5" /> Back to Dashboard
                    </Link>
                    <div className="flex items-center space-x-2.5">
                        <Layers className="w-6 h-6 text-[#C84B28]" />
                        <h1 className="text-2xl sm:text-3xl font-black text-[#7B1928] tracking-tight">Stack Builder</h1>
                    </div>
                    <p className="text-[#8B313C] text-sm mt-1">
                        Select your health and training priorities to draft a tailored supplement list.
                    </p>
                </div>

                <Link
                    href="/library"
                    className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-[#FBF5EE] border border-[#7B1928]/16 hover:border-[#7B1928]/35 hover:bg-[#E5F9FC] text-xs font-semibold text-[#7B1928] transition-colors self-start sm:self-auto"
                >
                    <Library className="w-4 h-4 text-[#1B6B78]" />
                    <span>Open Library</span>
                </Link>
            </div>

            {errorMsg && (
                <div className="mb-6 p-3.5 rounded-2xl bg-[#CF2D20]/10 border border-[#CF2D20]/30 text-xs font-medium text-[#A82117]">
                    {errorMsg}
                </div>
            )}

            {/* Goal Picker */}
            <AnimatePresence>
                {recommendations.length === 0 && (
                    <motion.div exit={{ opacity: 0, height: 0 }} className="bg-[#FBF5EE] border border-[#7B1928]/14 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xs">
                        <div>
                            <h2 className="text-base font-bold text-[#7B1928]">1. Choose your priorities</h2>
                            <p className="text-xs text-[#8B313C] mt-1">Pick one or more areas to focus on.</p>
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
                                                : 'bg-[#F8ECE1] border-[#7B1928]/14 text-[#7B1928] hover:border-[#7B1928]/35 hover:bg-[#E5F9FC]/60'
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
                            className="w-full sm:w-auto px-8 bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] font-bold h-11 rounded-xl cursor-pointer"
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
                            <h2 className="text-xl font-bold text-[#7B1928]">Suggested Stack</h2>
                            <p className="text-xs text-[#8B313C] mt-0.5">Add items directly to your library, then configure schedules there.</p>
                        </div>
                        <div className="flex items-center space-x-3">
                            <button
                                onClick={() => { setRecommendations([]); setAddedSupps(new Set()); setErrorMsg(null) }}
                                className="text-xs font-semibold text-[#7B1928] hover:bg-[#E5F9FC] px-3 py-2 rounded-xl bg-[#FBF5EE] border border-[#7B1928]/20 cursor-pointer transition-colors"
                            >
                                Start Over
                            </button>
                            <Link
                                href="/library"
                                className="text-xs font-semibold text-[#F8ECE1] px-4 py-2 rounded-xl bg-[#7B1928] hover:bg-[#54101B] transition-colors"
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
                                    className="bg-[#FBF5EE] border border-[#7B1928]/14 rounded-2xl p-5 flex flex-col justify-between space-y-4 shadow-xs"
                                    initial={{ opacity: 0, y: 12 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: i * 0.05 }}
                                >
                                    <div>
                                        <div className="flex items-start justify-between gap-3 mb-2">
                                            <div>
                                                <h3 className="font-bold text-[#7B1928] text-base">{rec.name}</h3>
                                                <div className="flex flex-wrap items-center gap-2 mt-1">
                                                    <span className="text-xs text-[#1B6B78] font-semibold">{rec.dosage}</span>
                                                    <span className="text-xs text-[#8B313C]">•</span>
                                                    <span className="text-xs text-[#A82117] font-semibold">{rec.timing}</span>
                                                    {rec.form && (
                                                        <>
                                                            <span className="text-xs text-[#8B313C]">•</span>
                                                            <span className="text-xs text-[#8B313C] font-medium">{rec.form}</span>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                            <Button
                                                size="sm"
                                                variant={isAdded ? 'outline' : 'default'}
                                                className={isAdded
                                                    ? 'border-[#1B6B78]/40 bg-[#E5F9FC] text-[#1B6B78] h-8 text-xs shrink-0'
                                                    : 'bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] h-8 text-xs shrink-0 cursor-pointer'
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
                                        <p className="text-xs text-[#8B313C] leading-relaxed">{rec.reason}</p>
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
