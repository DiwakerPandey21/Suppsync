'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import { motion, AnimatePresence } from 'framer-motion'
import { SmilePlus, Check, Loader2 } from 'lucide-react'
import { GlassCard } from './glass-card'

const MOODS = [
    { label: 'Great', value: 'great', score: '5/5' },
    { label: 'Good', value: 'good', score: '4/5' },
    { label: 'Okay', value: 'okay', score: '3/5' },
    { label: 'Low', value: 'low', score: '2/5' },
    { label: 'Rough', value: 'rough', score: '1/5' },
]

const SYMPTOMS = [
    'Fatigue',
    'Headache',
    'Nausea',
    'Jitters',
    'Irritability',
    'Brain Fog',
    'Soreness',
    'Anxiety',
]

export function MoodLogger() {
    const supabase = createClient()
    const [selectedMood, setSelectedMood] = useState<string | null>(null)
    const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([])
    const [notes, setNotes] = useState('')
    const [saving, setSaving] = useState(false)
    const [saved, setSaved] = useState(false)
    const [alreadyLogged, setAlreadyLogged] = useState(false)

    useEffect(() => {
        const client = createClient()
        let active = true

        async function checkExisting() {
            const { data: { user } } = await client.auth.getUser()
            if (!user || !active) return
            const todayStr = new Date().toLocaleDateString('en-CA')
            const { data } = await client
                .from('mood_logs')
                .select('id')
                .eq('user_id', user.id)
                .eq('log_date', todayStr)
                .maybeSingle()
            if (data && active) setAlreadyLogged(true)
        }

        checkExisting()
        return () => { active = false }
    }, [])

    const toggleSymptom = (s: string) => {
        setSelectedSymptoms(prev =>
            prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]
        )
    }

    const save = async () => {
        if (!selectedMood) return
        setSaving(true)
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            await supabase.from('mood_logs').insert({
                user_id: user.id,
                log_date: new Date().toLocaleDateString('en-CA'),
                mood: selectedMood,
                symptoms: selectedSymptoms,
                notes: notes || null,
            })

            setSaved(true)
            setAlreadyLogged(true)
        } finally {
            setSaving(false)
        }
    }

    if (alreadyLogged && !saved) return null
    if (saved) {
        return (
            <div className="w-full">
                <GlassCard gradient="emerald">
                    <div className="flex items-center space-x-2">
                        <Check className="w-4 h-4 text-[#445642]" />
                        <p className="text-xs font-semibold text-[#445642]">Mood logged for today</p>
                    </div>
                </GlassCard>
            </div>
        )
    }

    return (
        <div className="w-full">
            <GlassCard gradient="purple">
                <div className="flex items-center space-x-2 mb-3">
                    <SmilePlus className="w-4 h-4 text-[#2D4B3A]" />
                    <p className="text-xs font-bold text-[#2D4B3A]">How are you feeling?</p>
                </div>

                <div className="grid grid-cols-5 gap-1.5 mb-4">
                    {MOODS.map(mood => (
                        <button
                            key={mood.value}
                            onClick={() => setSelectedMood(mood.value)}
                            className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl border text-center transition-colors cursor-pointer ${
                                selectedMood === mood.value
                                    ? 'bg-[#2D4B3A] border-[#2D4B3A] text-[#F6F1E5]'
                                    : 'bg-[#F6F1E5] border-[#2D4B3A]/16 text-[#2D4B3A] hover:bg-[#EFE2D6]'
                            }`}
                        >
                            <span className="text-xs font-bold">{mood.label}</span>
                            <span className={`text-[10px] mt-0.5 ${selectedMood === mood.value ? 'text-[#D5DFCE]' : 'text-[#4A5D4D]'}`}>{mood.score}</span>
                        </button>
                    ))}
                </div>

                <AnimatePresence>
                    {selectedMood && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                        >
                            <p className="text-[11px] text-[#4A5D4D] font-semibold uppercase tracking-wider mb-2">Any symptoms?</p>
                            <div className="flex flex-wrap gap-1.5 mb-3">
                                {SYMPTOMS.map(s => (
                                    <button
                                        key={s}
                                        onClick={() => toggleSymptom(s)}
                                        className={`text-[11px] px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                                            selectedSymptoms.includes(s)
                                                ? 'bg-[#2D4B3A] text-[#F6F1E5] border-[#2D4B3A]'
                                                : 'bg-[#F6F1E5] text-[#2D4B3A] border-[#2D4B3A]/20 hover:bg-[#EFE2D6]'
                                        }`}
                                    >
                                        {s}
                                    </button>
                                ))}
                            </div>

                            <label htmlFor="mood-notes" className="sr-only">Mood notes (optional)</label>
                            <input
                                id="mood-notes"
                                type="text"
                                aria-label="Mood notes (optional)"
                                value={notes}
                                onChange={e => setNotes(e.target.value)}
                                placeholder="Notes (optional)"
                                className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl px-3 py-2 text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:border-[#9A3422] mb-3"
                            />

                            <button
                                onClick={save}
                                disabled={saving}
                                className="w-full bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] rounded-xl py-2.5 text-xs font-semibold transition-colors cursor-pointer"
                            >
                                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin mx-auto" /> : 'Log Mood'}
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>
            </GlassCard>
        </div>
    )
}
