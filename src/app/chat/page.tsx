'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import {
    Bot,
    Send,
    Mic,
    Check,
    Copy,
    Trash2,
    Sliders,
    Zap,
    Flame,
    Activity,
    Dna,
    Pill,
    FlaskConical,
    RefreshCw,
    X,
    Clock,
    Brain,
    Volume2,
    VolumeX,
    ArrowLeft,
} from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import Link from 'next/link'
import { cn } from '@/lib/utils'

type Message = {
    id: string
    role: 'user' | 'assistant'
    content: string
    timestamp: string
}

type BiomarkerSummary = {
    name?: string
    value?: number | string
    unit?: string
}

type GenotypeSummary = {
    marker_name?: string
    status?: string
}

type ScoreSummary = {
    energy_score?: number | null
    focus_score?: number | null
    sleep_score?: number | null
}

type UserContextState = {
    stack: string[]
    scores: ScoreSummary[]
    biomarkers: BiomarkerSummary[]
    goals: Array<{ title?: string }>
    genotypes: GenotypeSummary[]
    profileName: string
}

interface SpeechRecognitionAlternativeLike {
    transcript: string
}

interface SpeechRecognitionResultLike {
    [index: number]: SpeechRecognitionAlternativeLike
}

interface SpeechRecognitionEventLike {
    resultIndex: number
    results: ArrayLike<SpeechRecognitionResultLike>
}

interface SpeechRecognitionErrorEventLike {
    error: string
}

interface SpeechRecognitionLike {
    continuous: boolean
    interimResults: boolean
    lang: string
    onstart: (() => void) | null
    onresult: ((event: SpeechRecognitionEventLike) => void) | null
    onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null
    onend: (() => void) | null
    start(): void
    stop(): void
}

type WindowWithSpeech = Window & {
    SpeechRecognition?: new () => SpeechRecognitionLike
    webkitSpeechRecognition?: new () => SpeechRecognitionLike
}

const SUGGESTED_PROMPT_CHIPS = [
    {
        label: 'Analyze My Stack',
        icon: Pill,
        prompt: 'Review my current supplement stack for timing, potential overlaps, and gaps.',
    },
    {
        label: 'Sleep Timing',
        icon: Clock,
        prompt: 'What supplement timing and dosage guidelines support better sleep quality?',
    },
    {
        label: 'Review Lab Results',
        icon: FlaskConical,
        prompt: 'Summarize my logged lab biomarkers and note any values outside typical ranges.',
    },
    {
        label: 'Check Interactions',
        icon: Zap,
        prompt: 'Are there any common interactions between Creatine, Caffeine, and Ashwagandha?',
    },
    {
        label: 'Genotype Guidance',
        icon: Dna,
        prompt: 'How do common variants like MTHFR affect B-vitamin supplement choices?',
    },
    {
        label: 'Workout Recovery',
        icon: Flame,
        prompt: 'Which supplements have strong evidence for training recovery and muscle performance?',
    },
]

const THINKING_STEPS = [
    'Reviewing your logged stack and check-ins...',
    'Checking timing and interaction notes...',
    'Preparing your response...',
]

function makeMessageId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID()
    }
    return `msg-${Date.now()}-${Math.floor(performance.now())}`
}

export default function ChatPage() {
    const [supabase] = useState(() => createClient())

    const [messages, setMessages] = useState<Message[]>([])
    const [input, setInput] = useState('')
    const [isLoading, setIsLoading] = useState(false)
    const [isContextLoading, setIsContextLoading] = useState(true)
    const [thinkingStep, setThinkingStep] = useState(0)
    const [toastMessage, setToastMessage] = useState<string | null>(null)

    const [userContext, setUserContext] = useState<UserContextState>({
        stack: [],
        scores: [],
        biomarkers: [],
        goals: [],
        genotypes: [],
        profileName: 'Member',
    })

    const [showLeftSidebar, setShowLeftSidebar] = useState(true)

    const [isVoiceOpen, setIsVoiceOpen] = useState(false)
    const [voiceState, setVoiceState] = useState<'listening' | 'transcribing' | 'speaking' | 'idle'>('idle')
    const [liveTranscript, setLiveTranscript] = useState('')
    const [isSpeaking, setIsSpeaking] = useState(false)
    const [currentlySpeakingId, setCurrentlySpeakingId] = useState<string | null>(null)
    const recognitionRef = useRef<SpeechRecognitionLike | null>(null)

    const scrollRef = useRef<HTMLDivElement>(null)

    const loadUserContext = useCallback(async () => {
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const [supps, scores, bio, goals, genos, profileRes] = await Promise.all([
                supabase.from('supplements').select('name, form, category').eq('user_id', user.id),
                supabase
                    .from('subjective_scores')
                    .select('energy_score, focus_score, sleep_score')
                    .eq('user_id', user.id)
                    .order('record_date', { ascending: false })
                    .limit(7),
                supabase
                    .from('biomarkers')
                    .select('name, value, unit')
                    .eq('user_id', user.id)
                    .order('record_date', { ascending: false })
                    .limit(5),
                supabase.from('goals').select('title').eq('user_id', user.id),
                supabase.from('genotypes').select('marker_name, status').eq('user_id', user.id),
                supabase.from('profiles').select('display_name, username').eq('id', user.id).maybeSingle(),
            ])

            const profile = profileRes?.data
            const safeSupps = Array.isArray(supps?.data)
                ? supps.data
                      .map((s) => (s && typeof s.name === 'string' ? s.name.trim() : ''))
                      .filter(Boolean)
                : []
            const safeScores = Array.isArray(scores?.data)
                ? (scores.data.filter(Boolean) as ScoreSummary[])
                : []
            const safeBiomarkers = Array.isArray(bio?.data)
                ? (bio.data.filter(Boolean) as BiomarkerSummary[])
                : []
            const safeGoals = Array.isArray(goals?.data)
                ? (goals.data.filter(Boolean) as Array<{ title?: string }>)
                : []
            const safeGenotypes = Array.isArray(genos?.data)
                ? (genos.data.filter(Boolean) as GenotypeSummary[])
                : []

            setUserContext({
                stack: safeSupps,
                scores: safeScores,
                biomarkers: safeBiomarkers,
                goals: safeGoals,
                genotypes: safeGenotypes,
                profileName: profile?.display_name || profile?.username || 'Member',
            })
        } catch (err) {
            console.error('Failed to load chat context:', err)
        } finally {
            setIsContextLoading(false)
        }
    }, [supabase])

    useEffect(() => {
        loadUserContext()
        return () => {
            if (recognitionRef.current) {
                try {
                    recognitionRef.current.stop()
                } catch {
                    // ignore cleanup error
                }
            }
            if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                try {
                    window.speechSynthesis.cancel()
                } catch {
                    // ignore synthesis cleanup error
                }
            }
        }
    }, [loadUserContext])

    useEffect(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
    }, [messages, isLoading, thinkingStep])

    useEffect(() => {
        if (!isLoading) return
        const interval = setInterval(() => {
            setThinkingStep((prev) => (prev + 1) % THINKING_STEPS.length)
        }, 1200)
        return () => clearInterval(interval)
    }, [isLoading])

    const triggerToast = (msg: string) => {
        setToastMessage(msg)
        setTimeout(() => setToastMessage(null), 3000)
    }

    const stopSpeech = () => {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            try {
                window.speechSynthesis.cancel()
            } catch {
                // ignore
            }
        }
        setIsSpeaking(false)
        setVoiceState('idle')
        setCurrentlySpeakingId(null)
    }

    const speakText = (text: string, msgId?: string) => {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
            triggerToast('Text-to-speech is not supported in this browser.')
            return
        }

        try {
            window.speechSynthesis.cancel()

            if (currentlySpeakingId === msgId && isSpeaking) {
                stopSpeech()
                return
            }

            const cleanText = text
                .replace(/#+/g, '')
                .replace(/\*+/g, '')
                .replace(/\[.*?\]\(.*?\)/g, '')
                .replace(/`{1,3}.*?`{1,3}/g, '')
                .replace(/<[^>]*>?/gm, '')
                .trim()

            if (!cleanText) return

            const utterance = new SpeechSynthesisUtterance(cleanText)
            utterance.rate = 1.05
            utterance.pitch = 1.0

            const voices = window.speechSynthesis.getVoices() || []
            const preferredVoice =
                voices.find(
                    (v) =>
                        v.lang.startsWith('en') &&
                        (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha'))
                ) || voices.find((v) => v.lang.startsWith('en'))
            if (preferredVoice) utterance.voice = preferredVoice

            utterance.onstart = () => {
                setIsSpeaking(true)
                setVoiceState('speaking')
                if (msgId) setCurrentlySpeakingId(msgId)
            }

            utterance.onend = () => {
                setIsSpeaking(false)
                setVoiceState('idle')
                setCurrentlySpeakingId(null)
            }

            utterance.onerror = () => {
                setIsSpeaking(false)
                setVoiceState('idle')
                setCurrentlySpeakingId(null)
            }

            window.speechSynthesis.speak(utterance)
        } catch {
            setIsSpeaking(false)
            setVoiceState('idle')
            setCurrentlySpeakingId(null)
            triggerToast('Unable to play speech in this browser.')
        }
    }

    const copyResponse = async (content: string) => {
        try {
            if (navigator?.clipboard?.writeText) {
                await navigator.clipboard.writeText(content)
                triggerToast('Copied response to clipboard.')
            } else {
                triggerToast('Clipboard access is unavailable in this browser.')
            }
        } catch {
            triggerToast('Failed to copy response to clipboard.')
        }
    }

    const sendMessage = async (overridePrompt?: string, shouldAutoSpeak = false) => {
        const queryText = overridePrompt || input
        if (!queryText.trim() || isLoading) return

        const userMsg: Message = {
            id: makeMessageId(),
            role: 'user',
            content: queryText,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }

        setMessages((prev) => [...prev, userMsg])
        setInput('')
        setLiveTranscript('')
        setThinkingStep(0)
        setIsLoading(true)

        const payload = {
            messages: [...messages, userMsg],
            context: {
                supplements: userContext.stack.map((s) => ({ name: s })),
                recentScores: userContext.scores,
                biomarkers: userContext.biomarkers,
                goals: userContext.goals,
                genotypes: userContext.genotypes,
            },
        }

        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            })

            if (res.ok) {
                const reader = res.body?.getReader()
                const decoder = new TextDecoder()
                let responseText = ''

                const assistantMsgId = makeMessageId()
                setMessages((prev) => [
                    ...prev,
                    {
                        id: assistantMsgId,
                        role: 'assistant',
                        content: '',
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    },
                ])

                if (reader) {
                    while (true) {
                        const { done, value } = await reader.read()
                        if (done) break

                        const chunk = decoder.decode(value, { stream: true })
                        responseText += chunk

                        setMessages((prev) =>
                            prev.map((m) => (m.id === assistantMsgId ? { ...m, content: responseText } : m))
                        )
                    }

                    if (shouldAutoSpeak && responseText) {
                        speakText(responseText, assistantMsgId)
                    }
                }
            } else {
                let errorMsg = 'Unable to complete the request. Please try again.'
                try {
                    const errObj = await res.json()
                    if (errObj.error) errorMsg = `Error: ${errObj.error}`
                } catch {
                    // ignore JSON parse error
                }
                setMessages((prev) => [
                    ...prev,
                    {
                        id: makeMessageId(),
                        role: 'assistant',
                        content: errorMsg,
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    },
                ])
            }
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : String(e)
            setMessages((prev) => [
                ...prev,
                {
                    id: makeMessageId(),
                    role: 'assistant',
                    content: `Network error: ${msg}`,
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                },
            ])
        } finally {
            setIsLoading(false)
        }
    }

    const startVoiceRecognition = () => {
        const win = window as unknown as WindowWithSpeech
        const SpeechRecognition = win.SpeechRecognition || win.webkitSpeechRecognition
        if (!SpeechRecognition) {
            triggerToast('Voice input is not supported in this browser.')
            return
        }

        if (recognitionRef.current) {
            try {
                recognitionRef.current.stop()
            } catch {
                // ignore
            }
        }

        const recognition = new SpeechRecognition()
        recognition.continuous = true
        recognition.interimResults = true
        recognition.lang = 'en-US'

        recognition.onstart = () => {
            setVoiceState('listening')
            setLiveTranscript('')
            setIsVoiceOpen(true)
        }

        recognition.onresult = (event) => {
            let currentText = ''
            for (let i = event.resultIndex; i < event.results.length; ++i) {
                currentText += event.results[i][0].transcript
            }
            if (currentText.trim()) {
                setLiveTranscript(currentText)
                setInput(currentText)
                setVoiceState('transcribing')
            }
        }

        recognition.onerror = (event) => {
            if (event.error === 'not-allowed') {
                triggerToast('Microphone access denied.')
                setVoiceState('idle')
                setIsVoiceOpen(false)
            }
        }

        recognitionRef.current = recognition

        try {
            recognition.start()
        } catch (e) {
            console.error('Failed to start speech recognition:', e)
        }
    }

    const stopVoiceAndSend = () => {
        if (recognitionRef.current) {
            try {
                recognitionRef.current.stop()
            } catch {
                // ignore
            }
        }
        setIsVoiceOpen(false)
        setVoiceState('idle')
        const queryText = liveTranscript.trim() || input.trim()
        if (queryText) {
            sendMessage(queryText, true)
        }
    }

    const cancelVoice = () => {
        if (recognitionRef.current) {
            try {
                recognitionRef.current.stop()
            } catch {
                // ignore
            }
        }
        stopSpeech()
        setIsVoiceOpen(false)
        setVoiceState('idle')
        setLiveTranscript('')
    }

    const latestScore = userContext.scores[0]

    return (
        <div className="flex h-full w-full rounded-2xl border border-[#2D4B3A]/15 bg-[#FCF9F2] text-[#2D4B3A] font-sans overflow-hidden relative shadow-[0_8px_28px_rgba(45, 75, 58,0.08)]">
            {toastMessage && (
                <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[9999] bg-[#2D4B3A] border border-[#1A2E23]/20 px-5 py-2.5 rounded-xl flex items-center space-x-2 shadow-2xl text-xs font-medium text-[#F6F1E5]">
                    <Check className="w-4 h-4 text-[#E4EBE0] shrink-0" />
                    <span>{toastMessage}</span>
                </div>
            )}

            {/* Left Context Sidebar */}
            {showLeftSidebar && (
                <aside className="hidden lg:flex w-[280px] flex-col border-r border-[#2D4B3A]/12 bg-[#F6F1E5] shrink-0 h-full">
                    <div className="p-4 border-b border-[#2D4B3A]/12 flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                            <Activity className="w-4 h-4 text-[#445642]" />
                            <span className="text-xs font-semibold text-[#2D4B3A]">Your Context</span>
                        </div>
                        <span className="text-[11px] text-[#4A5D4D] font-medium">
                            {isContextLoading ? 'Loading...' : 'Synced'}
                        </span>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
                        {/* Latest Subjective Scores */}
                        <div className="p-3.5 rounded-xl bg-[#FCF9F2] border border-[#2D4B3A]/15 space-y-2">
                            <span className="text-[11px] font-semibold text-[#4A5D4D] block">
                                Latest Check-in
                            </span>
                            {latestScore ? (
                                <div className="grid grid-cols-3 gap-2 text-center pt-1">
                                    <div>
                                        <span className="text-[10px] text-[#4A5D4D] block">Energy</span>
                                        <span className="text-sm font-bold text-[#7D2A1B]">
                                            {latestScore.energy_score ?? '—'}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-[10px] text-[#4A5D4D] block">Focus</span>
                                        <span className="text-sm font-bold text-[#445642]">
                                            {latestScore.focus_score ?? '—'}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-[10px] text-[#4A5D4D] block">Sleep</span>
                                        <span className="text-sm font-bold text-[#2D4B3A]">
                                            {latestScore.sleep_score ?? '—'}
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-xs text-[#4A5D4D]">No check-ins logged yet.</p>
                            )}
                        </div>

                        {/* Active Supplement Stack */}
                        <div className="space-y-2">
                            <div className="flex justify-between items-center text-[#4A5D4D] text-[11px] font-semibold">
                                <span>Active Stack ({userContext.stack.length})</span>
                                <Pill className="w-3.5 h-3.5 text-[#2D4B3A]" />
                            </div>
                            <div className="space-y-1.5">
                                {userContext.stack.length === 0 ? (
                                    <div className="p-3 rounded-xl bg-[#FCF9F2] border border-[#2D4B3A]/12 text-[#4A5D4D] text-xs">
                                        No supplements logged yet.
                                    </div>
                                ) : (
                                    userContext.stack.map((supp, idx) => (
                                        <div
                                            key={idx}
                                            className="p-2.5 rounded-xl bg-[#FCF9F2] border border-[#2D4B3A]/12 flex items-center justify-between text-[#2D4B3A] text-xs font-medium"
                                        >
                                            <span className="truncate max-w-[180px]">{supp}</span>
                                            <span className="w-1.5 h-1.5 rounded-full bg-[#445642] shrink-0" />
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Recent Biomarkers */}
                        <div className="space-y-2">
                            <div className="flex justify-between items-center text-[#4A5D4D] text-[11px] font-semibold">
                                <span>Recent Biomarkers</span>
                                <FlaskConical className="w-3.5 h-3.5 text-[#445642]" />
                            </div>
                            <div className="space-y-1.5">
                                {userContext.biomarkers.length === 0 ? (
                                    <div className="p-3 bg-[#FCF9F2] border border-[#2D4B3A]/12 rounded-xl text-[#4A5D4D] text-xs">
                                        No biomarkers logged yet.
                                    </div>
                                ) : (
                                    userContext.biomarkers.map((b, idx) => (
                                        <div
                                            key={idx}
                                            className="p-2 rounded-xl bg-[#FCF9F2] border border-[#2D4B3A]/12 flex justify-between items-center gap-2"
                                        >
                                            <span className="text-[#2D4B3A] truncate max-w-[130px]">
                                                {b?.name || 'Marker'}
                                            </span>
                                            <span className="text-[#445642] font-semibold shrink-0">
                                                {b?.value ?? '—'} {b?.unit || ''}
                                            </span>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Genotypes */}
                        <div className="space-y-2">
                            <div className="flex justify-between items-center text-[#4A5D4D] text-[11px] font-semibold">
                                <span>Genotypes</span>
                                <Dna className="w-3.5 h-3.5 text-[#2D4B3A]" />
                            </div>
                            {userContext.genotypes.length === 0 ? (
                                <div className="p-3 bg-[#FCF9F2] border border-[#2D4B3A]/12 rounded-xl text-[#4A5D4D] text-xs">
                                    No DNA markers logged.
                                </div>
                            ) : (
                                <div className="space-y-1.5">
                                    {userContext.genotypes.map((g, idx) => (
                                        <div
                                            key={idx}
                                            className="p-2.5 rounded-xl bg-[#FCF9F2] border border-[#2D4B3A]/12 flex justify-between items-center gap-2"
                                        >
                                            <span className="text-[#2D4B3A] font-medium truncate">
                                                {g?.marker_name || 'Marker'}
                                            </span>
                                            <span className="text-[11px] text-[#445642] font-medium shrink-0">
                                                {g?.status || '—'}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="p-3 border-t border-[#2D4B3A]/12 bg-[#EFE2D6]/50 text-[11px] text-[#4A5D4D] leading-relaxed">
                        Educational supplement guidance only. Consult a healthcare professional before changing your regimen.
                    </div>
                </aside>
            )}

            {/* Main Chat Column */}
            <div className="flex-1 flex flex-col h-full min-w-0 relative overflow-hidden">
                <header className="h-14 sm:h-16 px-3 sm:px-6 border-b border-[#2D4B3A]/12 bg-[#FCF9F2] flex items-center justify-between shrink-0 gap-2">
                    <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
                        <Link
                            href="/dashboard"
                            className="p-2 rounded-xl bg-[#F6F1E5] border border-[#2D4B3A]/15 text-[#2D4B3A] hover:bg-[#E4EBE0] shrink-0"
                            aria-label="Back to dashboard"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <button
                            onClick={() => setShowLeftSidebar(!showLeftSidebar)}
                            className="hidden lg:flex w-8 h-8 rounded-xl bg-[#F6F1E5] border border-[#2D4B3A]/15 hover:bg-[#E4EBE0] items-center justify-center text-[#2D4B3A] cursor-pointer shrink-0"
                            title="Toggle Context Sidebar"
                        >
                            <Sliders className="w-4 h-4" />
                        </button>

                        <div className="w-9 h-9 rounded-xl bg-[#E4EBE0] border border-[#445642]/25 flex items-center justify-center shrink-0">
                            <Bot className="w-5 h-5 text-[#445642]" />
                        </div>

                        <div className="min-w-0">
                            <h1 className="text-sm font-bold text-[#2D4B3A] truncate">SyncBot</h1>
                            <p className="text-[11px] text-[#4A5D4D] truncate">
                                Supplement &amp; routine assistant
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center space-x-2 shrink-0">
                        <button
                            onClick={startVoiceRecognition}
                            className={cn(
                                'px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center space-x-1.5 cursor-pointer',
                                isVoiceOpen || isSpeaking
                                    ? 'bg-[#2D4B3A] text-[#F6F1E5] border-[#2D4B3A]'
                                    : 'bg-[#F6F1E5] border-[#2D4B3A]/20 hover:bg-[#E4EBE0] text-[#2D4B3A]'
                            )}
                        >
                            <Mic className="w-3.5 h-3.5" />
                            <span>{isSpeaking ? 'Speaking...' : 'Voice'}</span>
                        </button>

                        <button
                            onClick={() => setMessages([])}
                            className="w-8 h-8 rounded-xl bg-[#F6F1E5] border border-[#2D4B3A]/20 hover:bg-[#E4EBE0] flex items-center justify-center text-[#2D4B3A] cursor-pointer"
                            title="Clear Chat"
                            aria-label="Clear chat"
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </header>

                {/* Messages Feed */}
                <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-[#F6F1E5]/55">
                    {messages.length === 0 && (
                        <div className="max-w-3xl mx-auto py-6 sm:py-8 space-y-6 sm:space-y-8">
                            <div className="flex flex-col items-center text-center space-y-3">
                                <div className="w-14 h-14 rounded-2xl bg-[#E4EBE0] border border-[#445642]/25 flex items-center justify-center">
                                    <Bot className="w-7 h-7 text-[#445642]" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-[#2D4B3A]">Supplement Assistant</h2>
                                    <p className="text-xs text-[#4A5D4D] max-w-md mt-1 leading-relaxed">
                                        Ask questions about supplement timing, interactions, dosages, or how your logged stack aligns with your goals.
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <span className="text-xs font-semibold text-[#4A5D4D] block text-center">
                                    Suggested Prompts
                                </span>

                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                    {SUGGESTED_PROMPT_CHIPS.map((chip, idx) => {
                                        const ChipIcon = chip.icon
                                        return (
                                            <button
                                                key={idx}
                                                onClick={() => sendMessage(chip.prompt)}
                                                className="p-3.5 rounded-2xl bg-[#FCF9F2] border border-[#2D4B3A]/15 hover:border-[#2D4B3A]/35 hover:bg-[#E4EBE0]/60 transition-colors text-left group flex flex-col justify-between space-y-3 cursor-pointer shadow-xs"
                                            >
                                                <div className="w-7 h-7 rounded-lg bg-[#E4EBE0] border border-[#445642]/25 flex items-center justify-center text-[#445642]">
                                                    <ChipIcon className="w-3.5 h-3.5" />
                                                </div>
                                                <div>
                                                    <span className="text-xs font-semibold text-[#2D4B3A] block">
                                                        {chip.label}
                                                    </span>
                                                    <span className="text-[11px] text-[#4A5D4D] block mt-0.5 line-clamp-2">
                                                        {chip.prompt}
                                                    </span>
                                                </div>
                                            </button>
                                        )
                                    })}
                                </div>
                            </div>
                        </div>
                    )}

                    {messages.map((msg) => (
                        <div
                            key={msg.id}
                            className={cn(
                                'max-w-4xl mx-auto flex flex-col space-y-1.5',
                                msg.role === 'user' ? 'items-end' : 'items-start'
                            )}
                        >
                            <div className="flex items-center space-x-2 text-[11px] text-[#4A5D4D] px-1">
                                <span>{msg.role === 'user' ? userContext.profileName : 'SyncBot'}</span>
                                <span>&bull;</span>
                                <span>{msg.timestamp}</span>
                            </div>

                            <div
                                className={cn(
                                    'rounded-2xl p-4 sm:p-5 shadow-xs',
                                    msg.role === 'user'
                                        ? 'bg-[#2D4B3A] text-[#F6F1E5] rounded-tr-sm max-w-[85%]'
                                        : 'bg-[#FCF9F2] border border-[#2D4B3A]/15 text-[#2D4B3A] rounded-tl-sm w-full'
                                )}
                            >
                                {msg.role === 'user' ? (
                                    <p className="text-xs leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                                ) : (
                                    <div className="space-y-4 text-xs leading-relaxed">
                                        <ReactMarkdown
                                            components={{
                                                h1: (props) => (
                                                    <h1
                                                        className="text-sm font-bold text-[#2D4B3A] mt-4 mb-2 border-b border-[#2D4B3A]/15 pb-1"
                                                        {...props}
                                                    />
                                                ),
                                                h2: (props) => (
                                                    <h2 className="text-xs font-bold text-[#2D4B3A] mt-3 mb-1.5" {...props} />
                                                ),
                                                h3: (props) => (
                                                    <h3 className="text-xs font-semibold text-[#445642] mt-2 mb-1" {...props} />
                                                ),
                                                p: (props) => (
                                                    <p className="text-[#2D4B3A] leading-relaxed my-1.5" {...props} />
                                                ),
                                                ul: (props) => (
                                                    <ul className="list-disc list-inside space-y-1 my-2 text-[#2D4B3A] pl-2" {...props} />
                                                ),
                                                ol: (props) => (
                                                    <ol className="list-decimal list-inside space-y-1 my-2 text-[#2D4B3A] pl-2" {...props} />
                                                ),
                                                li: (props) => <li className="my-0.5" {...props} />,
                                                strong: (props) => <strong className="font-semibold text-[#1A2E23]" {...props} />,
                                                blockquote: (props) => (
                                                    <blockquote
                                                        className="border-l-2 border-[#445642] pl-3 italic text-[#445642] bg-[#E4EBE0]/60 py-1.5 rounded-r-xl my-2"
                                                        {...props}
                                                    />
                                                ),
                                                code: (props) => (
                                                    <code
                                                        className="bg-[#EFE2D6] px-1.5 py-0.5 rounded border border-[#2D4B3A]/15 text-[#2D4B3A] font-mono text-[11px]"
                                                        {...props}
                                                    />
                                                ),
                                            }}
                                        >
                                            {msg.content}
                                        </ReactMarkdown>

                                        {msg.content && (
                                            <div className="pt-3 border-t border-[#2D4B3A]/12 flex flex-wrap gap-2 text-[11px]">
                                                <button
                                                    onClick={() => speakText(msg.content, msg.id)}
                                                    className={cn(
                                                        'px-3 py-1.5 rounded-xl border transition-colors flex items-center space-x-1.5 cursor-pointer font-medium',
                                                        currentlySpeakingId === msg.id && isSpeaking
                                                            ? 'bg-[#2D4B3A] text-[#F6F1E5] border-[#2D4B3A]'
                                                            : 'bg-[#F6F1E5] border-[#2D4B3A]/15 hover:bg-[#E4EBE0] text-[#2D4B3A]'
                                                    )}
                                                >
                                                    {currentlySpeakingId === msg.id && isSpeaking ? (
                                                        <VolumeX className="w-3.5 h-3.5" />
                                                    ) : (
                                                        <Volume2 className="w-3.5 h-3.5 text-[#445642]" />
                                                    )}
                                                    <span>
                                                        {currentlySpeakingId === msg.id && isSpeaking ? 'Stop' : 'Read Aloud'}
                                                    </span>
                                                </button>

                                                <button
                                                    onClick={() => copyResponse(msg.content)}
                                                    className="px-3 py-1.5 rounded-xl bg-[#F6F1E5] border border-[#2D4B3A]/15 hover:bg-[#E4EBE0] text-[#2D4B3A] flex items-center space-x-1.5 cursor-pointer font-medium"
                                                >
                                                    <Copy className="w-3.5 h-3.5 text-[#445642]" />
                                                    <span>Copy</span>
                                                </button>

                                                <button
                                                    onClick={() =>
                                                        setInput('Explain the practical timing and dosage details for this.')
                                                    }
                                                    className="px-3 py-1.5 rounded-xl bg-[#F6F1E5] border border-[#2D4B3A]/15 hover:bg-[#E4EBE0] text-[#2D4B3A] flex items-center space-x-1.5 cursor-pointer font-medium"
                                                >
                                                    <Brain className="w-3.5 h-3.5 text-[#7D2A1B]" />
                                                    <span>Follow-up</span>
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}

                    {isLoading && (
                        <div className="max-w-4xl mx-auto p-4 rounded-2xl bg-[#FCF9F2] border border-[#445642]/25 flex items-center space-x-3 text-xs">
                            <RefreshCw className="w-4 h-4 text-[#445642] animate-spin shrink-0" />
                            <div>
                                <p className="text-[#2D4B3A] font-medium">{THINKING_STEPS[thinkingStep]}</p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Input Bar */}
                <div className="p-3 sm:p-4 border-t border-[#2D4B3A]/12 bg-[#FCF9F2] shrink-0">
                    <div className="max-w-4xl mx-auto">
                        <div className="p-2 rounded-2xl bg-white border border-[rgba(45, 75, 58,0.45)] focus-within:border-[#9A3422] focus-within:ring-2 focus-within:ring-[#9A3422]/25 space-y-1.5">
                            <textarea
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                        e.preventDefault()
                                        sendMessage()
                                    }
                                }}
                                placeholder="Ask a question about your supplement stack, timing, or lab results..."
                                className="w-full bg-transparent text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none resize-none min-h-[40px] max-h-[120px] px-2 py-1"
                                rows={2}
                            />

                            <div className="flex items-center justify-between border-t border-[#2D4B3A]/12 pt-1.5 px-1">
                                <button
                                    onClick={startVoiceRecognition}
                                    className={cn(
                                        'p-1.5 rounded-lg transition-colors cursor-pointer',
                                        isVoiceOpen
                                            ? 'text-[#445642] bg-[#E4EBE0]'
                                            : 'text-[#4A5D4D] hover:text-[#2D4B3A]'
                                    )}
                                    title="Voice input"
                                    aria-label="Voice input"
                                >
                                    <Mic className="w-4 h-4" />
                                </button>

                                <div className="flex items-center space-x-3 text-xs text-[#4A5D4D]">
                                    <span>{input.length} / 2000</span>
                                    <button
                                        onClick={() => sendMessage()}
                                        disabled={!input.trim() || isLoading}
                                        className="h-9 px-4 bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] rounded-xl font-semibold text-xs disabled:opacity-40 disabled:pointer-events-none flex items-center space-x-1.5 cursor-pointer"
                                    >
                                        <span>Send</span>
                                        <Send className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Voice Mode Modal */}
            {isVoiceOpen && (
                <div className="fixed inset-0 bg-[#1A2E23]/65 backdrop-blur-xl z-50 flex items-center justify-center p-4">
                    <div className="max-w-md w-full bg-[#FCF9F2] border border-[#2D4B3A]/25 p-7 rounded-2xl shadow-2xl text-center space-y-5 relative">
                        <button
                            onClick={cancelVoice}
                            className="absolute right-4 top-4 text-[#4A5D4D] hover:text-[#2D4B3A] p-1 rounded-lg cursor-pointer"
                            aria-label="Close voice input"
                        >
                            <X className="w-4 h-4" />
                        </button>

                        <div className="space-y-1">
                            <span className="text-xs font-semibold text-[#445642] block">Voice Input</span>
                            <h3 className="text-sm font-bold text-[#2D4B3A]">
                                {voiceState === 'listening'
                                    ? 'Listening...'
                                    : voiceState === 'transcribing'
                                    ? 'Transcribing...'
                                    : 'Ready'}
                            </h3>
                        </div>

                        <div className="p-4 rounded-xl bg-[#F6F1E5] border border-[#2D4B3A]/15 text-left space-y-1 min-h-[72px]">
                            <span className="text-[11px] text-[#4A5D4D] block">Transcript</span>
                            <p className="text-xs text-[#2D4B3A] leading-relaxed">
                                {liveTranscript || input || 'Speak into your microphone...'}
                            </p>
                        </div>

                        <div className="flex space-x-3 text-xs font-semibold">
                            <button
                                onClick={cancelVoice}
                                className="flex-1 h-10 border border-[#2D4B3A]/25 hover:bg-[#EFE2D6] text-[#2D4B3A] rounded-xl cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={stopVoiceAndSend}
                                className="flex-1 h-10 bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] rounded-xl cursor-pointer"
                            >
                                Send
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
