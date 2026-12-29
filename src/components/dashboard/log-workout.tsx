'use client'

import { useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Dumbbell, Loader2, Plus, Check, ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { motion } from 'framer-motion'

const WORKOUT_TYPES = [
    { id: 'strength', label: 'Strength', color: 'bg-[#9A3422] border-[#9A3422] text-white' },
    { id: 'cardio', label: 'Cardio', color: 'bg-[#445642] border-[#445642] text-white' },
    { id: 'flexibility', label: 'Mobility', color: 'bg-[#2D4B3A] border-[#2D4B3A] text-[#F6F1E5]' },
    { id: 'sports', label: 'Sports', color: 'bg-[#C79672] border-[#925C37] text-[#1A2E23]' },
]

export function LogWorkout() {
    const supabase = createClient()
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
                        onClick={() => setIsOpen(true)}
                        className="flex-1 flex items-center justify-center space-x-2 p-3 bg-[#D5DFCE]/45 border border-[#2D4B3A]/25 rounded-2xl text-[#2D4B3A] hover:bg-[#D5DFCE]/75 transition-colors cursor-pointer"
                    >
                        <Dumbbell className="w-4 h-4 text-[#445642]" />
                        <span className="text-sm font-semibold">Quick Log Workout</span>
                    </button>
                    <Link
                        href="/workouts"
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-3 bg-[#2D4B3A] border border-[#2D4B3A] rounded-2xl text-[#F6F1E5] hover:bg-[#20372A] transition-colors text-sm font-semibold shrink-0"
                    >
                        <span>Gym Split</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                </div>
            ) : (
                <motion.div
                    className="bg-[#FCF9F2] border border-[#2D4B3A]/14 shadow-[0_6px_24px_rgba(45, 75, 58,0.06)] rounded-2xl p-4"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                >
                    {saved ? (
                        <div className="flex items-center justify-center space-x-2 py-4 text-[#445642]">
                            <Check className="w-5 h-5" />
                            <span className="text-sm font-semibold">Workout logged</span>
                        </div>
                    ) : (
                        <>
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="text-sm font-bold text-[#2D4B3A] flex items-center">
                                    <Dumbbell className="w-4 h-4 text-[#7D2A1B] mr-2" /> Log Workout
                                </h3>
                                <button onClick={() => setIsOpen(false)} className="text-xs font-medium text-[#4A5D4D] hover:text-[#2D4B3A] cursor-pointer">Cancel</button>
                            </div>

                            <div className="flex flex-wrap gap-2 mb-3">
                                {WORKOUT_TYPES.map(wt => (
                                    <button
                                        key={wt.id}
                                        onClick={() => setType(wt.id)}
                                        className={`px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                                            type === wt.id ? wt.color : 'bg-[#F6F1E5] border-[#2D4B3A]/25 text-[#2D4B3A] hover:bg-[#EFE2D6]'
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
                                onClick={save}
                                disabled={!type || isSaving}
                                className="w-full bg-[#9A3422] hover:bg-[#7D2A1B] text-white h-9 text-xs font-semibold"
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
