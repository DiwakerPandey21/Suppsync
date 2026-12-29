'use client'

import { useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Dumbbell, Loader2, Plus, Check, ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { motion } from 'framer-motion'

const WORKOUT_TYPES = [
    { id: 'strength', label: 'Strength', color: 'bg-[var(--hv-btn-bg)] border-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)]' },
    { id: 'cardio', label: 'Cardio', color: 'bg-[#8ef0d6] border-[#8ef0d6] text-[#1d3a35]' },
    { id: 'flexibility', label: 'Mobility', color: 'bg-[#e3fbb0] border-[#e3fbb0] text-[#1d3a35]' },
    { id: 'sports', label: 'Sports', color: 'bg-[#3cc4b4] border-[#3cc4b4] text-[#1d3a35]' },
]

export function LogWorkout() {
    const supabase = createClient()
    const { showToast } = useHavenShell()
    const [isOpen, setIsOpen] = useState(false)
    const [isSaving, setIsSaving] = useState(false)
    const [saved, setSaved] = useState(false)
    const [type, setType] = useState('')
    const [name, setName] = useState('')
    const [duration, setDuration] = useState('')

    const save = async () => {
        if (!type) return
        setIsSaving(true)

        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            await supabase.from('workouts').insert({
                user_id: user.id,
                type,
                name: name || type,
                duration_min: parseInt(duration, 10) || null,
            })

            setSaved(true)
            showToast('Workout logged')
            setTimeout(() => {
                setIsOpen(false)
                setSaved(false)
                setType('')
                setName('')
                setDuration('')
            }, 1500)
        } finally {
            setIsSaving(false)
        }
    }

    return (
        <div className="w-full space-y-2">
            {!isOpen ? (
                <div className="flex flex-col sm:flex-row gap-2">
                    <button
                        type="button"
                        onClick={() => setIsOpen(true)}
                        className="flex-1 flex items-center justify-center space-x-2 p-3.5 bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-2xl text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)] transition-colors cursor-pointer"
                    >
                        <Dumbbell className="w-4 h-4 text-[var(--hv-accent-ink)]" />
                        <span className="text-sm font-semibold">Quick Log Workout</span>
                    </button>
                    <Link
                        href="/workouts"
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-3.5 bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)] hover:opacity-90 rounded-2xl transition-opacity text-sm font-semibold shrink-0"
                    >
                        <span>Gym Split</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                </div>
            ) : (
                <motion.div
                    className="bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-[28px] p-4 text-[var(--hv-text)]"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                >
                    {saved ? (
                        <div className="flex items-center justify-center space-x-2 py-4 text-[var(--hv-accent-warm)]">
                            <Check className="w-5 h-5" />
                            <span className="text-sm font-semibold">Workout logged</span>
                        </div>
                    ) : (
                        <>
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="font-display text-sm font-semibold text-[var(--hv-text)] flex items-center">
                                    <Dumbbell className="w-4 h-4 text-[var(--hv-accent-ink)] mr-2" /> Log Workout
                                </h3>
                                <button type="button" onClick={() => setIsOpen(false)} className="text-xs font-medium text-[var(--hv-mute)] hover:text-[var(--hv-text)] cursor-pointer">Cancel</button>
                            </div>

                            <div className="flex flex-wrap gap-2 mb-3">
                                {WORKOUT_TYPES.map(wt => (
                                    <button
                                        type="button"
                                        key={wt.id}
                                        onClick={() => setType(wt.id)}
                                        className={`px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                                            type === wt.id ? wt.color : 'bg-[var(--hv-pill-bg)] border-[var(--hv-pill-border)] text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)]'
                                        }`}
                                    >
                                        {wt.label}
                                    </button>
                                ))}
                            </div>

                            <div className="grid grid-cols-2 gap-2 mb-3">
                                <div>
                                    <label htmlFor="workout-name" className="sr-only">Workout name</label>
                                    <Input
                                        id="workout-name"
                                        aria-label="Workout name"
                                        value={name}
                                        onChange={e => setName(e.target.value)}
                                        placeholder="Workout name"
                                        className="text-xs h-9"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="workout-duration" className="sr-only">Duration in minutes</label>
                                    <Input
                                        id="workout-duration"
                                        aria-label="Duration in minutes"
                                        value={duration}
                                        onChange={e => setDuration(e.target.value)}
                                        placeholder="Duration (min)"
                                        type="number"
                                        className="text-xs h-9"
                                    />
                                </div>
                            </div>

                            <Button
                                type="button"
                                onClick={save}
                                disabled={!type || isSaving}
                                variant="mint"
                                className="w-full h-9 text-xs font-semibold"
                            >
                                {isSaving ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Plus className="w-3 h-3 mr-1" />}
                                Save Workout
                            </Button>
                        </>
                    )}
                </motion.div>
            )}
        </div>
    )
}
