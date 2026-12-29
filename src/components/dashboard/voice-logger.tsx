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
    ) => {
        try {
            const list = supps
                .filter((s) => s?.name)
                .map((s) => `- ${s.name} (id: ${s.id})`)
                .join('\n')
            if (!list) return null

            const res = await fetch('/api/gemini', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    prompt: `Match the spoken supplement phrase "${spokenText}" to one of the user's supplements below. Reply ONLY with the matching id or "NONE".\n${list}`,
                }),
            })
            if (!res.ok) return null
            const data = await res.json()
            const raw = typeof data?.response === 'string' ? data.response.trim() : ''
            if (!raw || raw.toUpperCase() === 'NONE') return null
            return supps.find((s) => raw.includes(s.id) || normalize(raw) === normalize(s.name || '')) ?? null
        } catch {
            return null
        }
    }

    const processCommand = async (text: string) => {
        setStatus('processing')

        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) {
                setStatus('error')
                setTimeout(() => setStatus('idle'), 3000)
                return
            }

            const { data: supps } = await supabase
                .from('supplements')
                .select('id, name')
                .eq('user_id', user.id)

            if (!Array.isArray(supps) || supps.length === 0) {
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
                match = (await resolveSupplementWithAi(text, supps)) ?? undefined
            }

            if (!match) {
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
                setStatus('error')
            }
        } catch (err) {
            console.error('Voice logger error:', err)
            setStatus('error')
        }

        setTimeout(() => setStatus('idle'), 3000)
    }

    const startListening = () => {
        if (typeof window === 'undefined') {
            setStatus('error')
            setTimeout(() => setStatus('idle'), 3000)
            return
        }
        const w = window as WindowWithSpeechRecognition
        const SpeechRecognition = w.webkitSpeechRecognition || w.SpeechRecognition
        if (!SpeechRecognition) {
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
                    setStatus('error')
                    setTimeout(() => setStatus('idle'), 3000)
                }
            }

            recognition.onerror = () => {
                setIsListening(false)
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
                        ? 'bg-[#e56b5e] text-[#1b1d19] border-[#ffd0ca] animate-pulse'
                        : 'bg-white/10 hover:bg-white/18 text-white border-white/22'
                )}
                whileTap={{ scale: 0.96 }}
                title="Voice log a supplement"
                aria-label="Voice log a supplement"
            >
                {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-[#7ee8d0]" />}
                <span>{isListening ? 'Listening' : 'Voice Log'}</span>
            </motion.button>

            <AnimatePresence>
                {status !== 'idle' && status !== 'listening' && (
                    <motion.div
                        className={`absolute top-full right-0 mt-2 z-30 w-56 rounded-2xl p-3 text-xs font-semibold shadow-xl border ${
                            status === 'success' ? 'bg-[#2c2f29] text-[#e3fbb0] border-[#7ee8d0]/40' :
                            status === 'error' ? 'bg-[#2c2f29] text-[#ffd0ca] border-[#ffd0ca]/35' :
                            'bg-[#2c2f29] text-white border-white/22'
                        }`}
                        initial={{ opacity: 0, y: -6, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6 }}
                    >
                        {status === 'processing' && (
                            <div className="flex items-center space-x-2">
                                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-[#7ee8d0]" />
                                <span>Matching &quot;{transcript}&quot;...</span>
                            </div>
                        )}
                        {status === 'success' && (
                            <div className="flex items-center space-x-2">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#7ee8d0]" />
                                <span>Marked {matchedSupplement} as taken</span>
                            </div>
                        )}
                        {status === 'error' && <span>Couldn&apos;t match supplement. Try again.</span>}
                    </motion.div>
                )}

                {isListening && (
                    <motion.div
                        className="absolute top-full right-0 mt-2 z-30 w-56 bg-[#2c2f29] border border-white/22 rounded-2xl p-3 text-xs text-white shadow-xl"
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                    >
                        <div className="flex items-center space-x-1.5 font-semibold mb-1 text-[#7ee8d0]">
                            <Mic className="w-3.5 h-3.5" />
                            <span>Listening...</span>
                        </div>
                        <p className="text-[11px] text-white/80">{transcript || 'Say a supplement name...'}</p>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}
