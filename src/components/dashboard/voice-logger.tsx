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

        if (!supps || supps.length === 0) {
            setStatus('error')
            setTimeout(() => setStatus('idle'), 3000)
            return
        }

        const normalizedText = normalize(text)
        const match = supps.find(s => {
            const normalizedName = normalize(s.name)
            return normalizedText.includes(normalizedName) || normalizedName.includes(normalizedText)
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

        if (!schedules || schedules.length === 0) {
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
            setMatchedSupplement(match.name)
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
                    .update({ amount_remaining: Math.max(0, inv.amount_remaining - 1) })
                    .eq('id', inv.id)
            }

            setMatchedSupplement(match.name)
            setStatus('success')
            onLogUpdate?.()
        } else {
            setStatus('error')
        }

        setTimeout(() => setStatus('idle'), 3000)
    }

    const startListening = () => {
        const w = window as WindowWithSpeechRecognition
        const SpeechRecognition = w.webkitSpeechRecognition || w.SpeechRecognition
        if (!SpeechRecognition) {
            setStatus('error')
            setTimeout(() => setStatus('idle'), 3000)
            return
        }

        const recognition = new SpeechRecognition()
        recognition.continuous = false
        recognition.interimResults = true
        recognition.lang = 'en-US'

        recognition.onresult = (event: SpeechRecognitionEventLike) => {
            const text = Array.from(event.results)
                .map((result) => result[0].transcript)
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
    }

    const stopListening = () => {
        recognitionRef.current?.stop()
        setIsListening(false)
    }

    return (
        <div className="fixed bottom-28 right-6 z-40">
            <AnimatePresence>
                {status !== 'idle' && status !== 'listening' && (
                    <motion.div
                        className={`absolute bottom-16 right-0 w-56 rounded-2xl p-3 text-xs font-semibold ${
                            status === 'success' ? 'bg-emerald-950/95 text-emerald-300 border border-emerald-700' :
                            status === 'error' ? 'bg-rose-950/95 text-rose-300 border border-rose-700' :
                            'bg-slate-900/95 text-slate-300 border border-slate-700'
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
                        className="absolute bottom-16 right-0 w-52 bg-blue-950/95 border border-blue-700 rounded-2xl p-3 text-xs text-blue-200"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                    >
                        <div className="flex items-center space-x-1.5 font-bold mb-1">
                            <Mic className="w-3.5 h-3.5 text-blue-400" />
                            <span>Listening...</span>
                        </div>
                        <p className="text-[11px] text-blue-300">{transcript || 'Say a supplement name...'}</p>
                    </motion.div>
                )}
            </AnimatePresence>

            <motion.button
                onClick={isListening ? stopListening : startListening}
                className={`w-13 h-13 rounded-full shadow-lg flex items-center justify-center transition-colors cursor-pointer ${
                    isListening
                        ? 'bg-rose-500 shadow-rose-500/30 animate-pulse'
                        : 'bg-blue-600 hover:bg-blue-500 shadow-blue-950/50'
                }`}
                whileTap={{ scale: 0.94 }}
                title="Voice log a supplement"
                aria-label="Voice log a supplement"
            >
                {isListening ? <MicOff className="w-5 h-5 text-white" /> : <Mic className="w-5 h-5 text-white" />}
            </motion.button>
        </div>
    )
}
