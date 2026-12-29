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
            <div className="w-full bg-[#FCF9F2] border border-[#2D4B3A]/14 shadow-[0_6px_24px_rgba(45, 75, 58,0.06)] rounded-3xl p-6 text-center">
                <div className="w-12 h-12 bg-[#E4EBE0] border border-[#445642]/25 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Check className="w-6 h-6 text-[#445642]" />
                </div>
                <h3 className="text-[#2D4B3A] font-bold text-lg">Check-in Complete</h3>
                <p className="text-[#4A5D4D] text-sm mt-1">Scores saved to track trends over time.</p>
            </div>
        )
    }

    return (
        <div className="w-full bg-[#FCF9F2] border border-[#2D4B3A]/14 shadow-[0_6px_24px_rgba(45, 75, 58,0.06)] rounded-3xl p-6">
            <div className="flex items-center space-x-2.5 mb-5">
                <div className="w-8 h-8 rounded-xl bg-[#E4EBE0] border border-[#445642]/25 flex items-center justify-center">
                    <ClipboardCheck className="w-4 h-4 text-[#445642]" />
                </div>
                <h2 className="text-lg font-bold text-[#2D4B3A]">Daily Check-in</h2>
            </div>

            <div className="space-y-5">
                <div className="space-y-2.5">
                    <div className="flex justify-between items-center text-sm font-semibold">
                        <label htmlFor="checkin-energy" className="text-[#2D4B3A] flex items-center"><Battery className="w-4 h-4 mr-1.5 text-[#925C37]" /> Energy</label>
                        <span className="text-[#7D2A1B]">{energy} / 10</span>
                    </div>
                    <input
                        id="checkin-energy"
                        type="range"
                        min="1" max="10"
                        value={energy}
                        onChange={(e) => setEnergy(parseInt(e.target.value, 10))}
                        className="w-full h-2 bg-[#D5DFCE]/60 rounded-lg appearance-none cursor-pointer accent-[#9A3422]"
                    />
                </div>

                <div className="space-y-2.5">
                    <div className="flex justify-between items-center text-sm font-semibold">
                        <label htmlFor="checkin-focus" className="text-[#2D4B3A] flex items-center"><Brain className="w-4 h-4 mr-1.5 text-[#445642]" /> Focus</label>
                        <span className="text-[#445642]">{focus} / 10</span>
                    </div>
                    <input
                        id="checkin-focus"
                        type="range"
                        min="1" max="10"
                        value={focus}
                        onChange={(e) => setFocus(parseInt(e.target.value, 10))}
                        className="w-full h-2 bg-[#D5DFCE]/60 rounded-lg appearance-none cursor-pointer accent-[#445642]"
                    />
                </div>

                <div className="space-y-2.5">
                    <div className="flex justify-between items-center text-sm font-semibold">
                        <label htmlFor="checkin-sleep" className="text-[#2D4B3A] flex items-center"><Moon className="w-4 h-4 mr-1.5 text-[#2D4B3A]" /> Sleep Quality</label>
                        <span className="text-[#2D4B3A]">{sleep} / 10</span>
                    </div>
                    <input
                        id="checkin-sleep"
                        type="range"
                        min="1" max="10"
                        value={sleep}
                        onChange={(e) => setSleep(parseInt(e.target.value, 10))}
                        className="w-full h-2 bg-[#D5DFCE]/60 rounded-lg appearance-none cursor-pointer accent-[#2D4B3A]"
                    />
                </div>

                <div className="pt-1">
                    <label htmlFor="checkin-notes" className="sr-only">Daily check-in notes</label>
                    <input
                        id="checkin-notes"
                        type="text"
                        aria-label="Daily check-in notes"
                        placeholder="Add a note (e.g. Great sleep, sore legs)"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] focus:outline-none focus:border-[#9A3422] text-sm text-[#2D4B3A] rounded-xl h-11 px-4 placeholder:text-[#4A5D4D]"
                    />
                </div>

                <Button
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                    className="w-full h-11 rounded-xl bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] font-semibold"
                >
                    {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : "Log Today's Scores"}
                </Button>
            </div>
        </div>
    )
}
