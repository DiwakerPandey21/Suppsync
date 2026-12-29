'use client'

import { useState, useRef } from 'react'
import { Mic, MicOff, Loader2, CheckCircle2 } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import { cn } from '@/lib/utils'
import {
    computeCurrentStreak,
    getLocalDateString,
    syncUserStatsToProfileAndLeaderboard,
} from '@/lib/stats-helpers'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { awardXp } from './xp-bar'
import { motion, AnimatePresence } from 'framer-motion'

interface SpeechRecognitionResultItem {
    transcript: string
}

interface SpeechRecognitionEventLike {
    results: ArrayLike<ArrayLike<SpeechRecognitionResultItem>>
}

interface SpeechRecognitionInstance {
    continuous: boolean
    interimResults: boolean
    lang: string
    onresult: ((event: SpeechRecognitionEventLike) => void) | null
    onend: (() => void) | null
    onerror: (() => void) | null
    start: () => void
    stop: () => void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance

interface WindowWithSpeechRecognition extends Window {
    webkitSpeechRecognition?: SpeechRecognitionConstructor
    SpeechRecognition?: SpeechRecognitionConstructor
}

interface VoiceLoggerProps {
    onLogUpdate?: () => void
    className?: string
    inline?: boolean
}

export function VoiceLogger({ onLogUpdate, className, inline = true }: VoiceLoggerProps) {
    const supabase = createClient()
    const { showToast } = useHavenShell()
    const [isListening, setIsListening] = useState(false)
    const [transcript, setTranscript] = useState('')
    const [status, setStatus] = useState<'idle' | 'listening' | 'processing' | 'success' | 'error'>('idle')
    const [matchedSupplement, setMatchedSupplement] = useState('')
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)
    const transcriptRef = useRef('')

    const normalize = (s: string) => {
        return s.toLowerCase()
            .replace(/\bone\b/g, '1').replace(/\btwo\b/g, '2').replace(/\bthree\b/g, '3')
            .replace(/\bfour\b/g, '4').replace(/\bfive\b/g, '5').replace(/\bsix\b/g, '6')
            .replace(/\bseven\b/g, '7').replace(/\beight\b/g, '8').replace(/\bnine\b/g, '9')
            .replace(/\bten\b/g, '10')
            .replace(/[^a-z0-9]/g, '')
    }

    const resolveSupplementWithAi = async (
        spokenText: string,
        supps: Array<{ id: string; name: string | null }>
    ): Promise<{ match: { id: string; name: string | null } | null; error: string | null }> => {
        try {
            const list = supps
                .filter((s) => s?.name)
                .map((s) => `- ${s.name} (id: ${s.id})`)
                .join('\n')
            if (!list) return { match: null, error: null }

            const res = await fetch('/api/gemini', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    prompt: `Match the spoken supplement phrase "${spokenText}" to one of the user's supplements below. Reply ONLY with the matching id or "NONE".\n${list}`,
                }),
            })
            if (!res.ok) {
                const errData = await res.json().catch(() => null)
                const msg =
                    typeof errData?.error === 'string' && errData.error.trim()
                        ? errData.error
                        : `AI voice matching unavailable (HTTP ${res.status}).`
                return { match: null, error: msg }
            }
            const data = await res.json()
            const raw = typeof data?.response === 'string' ? data.response.trim() : ''
            if (!raw || raw.toUpperCase() === 'NONE') return { match: null, error: null }
            const matched =
                supps.find((s) => raw.includes(s.id) || normalize(raw) === normalize(s.name || '')) ??
                null
            return { match: matched, error: null }
        } catch (err) {
            return {
                match: null,
                error: err instanceof Error && err.message ? err.message : 'Unable to reach AI voice matcher.',
            }
        }
    }

    const processCommand = async (text: string) => {
        setStatus('processing')
        setErrorMsg(null)

        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) {
                setErrorMsg('Please sign in to log supplements by voice.')
                setStatus('error')
                setTimeout(() => setStatus('idle'), 3000)
                return
            }

            const { data: supps } = await supabase
                .from('supplements')
                .select('id, name')
                .eq('user_id', user.id)

            if (!Array.isArray(supps) || supps.length === 0) {
                setErrorMsg('No supplements in your library yet.')
                setStatus('error')
                setTimeout(() => setStatus('idle'), 3000)
                return
            }

            const normalizedText = normalize(text)
            let match = supps.find(s => {
                if (!s?.name) return false
                const normalizedName = normalize(s.name)
                return normalizedName.length > 0 && (normalizedText.includes(normalizedName) || normalizedName.includes(normalizedText))
            })

            if (!match) {
                const aiResolution = await resolveSupplementWithAi(text, supps)
                if (aiResolution.error) {
                    setErrorMsg(aiResolution.error)
                    showToast(aiResolution.error)
                    setStatus('error')
                    setTimeout(() => setStatus('idle'), 4000)
                    return
                }
                match = aiResolution.match ?? undefined
            }

            if (!match) {
                setErrorMsg("Couldn't match supplement. Try again.")
                setStatus('error')
                setTimeout(() => setStatus('idle'), 3000)
                return
            }

            const { data: schedules } = await supabase
                .from('schedules')
                .select('id')
                .eq('supplement_id', match.id)
                .eq('is_active', true)

            if (!Array.isArray(schedules) || schedules.length === 0) {
                setErrorMsg(`No active schedule for ${match.name || 'supplement'}.`)
                setStatus('error')
                setTimeout(() => setStatus('idle'), 3000)
                return
            }

            const today = getLocalDateString()
            const scheduleId = schedules[0].id

            const { data: existingLogs } = await supabase
                .from('logs')
                .select('id')
                .eq('schedule_id', scheduleId)
                .eq('log_date', today)
                .limit(1)

            if (existingLogs && existingLogs.length > 0) {
                setMatchedSupplement(match.name || 'Supplement')
                setStatus('success')
                showToast(`${match.name || 'Supplement'} already logged`)
                onLogUpdate?.()
                setTimeout(() => setStatus('idle'), 3000)
                return
            }

            const { error } = await supabase.from('logs').insert({
                schedule_id: scheduleId,
                user_id: user.id,
                log_date: today,
                status: 'taken',
            })

            if (!error) {
                const { data: inv } = await supabase
                    .from('inventory')
                    .select('id, amount_remaining')
                    .eq('supplement_id', match.id)
                    .maybeSingle()
                if (inv) {
                    await supabase.from('inventory')
                        .update({ amount_remaining: Math.max(0, Number(inv.amount_remaining || 0) - 1) })
                        .eq('id', inv.id)
                }

                await awardXp(10)

                const since = new Date()
                since.setDate(since.getDate() - 90)
                const { data: takenRows } = await supabase
                    .from('logs')
                    .select('log_date')
                    .eq('user_id', user.id)
                    .eq('status', 'taken')
                    .gte('log_date', getLocalDateString(since))
                const takenDates = Array.isArray(takenRows)
                    ? takenRows.map((r) => r?.log_date).filter((d): d is string => typeof d === 'string')
                    : []
                const streak = computeCurrentStreak(takenDates, today)
                await syncUserStatsToProfileAndLeaderboard(supabase, user.id, { streak })

                if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('suppsync:logs-updated'))
                }

                const label = match.name || 'Supplement'
                setMatchedSupplement(label)
                setStatus('success')
                showToast(`${label} logged`)
                onLogUpdate?.()
            } else {
                setErrorMsg(error.message || 'Failed to log dose.')
                setStatus('error')
            }
        } catch (err) {
            console.error('Voice logger error:', err)
            setErrorMsg(err instanceof Error && err.message ? err.message : 'Voice logging failed.')
            setStatus('error')
        }

        setTimeout(() => setStatus('idle'), 3000)
    }

    const startListening = () => {
        setErrorMsg(null)
        if (typeof window === 'undefined') {
            setErrorMsg('Voice input unavailable.')
            setStatus('error')
            setTimeout(() => setStatus('idle'), 3000)
            return
        }
        const w = window as WindowWithSpeechRecognition
        const SpeechRecognition = w.webkitSpeechRecognition || w.SpeechRecognition
        if (!SpeechRecognition) {
            setErrorMsg('Voice input is not supported in this browser.')
            setStatus('error')
            setTimeout(() => setStatus('idle'), 3000)
            return
        }

        try {
            const recognition = new SpeechRecognition()
            recognition.continuous = false
            recognition.interimResults = true
            recognition.lang = 'en-US'

            recognition.onresult = (event: SpeechRecognitionEventLike) => {
                const text = Array.from(event.results)
                    .map((result) => result[0]?.transcript || '')
                    .join('')
                setTranscript(text)
                transcriptRef.current = text
            }

            recognition.onend = async () => {
                setIsListening(false)
                const finalText = transcriptRef.current
                if (finalText) {
                    await processCommand(finalText)
                } else {
                    setErrorMsg('No speech detected. Try again.')
                    setStatus('error')
                    setTimeout(() => setStatus('idle'), 3000)
                }
            }

            recognition.onerror = () => {
                setIsListening(false)
                setErrorMsg('Microphone error. Please check permissions.')
                setStatus('error')
                setTimeout(() => setStatus('idle'), 3000)
            }

            recognitionRef.current = recognition
            transcriptRef.current = ''
            setTranscript('')
            recognition.start()
            setIsListening(true)
            setStatus('listening')
        } catch {
            setIsListening(false)
            setErrorMsg('Unable to start voice recognition.')
            setStatus('error')
            setTimeout(() => setStatus('idle'), 3000)
        }
    }

    const stopListening = () => {
        try {
            recognitionRef.current?.stop()
        } catch {
            // ignore
        }
        setIsListening(false)
    }

    return (
        <div className={cn('relative inline-flex items-center', className)} data-inline={inline ? 'true' : 'false'}>
            <motion.button
                type="button"
                onClick={isListening ? stopListening : startListening}
                className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer shrink-0',
                    isListening
                        ? 'bg-[var(--destructive)] text-[var(--destructive-foreground)] border-[var(--destructive)] animate-pulse'
                        : 'bg-[var(--hv-pill-bg)] hover:border-[var(--hv-accent-ink)] text-[var(--hv-text)] border-[var(--hv-pill-border)]'
                )}
                whileTap={{ scale: 0.96 }}
                title="Voice log a supplement"
                aria-label="Voice log a supplement"
            >
                {isListening ? (
                    <MicOff className="w-3.5 h-3.5" />
                ) : (
                    <Mic className="w-3.5 h-3.5 text-[var(--hv-accent-ink)]" />
                )}
                <span>{isListening ? 'Listening' : 'Voice Log'}</span>
            </motion.button>

            <AnimatePresence>
                {status !== 'idle' && status !== 'listening' && (
                    <motion.div
                        role={status === 'error' ? 'alert' : 'status'}
                        className={cn(
                            'absolute top-full right-0 mt-2 z-30 w-56 rounded-2xl p-3 text-xs font-semibold shadow-xl border bg-[var(--hv-glass-strong)]',
                            status === 'success'
                                ? 'text-[var(--hv-accent-warm)] border-[var(--hv-accent-ink)]/40'
                                : status === 'error'
                                ? 'text-[var(--destructive-text)] border-[var(--destructive)]/40'
                                : 'text-[var(--hv-text)] border-[var(--hv-line)]'
                        )}
                        initial={{ opacity: 0, y: -6, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6 }}
                    >
                        {status === 'processing' && (
                            <div className="flex items-center space-x-2">
                                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-[var(--hv-accent-ink)]" />
                                <span>Matching &quot;{transcript}&quot;...</span>
                            </div>
                        )}
                        {status === 'success' && (
                            <div className="flex items-center space-x-2">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[var(--hv-accent-ink)]" />
                                <span>Marked {matchedSupplement} as taken</span>
                            </div>
                        )}
                        {status === 'error' && (
                            <span>{errorMsg || "Couldn't match supplement. Try again."}</span>
                        )}
                    </motion.div>
                )}

                {isListening && (
                    <motion.div
                        className="absolute top-full right-0 mt-2 z-30 w-56 bg-[var(--hv-glass-strong)] border border-[var(--hv-line)] rounded-2xl p-3 text-xs text-[var(--hv-text)] shadow-xl"
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                    >
                        <div className="flex items-center space-x-1.5 font-semibold mb-1 text-[var(--hv-accent-ink)]">
                            <Mic className="w-3.5 h-3.5" />
                            <span>Listening...</span>
                        </div>
                        <p className="text-[11px] text-[var(--hv-mute)]">
                            {transcript || 'Say a supplement name...'}
                        </p>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}
