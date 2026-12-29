'use client'

import { useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Check, Loader2, ClipboardCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PillSlider } from '@/components/haven/haven-controls'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { useRouter } from 'next/navigation'

export function DailyCheckIn({
    userId,
    currentDate,
    onSaved,
}: {
    userId: string
    currentDate: string
    onSaved?: () => void
}) {
    const supabase = createClient()
    const router = useRouter()
    const { showToast } = useHavenShell()

    const [energy, setEnergy] = useState<number>(7)
    const [focus, setFocus] = useState<number>(7)
    const [sleep, setSleep] = useState<number>(7)
    const [notes, setNotes] = useState('')

    const [isSubmitting, setIsSubmitting] = useState(false)
    const [submitted, setSubmitted] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)

    const handleSubmit = async () => {
        setIsSubmitting(true)
        setErrorMsg(null)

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
                showToast('Daily check-in saved')
                onSaved?.()
                router.refresh()
            } else {
                console.error('Failed to log scores', error)
                setErrorMsg('Unable to save check-in. Please try again.')
            }
        } catch {
            setErrorMsg('Unable to save check-in. Please check your connection.')
        } finally {
            setIsSubmitting(false)
        }
    }

    if (submitted) {
        return (
            <div className="hv-card text-center py-6 space-y-2">
                <div className="w-11 h-11 bg-[var(--hv-badge-bg)] border border-[var(--hv-badge-border)] rounded-full flex items-center justify-center mx-auto">
                    <Check className="w-5 h-5 text-[var(--hv-accent-ink)]" />
                </div>
                <h3 className="font-display text-[var(--hv-text)] font-semibold text-base">Check-in Complete</h3>
                <p className="text-[var(--hv-mute)] text-xs">Scores saved to track trends over time.</p>
            </div>
        )
    }

    return (
        <div className="hv-card space-y-3.5">
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                    <span className="inline-flex size-8 items-center justify-center rounded-full bg-[var(--hv-badge-bg)] border border-[var(--hv-badge-border)] text-[var(--hv-accent-ink)]">
                        <ClipboardCheck className="w-4 h-4" />
                    </span>
                    <div>
                        <h2 className="hv-title">Daily Check-in</h2>
                        <p className="hv-label">Rate today&apos;s energy, focus, and sleep</p>
                    </div>
                </div>
            </div>

            <div className="space-y-2.5">
                <PillSlider name="Energy" min={1} max={10} value={energy} onChange={setEnergy} />
                <PillSlider name="Focus" min={1} max={10} value={focus} onChange={setFocus} />
                <PillSlider name="Sleep Quality" min={1} max={10} value={sleep} onChange={setSleep} />
            </div>

            <div>
                <label htmlFor="checkin-notes" className="sr-only">Daily check-in notes</label>
                <Input
                    id="checkin-notes"
                    type="text"
                    aria-label="Daily check-in notes"
                    placeholder="Add a note (optional)"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                />
            </div>

            {errorMsg && (
                <p role="alert" className="text-xs font-medium text-[var(--hv-destructive-text)]">
                    {errorMsg}
                </p>
            )}

            <Button
                type="button"
                onClick={() => void handleSubmit()}
                disabled={isSubmitting}
                className="w-full h-10"
            >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Check-In'}
            </Button>
        </div>
    )
}
