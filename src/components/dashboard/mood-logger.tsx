'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import { getLocalDateString } from '@/lib/stats-helpers'
import { motion, AnimatePresence } from 'framer-motion'
import { SmilePlus, Check, Loader2 } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useHavenShell } from '@/components/haven/haven-shell-context'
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
    const { showToast } = useHavenShell()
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
            const todayStr = getLocalDateString()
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
                log_date: getLocalDateString(),
                mood: selectedMood,
                symptoms: selectedSymptoms,
                notes: notes || null,
            })

            setSaved(true)
            setAlreadyLogged(true)
            showToast('Mood logged')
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
                        <Check className="w-4 h-4 text-[var(--hv-accent-ink)]" />
                        <p className="text-xs font-semibold text-[var(--hv-text)]">Mood logged for today</p>
                    </div>
                </GlassCard>
            </div>
        )
    }

    return (
        <div className="w-full">
            <GlassCard gradient="purple">
                <div className="flex items-center space-x-2 mb-3">
                    <SmilePlus className="w-4 h-4 text-[var(--hv-accent-ink)]" />
                    <p className="text-xs font-semibold text-[var(--hv-text)]">How are you feeling?</p>
                </div>

                <div className="grid grid-cols-5 gap-1.5 mb-4">
                    {MOODS.map(mood => (
                        <button
                            type="button"
                            key={mood.value}
                            onClick={() => setSelectedMood(mood.value)}
                            className={`flex flex-col items-center justify-center py-2 px-1 rounded-2xl border text-center transition-colors cursor-pointer ${
                                selectedMood === mood.value
                                    ? 'bg-[var(--hv-btn-bg)] border-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)]'
                                    : 'bg-[var(--hv-pill-bg)] border-[var(--hv-line)] text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)]'
                            }`}
                        >
                            <span className="text-xs font-semibold">{mood.label}</span>
                            <span className={`text-[10px] mt-0.5 tabular-nums ${selectedMood === mood.value ? 'opacity-80' : 'text-[var(--hv-mute)]'}`}>{mood.score}</span>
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
                            <p className="text-[11px] text-[var(--hv-mute)] font-semibold mb-2">Any symptoms?</p>
                            <div className="flex flex-wrap gap-1.5 mb-3">
                                {SYMPTOMS.map(s => (
                                    <button
                                        type="button"
                                        key={s}
                                        onClick={() => toggleSymptom(s)}
                                        className={`text-[11px] px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                                            selectedSymptoms.includes(s)
                                                ? 'bg-[#8ef0d6] text-[#1d3a35] border-[#8ef0d6] font-semibold'
                                                : 'bg-[var(--hv-pill-bg)] text-[var(--hv-text)] border-[var(--hv-pill-border)] hover:bg-[var(--hv-card-hover)]'
                                        }`}
                                    >
                                        {s}
                                    </button>
                                ))}
                            </div>

                            <label htmlFor="mood-notes" className="sr-only">Mood notes (optional)</label>
                            <Input
                                id="mood-notes"
                                type="text"
                                aria-label="Mood notes (optional)"
                                value={notes}
                                onChange={e => setNotes(e.target.value)}
                                placeholder="Notes (optional)"
                                className="text-xs h-9 mb-3"
                            />

                            <Button
                                type="button"
                                onClick={save}
                                disabled={saving}
                                className="w-full h-9 text-xs"
                            >
                                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin mx-auto" /> : 'Log Mood'}
                            </Button>
                        </motion.div>
                    )}
                </AnimatePresence>
            </GlassCard>
        </div>
    )
}
