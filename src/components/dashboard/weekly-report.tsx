'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { getLocalDateString } from '@/lib/stats-helpers'
import { Loader2, ChevronDown, ChevronUp, Brain } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

export function WeeklyReport() {
    const supabase = createClient()
    const [report, setReport] = useState('')
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [isLoading, setIsLoading] = useState(false)
    const [isOpen, setIsOpen] = useState(false)
    const [generated, setGenerated] = useState(false)

    const generate = async () => {
        if (generated) {
            setIsOpen(!isOpen)
            return
        }
        setIsLoading(true)
        setIsOpen(true)
        setErrorMsg(null)

        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) {
                setErrorMsg('Please sign in to generate your weekly summary.')
                return
            }

            const sevenDaysAgo = new Date()
            sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
            const startStr = getLocalDateString(sevenDaysAgo)

            const { data: logs } = await supabase
                .from('logs')
                .select('log_date, status, schedules(supplements(name))')
                .eq('user_id', user.id)
                .gte('log_date', startStr)

            const { data: scores } = await supabase
                .from('subjective_scores')
                .select('record_date, energy_score, focus_score, sleep_score')
                .eq('user_id', user.id)
                .gte('record_date', startStr)

            const prompt = `Summarize this user's last 7 days of supplement logs and check-in scores in plain text (no emojis).

Logs from last 7 days: ${JSON.stringify(logs?.slice(0, 30) || [])}
Subjective scores: ${JSON.stringify(scores || [])}

Include:
1. Summary (1 sentence)
2. Adherence rate & most consistent items
3. One practical suggestion for next week

Keep it under 100 words.`

            const res = await fetch('/api/gemini', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt })
            })
            if (res.ok) {
                const data = await res.json()
                setReport(data.response || 'No summary generated.')
                setGenerated(true)
            } else {
                const errData = await res.json().catch(() => null)
                setErrorMsg(
                    typeof errData?.error === 'string' && errData.error.trim()
                        ? errData.error
                        : `Unable to generate weekly summary right now (HTTP ${res.status}).`
                )
            }
        } catch (err) {
            console.error('Weekly report error:', err)
            setErrorMsg(
                err instanceof Error && err.message
                    ? err.message
                    : 'Unable to generate weekly summary right now.'
            )
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <div className="w-full space-y-2">
            <button
                type="button"
                onClick={generate}
                className="w-full flex items-center justify-between p-4 bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-2xl hover:bg-[var(--hv-pill-bg)] transition-colors cursor-pointer text-[var(--hv-text)]"
            >
                <div className="flex items-center space-x-2">
                    <Brain className="w-4 h-4 text-[var(--hv-accent-ink)]" />
                    <span className="text-sm font-semibold text-[var(--hv-text)]">Weekly Summary</span>
                </div>
                {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[var(--hv-accent-ink)]" />
                ) : isOpen ? (
                    <ChevronUp className="w-4 h-4 text-[var(--hv-mute)]" />
                ) : (
                    <ChevronDown className="w-4 h-4 text-[var(--hv-mute)]" />
                )}
            </button>

            <AnimatePresence>
                {isOpen && errorMsg && (
                    <motion.div
                        role="alert"
                        className="mt-2 bg-[var(--destructive)]/15 border border-[var(--destructive)]/35 rounded-2xl p-4 text-xs font-medium text-[var(--destructive-text)]"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                    >
                        {errorMsg}
                    </motion.div>
                )}

                {isOpen && report && !errorMsg && (
                    <motion.div
                        className="mt-2 bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-2xl p-4 space-y-2.5"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                    >
                        <p className="text-xs text-[var(--hv-text)] leading-relaxed whitespace-pre-wrap">
                            {report}
                        </p>
                        <p className="text-[11px] text-[var(--hv-mute)]">
                            Informational summary only.{' '}
                            <Link
                                href="/disclaimer"
                                className="text-[var(--hv-accent-ink)] underline underline-offset-2 hover:text-[var(--hv-accent-warm)]"
                            >
                                Health disclaimer
                            </Link>
                        </p>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}
