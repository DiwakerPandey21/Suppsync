'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Lightbulb, Loader2, ChevronDown, ChevronUp, AlertCircle } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import { GlassCard } from './glass-card'
import { motion, AnimatePresence } from 'framer-motion'

export function SmartRecs() {
    const supabase = createClient()
    const [recs, setRecs] = useState<string[]>([])
    const [isLoading, setIsLoading] = useState(false)
    const [isOpen, setIsOpen] = useState(false)
    const [generated, setGenerated] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)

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
                setErrorMsg('Please sign in to generate daily stack tips.')
                return
            }

            const { data: supps } = await supabase
                .from('supplements')
                .select('name, form')
                .eq('user_id', user.id)

            const { data: scores } = await supabase
                .from('subjective_scores')
                .select('energy_score, focus_score, sleep_score')
                .eq('user_id', user.id)
                .order('record_date', { ascending: false })
                .limit(7)

            const prompt = `You are a supplement protocol advisor. Based on this user's stack and recent scores, give 3 short practical tips for today.

Stack: ${JSON.stringify(supps?.map(s => `${s.name} (${s.form})`) || [])}
Recent scores (last 7 days): ${JSON.stringify(scores || [])}

Return ONLY a JSON array of 3 strings, each under 70 chars.`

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
                const tips = Array.isArray(parsed)
                    ? parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
                    : []
                if (tips.length === 0) {
                    setErrorMsg('No daily tips were returned. Please try again.')
                } else {
                    setRecs(tips)
                    setGenerated(true)
                }
            } else {
                const errData = await res.json().catch(() => null)
                setErrorMsg(
                    typeof errData?.error === 'string' && errData.error.trim()
                        ? errData.error
                        : `Unable to load daily stack tips (HTTP ${res.status}).`
                )
            }
        } catch (err) {
            console.error('Smart tips error:', err)
            setErrorMsg(
                err instanceof Error && err.message
                    ? err.message
                    : 'Unable to load daily stack tips right now.'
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
                    <Lightbulb className="w-4 h-4 text-[var(--hv-accent-warm)]" />
                    <span className="text-sm font-semibold text-[var(--hv-text)]">Daily Stack Tips</span>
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
                        className="mt-2 p-3.5 rounded-2xl bg-[var(--destructive)]/15 border border-[var(--destructive)]/35 text-xs font-medium text-[var(--destructive-text)] flex items-start gap-2"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                    >
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{errorMsg}</span>
                    </motion.div>
                )}

                {isOpen && recs.length > 0 && (
                    <motion.div
                        className="mt-2 space-y-2"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                    >
                        {recs.map((rec, i) => (
                            <GlassCard key={i} gradient="amber" padding={false} className="p-4">
                                <div className="flex items-start space-x-2">
                                    <span className="text-[var(--hv-accent-warm)] font-bold text-xs tabular-nums">
                                        {i + 1}.
                                    </span>
                                    <p className="text-xs text-[var(--hv-text)] leading-relaxed">{rec}</p>
                                </div>
                            </GlassCard>
                        ))}
                        <p className="text-[11px] text-[var(--hv-mute)] px-1">
                            Informational only, not medical advice.{' '}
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
