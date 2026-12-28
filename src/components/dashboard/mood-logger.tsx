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
                        <Check className="w-4 h-4 text-emerald-400" />
                        <p className="text-xs font-semibold text-emerald-400">Mood logged for today</p>
                    </div>
                </GlassCard>
            </div>
        )
    }

    return (
        <div className="w-full">
            <GlassCard gradient="purple">
                <div className="flex items-center space-x-2 mb-3">
                    <SmilePlus className="w-4 h-4 text-violet-400" />
                    <p className="text-xs font-bold text-white">How are you feeling?</p>
                </div>

                <div className="grid grid-cols-5 gap-1.5 mb-4">
                    {MOODS.map(mood => (
                        <button
                            key={mood.value}
                            onClick={() => setSelectedMood(mood.value)}
                            className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl border text-center transition-colors cursor-pointer ${
                                selectedMood === mood.value
                                    ? 'bg-violet-500/20 border-violet-500/40 text-white'
                                    : 'bg-slate-900/60 border-white/[0.06] text-slate-400 hover:text-white hover:bg-slate-800'
                            }`}
                        >
                            <span className="text-xs font-bold">{mood.label}</span>
                            <span className="text-[10px] text-slate-500 mt-0.5">{mood.score}</span>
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
                            <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-2">Any symptoms?</p>
                            <div className="flex flex-wrap gap-1.5 mb-3">
                                {SYMPTOMS.map(s => (
                                    <button
                                        key={s}
                                        onClick={() => toggleSymptom(s)}
                                        className={`text-[11px] px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                                            selectedSymptoms.includes(s)
                                                ? 'bg-violet-500/25 text-violet-200 border-violet-500/40'
                                                : 'bg-slate-900/70 text-slate-400 border-white/[0.06] hover:text-white'
                                        }`}
                                    >
                                        {s}
                                    </button>
                                ))}
                            </div>

                            <input
                                value={notes}
                                onChange={e => setNotes(e.target.value)}
                                placeholder="Notes (optional)"
                                className="w-full bg-slate-950/60 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500 mb-3"
                            />

                            <button
                                onClick={save}
                                disabled={saving}
                                className="w-full bg-violet-600 hover:bg-violet-500 text-white rounded-xl py-2.5 text-xs font-semibold transition-colors cursor-pointer"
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
