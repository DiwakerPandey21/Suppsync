'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { Clock, Loader2 } from 'lucide-react'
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

    const optimizeTiming = async () => {
        setIsLoading(true)
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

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
                }
            }
            setHasOptimized(true)
        } catch (err) {
            console.error('Timing optimizer error:', err)
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <div className="w-full">
            <div className="bg-white/[0.075] border border-white/14 rounded-[28px] p-5 text-white">
                <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-2">
                        <Clock className="w-4 h-4 text-[#7ee8d0]" />
                        <h3 className="font-semibold text-white text-sm">Timing Review</h3>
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

                {!hasOptimized && !isLoading && (
                    <p className="text-xs text-white/75">Review optimal absorption timing for your active schedule.</p>
                )}

                {hasOptimized && suggestions.length === 0 && (
                    <p className="text-xs text-white/75">No schedules found. Add supplements and schedules first.</p>
                )}

                {suggestions.length > 0 && (
                    <div className="space-y-2 mt-3">
                        {suggestions.map((s, i) => (
                            <div
                                key={i}
                                className="flex items-start space-x-3 p-3 rounded-2xl bg-white/[0.06] border border-white/12"
                            >
                                <div className="flex-shrink-0 w-7 h-7 rounded-full bg-[#3cc4b4]/20 border border-[#7ee8d0]/30 flex items-center justify-center mt-0.5">
                                    <Clock className="w-3.5 h-3.5 text-[#7ee8d0]" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-xs font-semibold text-white">{s.supplement}</p>
                                    <p className="text-[11px] text-[#e3fbb0] font-semibold mt-0.5">{s.suggested_time}</p>
                                    <p className="text-[11px] text-white/75 mt-0.5 leading-relaxed">{s.reason}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                <p className="text-[11px] text-white/70 mt-3">
                    Tracking guidance only.{' '}
                    <Link href="/disclaimer" className="text-[#7ee8d0] underline underline-offset-2 hover:text-[#e3fbb0]">
                        Health disclaimer
                    </Link>
                </p>
            </div>
        </div>
    )
}
