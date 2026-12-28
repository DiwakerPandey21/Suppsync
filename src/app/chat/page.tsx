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
            setUserContext({
                stack: (supps?.data || []).map((s) => s.name as string).filter(Boolean),
                scores: (scores?.data as ScoreSummary[]) || [],
                biomarkers: (bio?.data as BiomarkerSummary[]) || [],
                goals: (goals?.data as Array<{ title?: string }>) || [],
                genotypes: (genos?.data as GenotypeSummary[]) || [],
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
                window.speechSynthesis.cancel()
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
            window.speechSynthesis.cancel()
        }
        setIsSpeaking(false)
        setVoiceState('idle')
        setCurrentlySpeakingId(null)
    }

    const speakText = (text: string, msgId?: string) => {
        if (!('speechSynthesis' in window)) {
            triggerToast('Text-to-speech is not supported in this browser.')
            return
        }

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

        const voices = window.speechSynthesis.getVoices()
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
        <div className="flex h-screen w-full bg-[#070b14] text-slate-100 font-sans overflow-hidden relative">
            {toastMessage && (
                <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[9999] bg-slate-900 border border-blue-500/30 px-5 py-2.5 rounded-xl flex items-center space-x-2 shadow-2xl text-xs font-medium text-blue-300">
                    <Check className="w-4 h-4 text-blue-400" />
                    <span>{toastMessage}</span>
                </div>
            )}

            {/* Left Context Sidebar */}
            {showLeftSidebar && (
                <aside className="hidden lg:flex w-[280px] flex-col border-r border-white/[0.08] bg-slate-950/70 shrink-0 h-full">
                    <div className="p-4 border-b border-white/[0.08] flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                            <Activity className="w-4 h-4 text-blue-400" />
                            <span className="text-xs font-semibold text-white">Your Context</span>
                        </div>
                        <span className="text-[11px] text-slate-400">
                            {isContextLoading ? 'Loading...' : 'Synced'}
                        </span>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
                        {/* Latest Subjective Scores */}
                        <div className="p-3.5 rounded-xl bg-[#0f172a] border border-white/[0.08] space-y-2">
                            <span className="text-[11px] font-medium text-slate-400 block">
                                Latest Check-in
                            </span>
                            {latestScore ? (
                                <div className="grid grid-cols-3 gap-2 text-center pt-1">
                                    <div>
                                        <span className="text-[10px] text-slate-500 block">Energy</span>
                                        <span className="text-sm font-bold text-amber-400">
                                            {latestScore.energy_score ?? '—'}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-[10px] text-slate-500 block">Focus</span>
                                        <span className="text-sm font-bold text-blue-400">
                                            {latestScore.focus_score ?? '—'}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-[10px] text-slate-500 block">Sleep</span>
                                        <span className="text-sm font-bold text-purple-400">
                                            {latestScore.sleep_score ?? '—'}
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-xs text-slate-500">No check-ins logged yet.</p>
                            )}
                        </div>

                        {/* Active Supplement Stack */}
                        <div className="space-y-2">
                            <div className="flex justify-between items-center text-slate-400 text-[11px] font-medium">
                                <span>Active Stack ({userContext.stack.length})</span>
                                <Pill className="w-3.5 h-3.5 text-blue-400" />
                            </div>
                            <div className="space-y-1.5">
                                {userContext.stack.length === 0 ? (
                                    <div className="p-3 rounded-xl bg-slate-900/60 border border-white/[0.05] text-slate-500 text-xs">
                                        No supplements logged yet.
                                    </div>
                                ) : (
                                    userContext.stack.map((supp, idx) => (
                                        <div
                                            key={idx}
                                            className="p-2.5 rounded-xl bg-slate-900/60 border border-white/[0.05] flex items-center justify-between text-white text-xs"
                                        >
                                            <span className="truncate max-w-[180px]">{supp}</span>
                                            <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Recent Biomarkers */}
                        <div className="space-y-2">
                            <div className="flex justify-between items-center text-slate-400 text-[11px] font-medium">
                                <span>Recent Biomarkers</span>
                                <FlaskConical className="w-3.5 h-3.5 text-purple-400" />
                            </div>
                            <div className="space-y-1.5">
                                {userContext.biomarkers.length === 0 ? (
                                    <div className="p-3 bg-slate-900/60 border border-white/[0.05] rounded-xl text-slate-500 text-xs">
                                        No biomarkers logged yet.
                                    </div>
                                ) : (
                                    userContext.biomarkers.map((b, idx) => (
                                        <div
                                            key={idx}
                                            className="p-2 rounded-xl bg-slate-900/60 border border-white/[0.05] flex justify-between items-center"
                                        >
                                            <span className="text-slate-300 truncate max-w-[130px]">
                                                {b.name || 'Marker'}
                                            </span>
                                            <span className="text-blue-400 font-semibold">
                                                {b.value} {b.unit}
                                            </span>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Genotypes */}
                        <div className="space-y-2">
                            <div className="flex justify-between items-center text-slate-400 text-[11px] font-medium">
                                <span>Genotypes</span>
                                <Dna className="w-3.5 h-3.5 text-indigo-400" />
                            </div>
                            {userContext.genotypes.length === 0 ? (
                                <div className="p-3 bg-slate-900/60 border border-white/[0.05] rounded-xl text-slate-500 text-xs">
                                    No DNA markers logged.
                                </div>
                            ) : (
                                <div className="space-y-1.5">
                                    {userContext.genotypes.map((g, idx) => (
                                        <div
                                            key={idx}
                                            className="p-2.5 rounded-xl bg-slate-900/60 border border-white/[0.05] flex justify-between items-center"
                                        >
                                            <span className="text-slate-200 font-medium">{g.marker_name}</span>
                                            <span className="text-[11px] text-indigo-300">{g.status}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="p-3 border-t border-white/[0.08] bg-slate-950/90 text-[11px] text-slate-500 leading-relaxed">
                        Educational supplement guidance only. Consult a healthcare professional before changing your regimen.
                    </div>
                </aside>
            )}

            {/* Main Chat Column */}
            <div className="flex-1 flex flex-col h-full relative overflow-hidden">
                <header className="h-16 px-4 sm:px-6 border-b border-white/[0.08] bg-slate-950/80 flex items-center justify-between shrink-0">
                    <div className="flex items-center space-x-3">
                        <Link
                            href="/dashboard"
                            className="p-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-400 hover:text-white"
                            aria-label="Back to dashboard"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <button
                            onClick={() => setShowLeftSidebar(!showLeftSidebar)}
                            className="hidden lg:flex w-8 h-8 rounded-xl bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.08] items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                            title="Toggle Context Sidebar"
                        >
                            <Sliders className="w-4 h-4" />
                        </button>

                        <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center">
                            <Bot className="w-5 h-5 text-blue-400" />
                        </div>

                        <div>
                            <h1 className="text-sm font-bold text-white">SyncBot</h1>
                            <p className="text-[11px] text-slate-400">Supplement &amp; routine assistant</p>
                        </div>
                    </div>

                    <div className="flex items-center space-x-2">
                        <button
                            onClick={startVoiceRecognition}
                            className={cn(
                                'px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center space-x-1.5 cursor-pointer',
                                isVoiceOpen || isSpeaking
                                    ? 'bg-blue-500 text-white border-blue-400'
                                    : 'bg-slate-900 border-white/[0.08] hover:bg-slate-800 text-slate-300'
                            )}
                        >
                            <Mic className="w-3.5 h-3.5" />
                            <span>{isSpeaking ? 'Speaking...' : 'Voice'}</span>
                        </button>

                        <button
                            onClick={() => setMessages([])}
                            className="w-8 h-8 rounded-xl bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.08] flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                            title="Clear Chat"
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </header>

                {/* Messages Feed */}
                <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
                    {messages.length === 0 && (
                        <div className="max-w-3xl mx-auto py-8 space-y-8">
                            <div className="flex flex-col items-center text-center space-y-3">
                                <div className="w-14 h-14 rounded-2xl bg-blue-600/15 border border-blue-500/30 flex items-center justify-center">
                                    <Bot className="w-7 h-7 text-blue-400" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-white">Supplement Assistant</h2>
                                    <p className="text-xs text-slate-400 max-w-md mt-1 leading-relaxed">
                                        Ask questions about supplement timing, interactions, dosages, or how your logged stack aligns with your goals.
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <span className="text-xs font-medium text-slate-400 block text-center">
                                    Suggested Prompts
                                </span>

                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                    {SUGGESTED_PROMPT_CHIPS.map((chip, idx) => {
                                        const ChipIcon = chip.icon
                                        return (
                                            <button
                                                key={idx}
                                                onClick={() => sendMessage(chip.prompt)}
                                                className="p-3.5 rounded-2xl bg-[#0f172a] border border-white/[0.08] hover:border-blue-500/40 transition-colors text-left group flex flex-col justify-between space-y-3 cursor-pointer"
                                            >
                                                <div className="w-7 h-7 rounded-lg bg-slate-900 border border-white/[0.08] flex items-center justify-center text-blue-400">
                                                    <ChipIcon className="w-3.5 h-3.5" />
                                                </div>
                                                <div>
                                                    <span className="text-xs font-semibold text-white block">
                                                        {chip.label}
                                                    </span>
                                                    <span className="text-[11px] text-slate-400 block mt-0.5 line-clamp-2">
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
                            <div className="flex items-center space-x-2 text-[11px] text-slate-500 px-1">
                                <span>{msg.role === 'user' ? userContext.profileName : 'SyncBot'}</span>
                                <span>&bull;</span>
                                <span>{msg.timestamp}</span>
                            </div>

                            <div
                                className={cn(
                                    'rounded-2xl p-4 sm:p-5',
                                    msg.role === 'user'
                                        ? 'bg-blue-600 text-white rounded-tr-sm max-w-[85%]'
                                        : 'bg-[#0f172a] border border-white/[0.08] text-slate-200 rounded-tl-sm w-full'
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
                                                        className="text-sm font-bold text-blue-300 mt-4 mb-2 border-b border-white/[0.06] pb-1"
                                                        {...props}
                                                    />
                                                ),
                                                h2: (props) => (
                                                    <h2 className="text-xs font-bold text-white mt-3 mb-1.5" {...props} />
                                                ),
                                                h3: (props) => (
                                                    <h3 className="text-xs font-semibold text-slate-200 mt-2 mb-1" {...props} />
                                                ),
                                                p: (props) => (
                                                    <p className="text-slate-300 leading-relaxed my-1.5" {...props} />
                                                ),
                                                ul: (props) => (
                                                    <ul className="list-disc list-inside space-y-1 my-2 text-slate-300 pl-2" {...props} />
                                                ),
                                                ol: (props) => (
                                                    <ol className="list-decimal list-inside space-y-1 my-2 text-slate-300 pl-2" {...props} />
                                                ),
                                                li: (props) => <li className="my-0.5" {...props} />,
                                                strong: (props) => <strong className="font-semibold text-white" {...props} />,
                                                blockquote: (props) => (
                                                    <blockquote
                                                        className="border-l-2 border-blue-500 pl-3 italic text-blue-200 bg-blue-500/5 py-1.5 rounded-r-xl my-2"
                                                        {...props}
                                                    />
                                                ),
                                                code: (props) => (
                                                    <code
                                                        className="bg-slate-900 px-1.5 py-0.5 rounded border border-white/[0.08] text-indigo-300 font-mono text-[11px]"
                                                        {...props}
                                                    />
                                                ),
                                            }}
                                        >
                                            {msg.content}
                                        </ReactMarkdown>

                                        {msg.content && (
                                            <div className="pt-3 border-t border-white/[0.06] flex flex-wrap gap-2 text-[11px]">
                                                <button
                                                    onClick={() => speakText(msg.content, msg.id)}
                                                    className={cn(
                                                        'px-3 py-1.5 rounded-xl border transition-colors flex items-center space-x-1.5 cursor-pointer',
                                                        currentlySpeakingId === msg.id && isSpeaking
                                                            ? 'bg-blue-500 text-white border-blue-400'
                                                            : 'bg-slate-900 border-white/[0.08] hover:bg-slate-800 text-slate-300'
                                                    )}
                                                >
                                                    {currentlySpeakingId === msg.id && isSpeaking ? (
                                                        <VolumeX className="w-3.5 h-3.5" />
                                                    ) : (
                                                        <Volume2 className="w-3.5 h-3.5 text-blue-400" />
                                                    )}
                                                    <span>
                                                        {currentlySpeakingId === msg.id && isSpeaking ? 'Stop' : 'Read Aloud'}
                                                    </span>
                                                </button>

                                                <button
                                                    onClick={() => {
                                                        navigator.clipboard.writeText(msg.content)
                                                        triggerToast('Copied response to clipboard.')
                                                    }}
                                                    className="px-3 py-1.5 rounded-xl bg-slate-900 border border-white/[0.08] hover:bg-slate-800 text-slate-300 flex items-center space-x-1.5 cursor-pointer"
                                                >
                                                    <Copy className="w-3.5 h-3.5 text-emerald-400" />
                                                    <span>Copy</span>
                                                </button>

                                                <button
                                                    onClick={() => setInput('Explain the practical timing and dosage details for this.')}
                                                    className="px-3 py-1.5 rounded-xl bg-slate-900 border border-white/[0.08] hover:bg-slate-800 text-slate-300 flex items-center space-x-1.5 cursor-pointer"
                                                >
                                                    <Brain className="w-3.5 h-3.5 text-amber-400" />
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
                        <div className="max-w-4xl mx-auto p-4 rounded-2xl bg-[#0f172a] border border-blue-500/20 flex items-center space-x-3 text-xs">
                            <RefreshCw className="w-4 h-4 text-blue-400 animate-spin shrink-0" />
                            <div>
                                <p className="text-white font-medium">{THINKING_STEPS[thinkingStep]}</p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Input Bar */}
                <div className="p-4 sm:p-5 border-t border-white/[0.08] bg-slate-950/80 shrink-0">
                    <div className="max-w-4xl mx-auto">
                        <div className="p-2.5 rounded-2xl bg-[#0f172a] border border-white/[0.08] focus-within:border-blue-500/40 space-y-2">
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
                                className="w-full bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none resize-none min-h-[44px] max-h-[140px] px-2 py-1"
                                rows={2}
                            />

                            <div className="flex items-center justify-between border-t border-white/[0.06] pt-2 px-1">
                                <button
                                    onClick={startVoiceRecognition}
                                    className={cn(
                                        'p-1.5 rounded-lg transition-colors cursor-pointer',
                                        isVoiceOpen
                                            ? 'text-blue-400 bg-blue-500/10'
                                            : 'text-slate-400 hover:text-white'
                                    )}
                                    title="Voice input"
                                >
                                    <Mic className="w-4 h-4" />
                                </button>

                                <div className="flex items-center space-x-3 text-xs text-slate-500">
                                    <span>{input.length} / 2000</span>
                                    <button
                                        onClick={() => sendMessage()}
                                        disabled={!input.trim() || isLoading}
                                        className="h-9 px-4 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold text-xs disabled:opacity-40 disabled:pointer-events-none flex items-center space-x-1.5 cursor-pointer"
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
                <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-xl z-50 flex items-center justify-center p-4">
                    <div className="max-w-md w-full bg-[#0f172a] border border-blue-500/30 p-7 rounded-2xl shadow-2xl text-center space-y-5 relative">
                        <button
                            onClick={cancelVoice}
                            className="absolute right-4 top-4 text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
                            aria-label="Close voice input"
                        >
                            <X className="w-4 h-4" />
                        </button>

                        <div className="space-y-1">
                            <span className="text-xs font-medium text-blue-400 block">Voice Input</span>
                            <h3 className="text-sm font-bold text-white">
                                {voiceState === 'listening'
                                    ? 'Listening...'
                                    : voiceState === 'transcribing'
                                    ? 'Transcribing...'
                                    : 'Ready'}
                            </h3>
                        </div>

                        <div className="p-4 rounded-xl bg-slate-950/70 border border-white/[0.06] text-left space-y-1 min-h-[72px]">
                            <span className="text-[11px] text-slate-500 block">Transcript</span>
                            <p className="text-xs text-blue-300 leading-relaxed">
                                {liveTranscript || input || 'Speak into your microphone...'}
                            </p>
                        </div>

                        <div className="flex space-x-3 text-xs font-semibold">
                            <button
                                onClick={cancelVoice}
                                className="flex-1 h-10 border border-white/[0.1] hover:bg-slate-800 text-white rounded-xl cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={stopVoiceAndSend}
                                className="flex-1 h-10 bg-blue-600 hover:bg-blue-500 text-white rounded-xl cursor-pointer"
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
