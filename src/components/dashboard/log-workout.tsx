'use client'

import { useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Dumbbell, Loader2, Plus, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { motion } from 'framer-motion'

const WORKOUT_TYPES = [
    { id: 'strength', label: 'Strength', color: 'bg-rose-500/20 border-rose-500/30 text-rose-300' },
    { id: 'cardio', label: 'Cardio', color: 'bg-blue-500/20 border-blue-500/30 text-blue-300' },
    { id: 'flexibility', label: 'Mobility', color: 'bg-violet-500/20 border-violet-500/30 text-violet-300' },
    { id: 'sports', label: 'Sports', color: 'bg-emerald-500/20 border-emerald-500/30 text-emerald-300' },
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
        <div className="w-full">
            {!isOpen ? (
                <button
                    onClick={() => setIsOpen(true)}
                    className="w-full flex items-center justify-center space-x-2 p-3 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-rose-400 hover:bg-rose-500/20 transition-colors cursor-pointer"
                >
                    <Dumbbell className="w-4 h-4" />
                    <span className="text-sm font-semibold">Log Workout</span>
                </button>
            ) : (
                <motion.div
                    className="bg-slate-900/70 border border-white/[0.08] rounded-2xl p-4"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                >
                    {saved ? (
                        <div className="flex items-center justify-center space-x-2 py-4 text-emerald-400">
                            <Check className="w-5 h-5" />
                            <span className="text-sm font-semibold">Workout logged</span>
                        </div>
                    ) : (
                        <>
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="text-sm font-bold text-white flex items-center">
                                    <Dumbbell className="w-4 h-4 text-rose-400 mr-2" /> Log Workout
                                </h3>
                                <button onClick={() => setIsOpen(false)} className="text-xs text-slate-400 hover:text-white cursor-pointer">Cancel</button>
                            </div>

                            <div className="flex flex-wrap gap-2 mb-3">
                                {WORKOUT_TYPES.map(wt => (
                                    <button
                                        key={wt.id}
                                        onClick={() => setType(wt.id)}
                                        className={`px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                                            type === wt.id ? wt.color : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                                        }`}
                                    >
                                        {wt.label}
                                    </button>
                                ))}
                            </div>

                            <div className="grid grid-cols-2 gap-2 mb-3">
                                <Input
                                    value={name}
                                    onChange={e => setName(e.target.value)}
                                    placeholder="Workout name"
                                    className="bg-slate-800 border-slate-700 text-white text-xs h-9"
                                />
                                <Input
                                    value={duration}
                                    onChange={e => setDuration(e.target.value)}
                                    placeholder="Duration (min)"
                                    type="number"
                                    className="bg-slate-800 border-slate-700 text-white text-xs h-9"
                                />
                            </div>

                            <Button
                                onClick={save}
                                disabled={!type || isSaving}
                                className="w-full bg-rose-600 hover:bg-rose-500 text-white h-9 text-xs font-semibold"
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
