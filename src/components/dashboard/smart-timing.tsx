'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { Clock, Loader2, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'

type TimingSuggestion = {
    supplement: string
    current_time: string
    suggested_time: string
    reason: string
}

interface ScheduleTimingRow {
    time_of_day: string | null
    dosage_amount: number
    dosage_unit: string
    supplements: { name: string } | { name: string }[] | null
}

export function SmartTimingOptimizer() {
    const supabase = createClient()
    const [suggestions, setSuggestions] = useState<TimingSuggestion[]>([])
    const [isLoading, setIsLoading] = useState(false)
    const [hasOptimized, setHasOptimized] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)

    const optimizeTiming = async () => {
        setIsLoading(true)
        setErrorMsg(null)
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) {
                setErrorMsg('Please sign in to review schedule timing.')
                return
            }

            const { data: schedules } = await supabase
                .from('schedules')
                .select('time_of_day, dosage_amount, dosage_unit, supplements(name)')
                .eq('user_id', user.id)

            if (!schedules || schedules.length === 0) {
                setSuggestions([])
                setHasOptimized(true)
                return
            }

            const scheduleInfo = (schedules as ScheduleTimingRow[]).map((s) => {
                const supp = Array.isArray(s.supplements) ? s.supplements[0] : s.supplements
                return `${supp?.name || 'Unknown'}: ${s.dosage_amount}${s.dosage_unit} at ${s.time_of_day || 'unspecified time'}`
            }).join('\n')

            const prompt = `Analyze this user's supplement schedule and suggest optimal timing for absorption and sleep hygiene.

Current Schedule:
${scheduleInfo}

Respond with ONLY a JSON array. Each object must have:
- "supplement": supplement name
- "current_time": their current timing
- "suggested_time": recommended time (e.g. "Evening, 1 hour before bed")
- "reason": one concise sentence why

Include ALL supplements. No markdown, no backticks, just the JSON array.`

            const res = await fetch('/api/gemini', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt })
            })

            if (res.ok) {
                const data = await res.json()
                let parsed = data.response
                if (typeof parsed === 'string') {
                    parsed = parsed.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
                    parsed = JSON.parse(parsed)
                }
                if (Array.isArray(parsed)) {
                    setSuggestions(parsed)
                } else {
                    setErrorMsg('Received an unexpected format while analyzing timing.')
                }
                setHasOptimized(true)
            } else {
                const errData = await res.json().catch(() => null)
                setErrorMsg(
                    typeof errData?.error === 'string' && errData.error.trim()
                        ? errData.error
                        : `Unable to review timing right now (HTTP ${res.status}).`
                )
            }
        } catch (err) {
            console.error('Timing optimizer error:', err)
            setErrorMsg(
                err instanceof Error && err.message
                    ? err.message
                    : 'Unable to review timing right now. Please try again.'
            )
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <div className="w-full">
            <div className="bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-[28px] p-5 text-[var(--hv-text)]">
                <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-2">
                        <Clock className="w-4 h-4 text-[var(--hv-accent-ink)]" />
                        <h3 className="font-semibold text-[var(--hv-text)] text-sm">Timing Review</h3>
                    </div>
                    <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs"
                        onClick={optimizeTiming}
                        disabled={isLoading}
                    >
                        {isLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : hasOptimized ? 'Refresh' : 'Analyze'}
                    </Button>
                </div>

                {errorMsg && (
                    <div
                        role="alert"
                        className="mt-2 mb-2 p-3 rounded-2xl bg-[var(--destructive)]/15 border border-[var(--destructive)]/35 text-xs font-medium text-[var(--destructive-text)] flex items-start gap-2"
                    >
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{errorMsg}</span>
                    </div>
                )}

                {!hasOptimized && !isLoading && !errorMsg && (
                    <p className="text-xs text-[var(--hv-mute)]">
                        Review optimal absorption timing for your active schedule.
                    </p>
                )}

                {hasOptimized && suggestions.length === 0 && !errorMsg && (
                    <p className="text-xs text-[var(--hv-mute)]">
                        No schedules found. Add supplements and schedules first.
                    </p>
                )}

                {suggestions.length > 0 && (
                    <div className="space-y-2 mt-3">
                        {suggestions.map((s, i) => (
                            <div
                                key={i}
                                className="flex items-start space-x-3 p-3 rounded-2xl bg-[var(--hv-card)] border border-[var(--hv-line)]"
                            >
                                <div className="flex-shrink-0 w-7 h-7 rounded-full bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] flex items-center justify-center mt-0.5">
                                    <Clock className="w-3.5 h-3.5 text-[var(--hv-accent-ink)]" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-xs font-semibold text-[var(--hv-text)]">
                                        {s.supplement}
                                    </p>
                                    <p className="text-[11px] text-[var(--hv-accent-warm)] font-semibold mt-0.5">
                                        {s.suggested_time}
                                    </p>
                                    <p className="text-[11px] text-[var(--hv-mute)] mt-0.5 leading-relaxed">
                                        {s.reason}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                <p className="text-[11px] text-[var(--hv-mute)] mt-3">
                    Tracking guidance only.{' '}
                    <Link
                        href="/disclaimer"
                        className="text-[var(--hv-accent-ink)] underline underline-offset-2 hover:text-[var(--hv-accent-warm)]"
                    >
                        Health disclaimer
                    </Link>
                </p>
            </div>
        </div>
    )
}
