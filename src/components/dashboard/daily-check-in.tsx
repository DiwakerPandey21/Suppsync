'use client'

import { useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Check, Loader2, ClipboardCheck, Battery, Brain, Moon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useRouter } from 'next/navigation'

export function DailyCheckIn({ userId, currentDate }: { userId: string, currentDate: string }) {
    const supabase = createClient()
    const router = useRouter()

    const [energy, setEnergy] = useState<number>(5)
    const [focus, setFocus] = useState<number>(5)
    const [sleep, setSleep] = useState<number>(5)
    const [notes, setNotes] = useState('')

    const [isSubmitting, setIsSubmitting] = useState(false)
    const [submitted, setSubmitted] = useState(false)

    const handleSubmit = async () => {
        setIsSubmitting(true)

        try {
            const { error } = await supabase
                .from('subjective_scores')
                .upsert({
                    user_id: userId,
                    record_date: currentDate,
                    energy_score: energy,
                    focus_score: focus,
                    sleep_score: sleep,
                    notes: notes.trim() || null
                }, {
                    onConflict: 'user_id,record_date'
                })

            if (!error) {
                setSubmitted(true)
                router.refresh()
            } else {
                console.error('Failed to log scores', error)
            }
        } finally {
            setIsSubmitting(false)
        }
    }

    if (submitted) {
        return (
            <div className="w-full bg-slate-900/70 border border-white/[0.08] rounded-3xl p-6 text-center">
                <div className="w-12 h-12 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Check className="w-6 h-6 text-emerald-400" />
                </div>
                <h3 className="text-white font-bold text-lg">Check-in Complete</h3>
                <p className="text-slate-400 text-sm mt-1">Scores saved to track trends over time.</p>
            </div>
        )
    }

    return (
        <div className="w-full bg-slate-900/70 border border-white/[0.08] rounded-3xl p-6">
            <div className="flex items-center space-x-2.5 mb-5">
                <div className="w-8 h-8 rounded-xl bg-blue-500/15 flex items-center justify-center">
                    <ClipboardCheck className="w-4 h-4 text-blue-400" />
                </div>
                <h2 className="text-lg font-bold text-white">Daily Check-in</h2>
            </div>

            <div className="space-y-5">
                <div className="space-y-2.5">
                    <div className="flex justify-between items-center text-sm font-semibold">
                        <span className="text-slate-300 flex items-center"><Battery className="w-4 h-4 mr-1.5 text-amber-400" /> Energy</span>
                        <span className="text-amber-400">{energy} / 10</span>
                    </div>
                    <input
                        type="range"
                        min="1" max="10"
                        value={energy}
                        onChange={(e) => setEnergy(parseInt(e.target.value, 10))}
                        className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                    />
                </div>

                <div className="space-y-2.5">
                    <div className="flex justify-between items-center text-sm font-semibold">
                        <span className="text-slate-300 flex items-center"><Brain className="w-4 h-4 mr-1.5 text-blue-400" /> Focus</span>
                        <span className="text-blue-400">{focus} / 10</span>
                    </div>
                    <input
                        type="range"
                        min="1" max="10"
                        value={focus}
                        onChange={(e) => setFocus(parseInt(e.target.value, 10))}
                        className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
                    />
                </div>

                <div className="space-y-2.5">
                    <div className="flex justify-between items-center text-sm font-semibold">
                        <span className="text-slate-300 flex items-center"><Moon className="w-4 h-4 mr-1.5 text-violet-400" /> Sleep Quality</span>
                        <span className="text-violet-400">{sleep} / 10</span>
                    </div>
                    <input
                        type="range"
                        min="1" max="10"
                        value={sleep}
                        onChange={(e) => setSleep(parseInt(e.target.value, 10))}
                        className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-violet-500"
                    />
                </div>

                <div className="pt-1">
                    <input
                        type="text"
                        placeholder="Add a note (e.g. Great sleep, sore legs)"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="w-full bg-slate-950/60 border border-slate-700/80 focus:outline-none focus:border-blue-500 text-sm text-white rounded-xl h-11 px-4 placeholder:text-slate-500"
                    />
                </div>

                <Button
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                    className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                >
                    {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : "Log Today's Scores"}
                </Button>
            </div>
        </div>
    )
}
