'use client'

import { useState, useRef } from 'react'
import { Mic, MicOff, Loader2, CheckCircle2 } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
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

export function VoiceLogger({ onLogUpdate }: { onLogUpdate?: () => void }) {
    const supabase = createClient()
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
            const match = supps.find(s => {
                if (!s?.name) return false
                const normalizedName = normalize(s.name)
                return normalizedName.length > 0 && (normalizedText.includes(normalizedName) || normalizedName.includes(normalizedText))
            })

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

            const today = new Date().toLocaleDateString('en-CA')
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

                setMatchedSupplement(match.name || 'Supplement')
                setStatus('success')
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
        <div className="fixed bottom-24 right-4 sm:right-6 z-40">
            <AnimatePresence>
                {status !== 'idle' && status !== 'listening' && (
                    <motion.div
                        className={`absolute bottom-16 right-0 w-56 rounded-2xl p-3 text-xs font-semibold shadow-lg ${
                            status === 'success' ? 'bg-[#E5F9FC] text-[#1B6B78] border border-[#1B6B78]/30' :
                            status === 'error' ? 'bg-[#FBF5EE] text-[#A82117] border border-[#CF2D20]/40' :
                            'bg-[#7B1928] text-[#F8ECE1] border border-[#54101B]'
                        }`}
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10 }}
                    >
                        {status === 'processing' && (
                            <div className="flex items-center space-x-2">
                                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                <span>Matching &quot;{transcript}&quot;...</span>
                            </div>
                        )}
                        {status === 'success' && (
                            <div className="flex items-center space-x-2">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>Marked {matchedSupplement} as taken</span>
                            </div>
                        )}
                        {status === 'error' && <span>Couldn&apos;t match supplement. Try again.</span>}
                    </motion.div>
                )}

                {isListening && (
                    <motion.div
                        className="absolute bottom-16 right-0 w-52 bg-[#7B1928] border border-[#54101B] rounded-2xl p-3 text-xs text-[#F8ECE1] shadow-lg"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                    >
                        <div className="flex items-center space-x-1.5 font-bold mb-1">
                            <Mic className="w-3.5 h-3.5 text-[#E5F9FC]" />
                            <span>Listening...</span>
                        </div>
                        <p className="text-[11px] text-[#E5F9FC]">{transcript || 'Say a supplement name...'}</p>
                    </motion.div>
                )}
            </AnimatePresence>

            <motion.button
                onClick={isListening ? stopListening : startListening}
                className={`w-13 h-13 rounded-full shadow-lg flex items-center justify-center transition-colors cursor-pointer ${
                    isListening
                        ? 'bg-[#CF2D20] text-white shadow-[#CF2D20]/30 animate-pulse'
                        : 'bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] shadow-[#7B1928]/25'
                }`}
                whileTap={{ scale: 0.94 }}
                title="Voice log a supplement"
                aria-label="Voice log a supplement"
            >
                {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </motion.button>
        </div>
    )
}
