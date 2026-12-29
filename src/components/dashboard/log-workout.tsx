'use client'

import { useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Dumbbell, Loader2, Plus, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { motion } from 'framer-motion'

const WORKOUT_TYPES = [
    { id: 'strength', label: 'Strength', color: 'bg-[#CF2D20] border-[#CF2D20] text-white' },
    { id: 'cardio', label: 'Cardio', color: 'bg-[#1B6B78] border-[#1B6B78] text-white' },
    { id: 'flexibility', label: 'Mobility', color: 'bg-[#7B1928] border-[#7B1928] text-[#F8ECE1]' },
    { id: 'sports', label: 'Sports', color: 'bg-[#E6623D] border-[#C84B28] text-[#3D0B13]' },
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
                    className="w-full flex items-center justify-center space-x-2 p-3 bg-[#E7BCAD]/35 border border-[#7B1928]/25 rounded-2xl text-[#7B1928] hover:bg-[#E7BCAD]/60 transition-colors cursor-pointer"
                >
                    <Dumbbell className="w-4 h-4 text-[#A82117]" />
                    <span className="text-sm font-semibold">Log Workout</span>
                </button>
            ) : (
                <motion.div
                    className="bg-[#FBF5EE] border border-[#7B1928]/14 shadow-[0_6px_24px_rgba(123,25,40,0.06)] rounded-2xl p-4"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                >
                    {saved ? (
                        <div className="flex items-center justify-center space-x-2 py-4 text-[#1B6B78]">
                            <Check className="w-5 h-5" />
                            <span className="text-sm font-semibold">Workout logged</span>
                        </div>
                    ) : (
                        <>
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="text-sm font-bold text-[#7B1928] flex items-center">
                                    <Dumbbell className="w-4 h-4 text-[#A82117] mr-2" /> Log Workout
                                </h3>
                                <button onClick={() => setIsOpen(false)} className="text-xs font-medium text-[#8B313C] hover:text-[#7B1928] cursor-pointer">Cancel</button>
                            </div>

                            <div className="flex flex-wrap gap-2 mb-3">
                                {WORKOUT_TYPES.map(wt => (
                                    <button
                                        key={wt.id}
                                        onClick={() => setType(wt.id)}
                                        className={`px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                                            type === wt.id ? wt.color : 'bg-[#F8ECE1] border-[#7B1928]/25 text-[#7B1928] hover:bg-[#F3DDD4]'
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
                                className="w-full bg-[#CF2D20] hover:bg-[#A82117] text-white h-9 text-xs font-semibold"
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
