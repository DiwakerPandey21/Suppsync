'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import {
    Bot,
    Send,
    Mic,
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
import { Window } from '@/components/haven/haven-controls'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { ErrorState, LoadingSkeleton } from '@/components/ui/haven-states'
import { resolveProfileIdentity } from '@/lib/profile-helpers'
import { buildChatPagePayload } from '@/lib/gemini'
import { cn } from '@/lib/utils'

type Message = {
    id: string
    role: 'user' | 'assistant'
    content: string
    timestamp: string
    isError?: boolean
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
        prompt: 'What supplement timing and label guidelines support better sleep quality?',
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
    const { showToast } = useHavenShell()

    const [messages, setMessages] = useState<Message[]>([])
    const [input, setInput] = useState('')
    const [isLoading, setIsLoading] = useState(false)
    const [isContextLoading, setIsContextLoading] = useState(true)
    const [contextError, setContextError] = useState<string | null>(null)
    const [thinkingStep, setThinkingStep] = useState(0)

    const [userContext, setUserContext] = useState<UserContextState>({
        stack: [],
        scores: [],
        biomarkers: [],
        goals: [],
        genotypes: [],
        profileName: 'Account',
    })

    const [showLeftSidebar, setShowLeftSidebar] = useState(true)

    const [isVoiceOpen, setIsVoiceOpen] = useState(false)
    const [voiceState, setVoiceState] = useState<
        'listening' | 'transcribing' | 'speaking' | 'idle'
    >('idle')
    const [liveTranscript, setLiveTranscript] = useState('')
    const [isSpeaking, setIsSpeaking] = useState(false)
    const [currentlySpeakingId, setCurrentlySpeakingId] = useState<string | null>(null)
    const recognitionRef = useRef<SpeechRecognitionLike | null>(null)

    const scrollRef = useRef<HTMLDivElement>(null)

    const loadUserContext = useCallback(async () => {
        setContextError(null)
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
                supabase
                    .from('profiles')
                    .select('display_name, username')
                    .eq('id', user.id)
                    .maybeSingle(),
            ])

            const identity = resolveProfileIdentity(profileRes?.data, user)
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
                profileName: identity.displayName,
            })
        } catch (err) {
            console.error('Failed to load chat context:', err)
            setContextError('Unable to load your stack context.')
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
            showToast('Text-to-speech is not supported in this browser')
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
                        (v.name.includes('Natural') ||
                            v.name.includes('Google') ||
                            v.name.includes('Samantha'))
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
            showToast('Unable to play speech in this browser')
        }
    }

    const copyResponse = async (content: string) => {
        try {
            if (navigator?.clipboard?.writeText) {
                await navigator.clipboard.writeText(content)
                showToast('Copied response')
            } else {
                showToast('Clipboard access unavailable')
            }
        } catch {
            showToast('Failed to copy response')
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

        const snapshotMessages = messages
        setMessages((prev) => [...prev, userMsg])
        setInput('')
        setLiveTranscript('')
        setThinkingStep(0)
        setIsLoading(true)

        const payload = buildChatPagePayload({
            messages: snapshotMessages,
            userMessage: userMsg,
            stack: userContext.stack,
            scores: userContext.scores,
            biomarkers: userContext.biomarkers,
            goals: userContext.goals,
            genotypes: userContext.genotypes,
        })

        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            })

            if (res.ok && res.body) {
                const reader = res.body.getReader()
                const decoder = new TextDecoder()
                let responseText = ''

                const assistantMsgId = makeMessageId()
                setMessages((prev) => [
                    ...prev,
                    {
                        id: assistantMsgId,
                        role: 'assistant',
                        content: '',
                        timestamp: new Date().toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                        }),
                    },
                ])

                while (true) {
                    const { done, value } = await reader.read()
                    if (done) break

                    const chunk = decoder.decode(value, { stream: true })
                    responseText += chunk

                    setMessages((prev) =>
                        prev.map((m) =>
                            m.id === assistantMsgId ? { ...m, content: responseText } : m
                        )
                    )
                }
                const tail = decoder.decode()
                if (tail) {
                    responseText += tail
                    setMessages((prev) =>
                        prev.map((m) =>
                            m.id === assistantMsgId ? { ...m, content: responseText } : m
                        )
                    )
                }

                if (!responseText.trim()) {
                    setMessages((prev) =>
                        prev.map((m) =>
                            m.id === assistantMsgId
                                ? {
                                      ...m,
                                      content: 'Stack Coach returned an empty response. Please try again.',
                                      isError: true,
                                  }
                                : m
                        )
                    )
                } else if (shouldAutoSpeak) {
                    speakText(responseText, assistantMsgId)
                }
            } else {
                const errObj = await res.json().catch(() => null)
                const errorMsg =
                    typeof errObj?.error === 'string' && errObj.error.trim()
                        ? errObj.error
                        : `Unable to complete the request (HTTP ${res.status}).`
                setMessages((prev) => [
                    ...prev,
                    {
                        id: makeMessageId(),
                        role: 'assistant',
                        content: errorMsg,
                        timestamp: new Date().toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                        }),
                        isError: true,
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
                    timestamp: new Date().toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                    }),
                    isError: true,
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
            showToast('Voice input is not supported in this browser')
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
                showToast('Microphone access denied')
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
        <Window strong className="flex h-full w-full p-0 overflow-hidden text-[var(--hv-text)] relative">
            {/* Left Context Sidebar */}
            {showLeftSidebar && (
                <aside className="hidden lg:flex w-[280px] flex-col border-r border-[var(--hv-line)] bg-[var(--hv-card)] shrink-0 h-full">
                    <div className="p-4 border-b border-[var(--hv-line)] flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                            <Activity className="w-4 h-4 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                            <span className="text-xs font-semibold text-[var(--hv-text)]">Your Context</span>
                        </div>
                        <span className="text-[11px] text-[var(--hv-accent-ink)] font-medium">
                            {isContextLoading ? 'Loading...' : 'Synced'}
                        </span>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
                        {isContextLoading ? (
                            <LoadingSkeleton rows={2} />
                        ) : contextError ? (
                            <ErrorState message={contextError} onRetry={loadUserContext} />
                        ) : (
                            <>
                                {/* Latest Subjective Scores */}
                                <div className="p-3.5 rounded-2xl bg-[var(--hv-card)] border border-[var(--hv-line)] space-y-2">
                                    <span className="text-[11px] font-semibold text-[var(--hv-mute)] block">
                                        Latest Check-in
                                    </span>
                                    {latestScore ? (
                                        <div className="grid grid-cols-3 gap-2 text-center pt-1">
                                            <div>
                                                <span className="text-[10px] text-[var(--hv-mute)] block">
                                                    Energy
                                                </span>
                                                <span className="text-sm font-bold text-[var(--hv-accent-warm)] tabular-nums">
                                                    {latestScore.energy_score ?? '—'}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-[10px] text-[var(--hv-mute)] block">
                                                    Focus
                                                </span>
                                                <span className="text-sm font-bold text-[var(--hv-accent-ink)] tabular-nums">
                                                    {latestScore.focus_score ?? '—'}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-[10px] text-[var(--hv-mute)] block">
                                                    Sleep
                                                </span>
                                                <span className="text-sm font-bold text-[var(--hv-text)] tabular-nums">
                                                    {latestScore.sleep_score ?? '—'}
                                                </span>
                                            </div>
                                        </div>
                                    ) : (
                                        <p className="text-xs text-[var(--hv-mute)]">
                                            No check-ins logged yet.
                                        </p>
                                    )}
                                </div>

                                {/* Active Supplement Stack */}
                                <div className="space-y-2">
                                    <div className="flex justify-between items-center text-[var(--hv-mute)] text-[11px] font-semibold">
                                        <span>Active Stack ({userContext.stack.length})</span>
                                        <Pill className="w-3.5 h-3.5 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                                    </div>
                                    <div className="space-y-1.5">
                                        {userContext.stack.length === 0 ? (
                                            <div className="p-3 rounded-2xl bg-[var(--hv-card)] border border-[var(--hv-line)] text-[var(--hv-mute)] text-xs">
                                                No supplements logged yet.
                                            </div>
                                        ) : (
                                            userContext.stack.map((supp, idx) => (
                                                <div
                                                    key={idx}
                                                    className="p-2.5 rounded-2xl bg-[var(--hv-card)] border border-[var(--hv-line)] flex items-center justify-between text-[var(--hv-text)] text-xs font-medium"
                                                >
                                                    <span className="truncate max-w-[180px]">{supp}</span>
                                                    <span className="w-1.5 h-1.5 rounded-full bg-[#3cc4b4] shrink-0" />
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>

                                {/* Recent Biomarkers */}
                                <div className="space-y-2">
                                    <div className="flex justify-between items-center text-[var(--hv-mute)] text-[11px] font-semibold">
                                        <span>Recent Biomarkers</span>
                                        <FlaskConical className="w-3.5 h-3.5 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                                    </div>
                                    <div className="space-y-1.5">
                                        {userContext.biomarkers.length === 0 ? (
                                            <div className="p-3 bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-2xl text-[var(--hv-mute)] text-xs">
                                                No biomarkers logged yet.
                                            </div>
                                        ) : (
                                            userContext.biomarkers.map((b, idx) => (
                                                <div
                                                    key={idx}
                                                    className="p-2.5 rounded-2xl bg-[var(--hv-card)] border border-[var(--hv-line)] flex justify-between items-center gap-2"
                                                >
                                                    <span className="text-[var(--hv-text)] truncate max-w-[130px]">
                                                        {b?.name || 'Marker'}
                                                    </span>
                                                    <span className="text-[var(--hv-accent-ink)] font-semibold shrink-0 tabular-nums">
                                                        {b?.value ?? '—'} {b?.unit || ''}
                                                    </span>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>

                                {/* Genotypes */}
                                <div className="space-y-2">
                                    <div className="flex justify-between items-center text-[var(--hv-mute)] text-[11px] font-semibold">
                                        <span>Genotypes</span>
                                        <Dna className="w-3.5 h-3.5 text-[var(--hv-accent-warm)]" aria-hidden="true" />
                                    </div>
                                    {userContext.genotypes.length === 0 ? (
                                        <div className="p-3 bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-2xl text-[var(--hv-mute)] text-xs">
                                            No DNA markers logged.
                                        </div>
                                    ) : (
                                        <div className="space-y-1.5">
                                            {userContext.genotypes.map((g, idx) => (
                                                <div
                                                    key={idx}
                                                    className="p-2.5 rounded-2xl bg-[var(--hv-card)] border border-[var(--hv-line)] flex justify-between items-center gap-2"
                                                >
                                                    <span className="text-[var(--hv-text)] font-medium truncate">
                                                        {g?.marker_name || 'Marker'}
                                                    </span>
                                                    <span className="text-[11px] text-[var(--hv-accent-warm)] font-medium shrink-0">
                                                        {g?.status || '—'}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </>
                        )}
                    </div>

                    <div className="p-3.5 border-t border-[var(--hv-line)] bg-[var(--hv-card)] text-[11px] text-[var(--hv-mute)] leading-relaxed">
                        Educational supplement guidance only.{' '}
                        <Link
                            href="/disclaimer"
                            className="text-[var(--hv-accent-warm)] underline underline-offset-4 font-semibold"
                        >
                            Medical disclaimer
                        </Link>
                    </div>
                </aside>
            )}

            {/* Main Chat Column */}
            <div className="flex-1 flex flex-col h-full min-w-0 relative overflow-hidden">
                <header className="h-14 sm:h-16 px-3 sm:px-6 border-b border-[var(--hv-line)] flex items-center justify-between shrink-0 gap-2">
                    <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
                        <Link
                            href="/dashboard"
                            className="p-2 rounded-full bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] text-[var(--hv-text)] hover:border-[var(--hv-accent-ink)] shrink-0"
                            aria-label="Back to dashboard"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <button
                            type="button"
                            onClick={() => setShowLeftSidebar(!showLeftSidebar)}
                            className="hidden lg:flex w-8 h-8 rounded-full bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] hover:border-[var(--hv-accent-ink)] items-center justify-center text-[var(--hv-text)] cursor-pointer shrink-0"
                            title="Toggle Context Sidebar"
                            aria-label="Toggle Context Sidebar"
                        >
                            <Sliders className="w-4 h-4" />
                        </button>

                        <div className="w-9 h-9 rounded-full bg-[image:var(--hv-grad)] flex items-center justify-center shrink-0 text-[var(--hv-ink-grad)]">
                            <Bot className="w-5 h-5" aria-hidden="true" />
                        </div>

                        <div className="min-w-0">
                            <h1 className="text-sm font-semibold text-[var(--hv-text)] truncate">Stack Coach</h1>
                            <p className="text-[11px] text-[var(--hv-mute)] truncate">
                                Supplement &amp; routine assistant
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center space-x-2 shrink-0">
                        <Link
                            href="/disclaimer"
                            className="hidden sm:inline text-xs font-medium text-[var(--hv-accent-warm)] hover:text-[var(--hv-text)] underline underline-offset-4 mr-1"
                        >
                            Disclaimer
                        </Link>
                        <button
                            type="button"
                            onClick={startVoiceRecognition}
                            className={cn(
                                'px-3 py-1.5 rounded-full border text-xs font-semibold flex items-center space-x-1.5 cursor-pointer transition-colors',
                                isVoiceOpen || isSpeaking
                                    ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)] border-[var(--hv-btn-bg)]'
                                    : 'bg-[var(--hv-pill-bg)] border-[var(--hv-pill-border)] hover:border-[var(--hv-accent-ink)] text-[var(--hv-text)]'
                            )}
                        >
                            <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{isSpeaking ? 'Speaking...' : 'Voice'}</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setMessages([])}
                            className="w-8 h-8 rounded-full bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] hover:border-[var(--hv-accent-ink)] flex items-center justify-center text-[var(--hv-text)] cursor-pointer"
                            title="Clear Chat"
                            aria-label="Clear chat"
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </header>

                {/* Messages Feed */}
                <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
                    {messages.length === 0 && (
                        <div className="max-w-3xl mx-auto py-4 sm:py-6 space-y-6">
                            <div className="flex flex-col items-center text-center space-y-3">
                                <div className="w-14 h-14 rounded-full bg-[image:var(--hv-grad)] flex items-center justify-center text-[var(--hv-ink-grad)]">
                                    <Bot className="w-7 h-7" aria-hidden="true" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-semibold text-[var(--hv-text)]">
                                        Supplement Stack Coach
                                    </h2>
                                    <p className="text-xs text-[var(--hv-mute)] max-w-md mt-1 leading-relaxed">
                                        Ask questions about supplement timing, interactions, label doses, or how your logged stack aligns with your goals.{' '}
                                        <Link
                                            href="/disclaimer"
                                            className="text-[var(--hv-accent-warm)] underline underline-offset-4"
                                        >
                                            Medical disclaimer
                                        </Link>
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <span className="text-xs font-semibold text-[var(--hv-mute)] block text-center">
                                    Suggested Prompts
                                </span>

                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                    {SUGGESTED_PROMPT_CHIPS.map((chip, idx) => {
                                        const ChipIcon = chip.icon
                                        return (
                                            <button
                                                type="button"
                                                key={idx}
                                                onClick={() => sendMessage(chip.prompt)}
                                                className="p-3.5 rounded-2xl bg-[var(--hv-card)] border border-[var(--hv-line)] hover:border-[var(--hv-accent-ink)] hover:bg-[var(--hv-pill-bg)] transition-colors text-left group flex flex-col justify-between space-y-3 cursor-pointer"
                                            >
                                                <div className="w-7 h-7 rounded-xl bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] flex items-center justify-center text-[var(--hv-accent-ink)]">
                                                    <ChipIcon className="w-3.5 h-3.5" aria-hidden="true" />
                                                </div>
                                                <div>
                                                    <span className="text-xs font-semibold text-[var(--hv-text)] block">
                                                        {chip.label}
                                                    </span>
                                                    <span className="text-[11px] text-[var(--hv-mute)] block mt-0.5 line-clamp-2">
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
                            <div className="flex items-center space-x-2 text-[11px] text-[var(--hv-mute)] px-1">
                                <span>
                                    {msg.role === 'user' ? userContext.profileName : 'Stack Coach'}
                                </span>
                                <span>&bull;</span>
                                <span>{msg.timestamp}</span>
                            </div>

                            <div
                                className={cn(
                                    'rounded-2xl p-4 sm:p-5',
                                    msg.role === 'user'
                                        ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)] rounded-tr-sm max-w-[85%]'
                                        : msg.isError
                                        ? 'bg-[var(--destructive)]/15 border border-[var(--destructive)]/35 text-[var(--destructive-text)] rounded-tl-sm w-full'
                                        : 'bg-[var(--hv-card)] border border-[var(--hv-line)] text-[var(--hv-text)] rounded-tl-sm w-full'
                                )}
                            >
                                {msg.role === 'user' ? (
                                    <p className="text-xs font-medium leading-relaxed whitespace-pre-wrap">
                                        {msg.content}
                                    </p>
                                ) : (
                                    <div className="space-y-4 text-xs leading-relaxed">
                                        <ReactMarkdown
                                            components={{
                                                h1: (props) => (
                                                    <h1
                                                        className="text-sm font-bold text-[var(--hv-text)] mt-4 mb-2 border-b border-[var(--hv-line)] pb-1"
                                                        {...props}
                                                    />
                                                ),
                                                h2: (props) => (
                                                    <h2
                                                        className="text-xs font-bold text-[var(--hv-text)] mt-3 mb-1.5"
                                                        {...props}
                                                    />
                                                ),
                                                h3: (props) => (
                                                    <h3
                                                        className="text-xs font-semibold text-[var(--hv-accent-ink)] mt-2 mb-1"
                                                        {...props}
                                                    />
                                                ),
                                                p: (props) => (
                                                    <p
                                                        className="leading-relaxed my-1.5"
                                                        {...props}
                                                    />
                                                ),
                                                ul: (props) => (
                                                    <ul
                                                        className="list-disc list-inside space-y-1 my-2 pl-2"
                                                        {...props}
                                                    />
                                                ),
                                                ol: (props) => (
                                                    <ol
                                                        className="list-decimal list-inside space-y-1 my-2 pl-2"
                                                        {...props}
                                                    />
                                                ),
                                                li: (props) => <li className="my-0.5" {...props} />,
                                                strong: (props) => (
                                                    <strong className="font-semibold text-[var(--hv-accent-warm)]" {...props} />
                                                ),
                                                blockquote: (props) => (
                                                    <blockquote
                                                        className="border-l-2 border-[var(--hv-accent-ink)] pl-3 italic text-[var(--hv-mute)] bg-[var(--hv-card)] py-1.5 rounded-r-xl my-2"
                                                        {...props}
                                                    />
                                                ),
                                                code: (props) => (
                                                    <code
                                                        className="bg-[var(--hv-pill-bg)] px-1.5 py-0.5 rounded border border-[var(--hv-pill-border)] text-[var(--hv-accent-warm)] font-mono text-[11px]"
                                                        {...props}
                                                    />
                                                ),
                                            }}
                                        >
                                            {msg.content}
                                        </ReactMarkdown>

                                        {msg.content && !msg.isError && (
                                            <div className="pt-3 border-t border-[var(--hv-line)] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                                <div className="flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => speakText(msg.content, msg.id)}
                                                        className={cn(
                                                            'px-3 py-1.5 rounded-full border transition-colors flex items-center space-x-1.5 cursor-pointer font-medium',
                                                            currentlySpeakingId === msg.id && isSpeaking
                                                                ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)] border-[var(--hv-btn-bg)]'
                                                                : 'bg-[var(--hv-pill-bg)] border-[var(--hv-pill-border)] hover:border-[var(--hv-accent-ink)] text-[var(--hv-text)]'
                                                        )}
                                                    >
                                                        {currentlySpeakingId === msg.id && isSpeaking ? (
                                                            <VolumeX className="w-3.5 h-3.5" />
                                                        ) : (
                                                            <Volume2 className="w-3.5 h-3.5 text-[var(--hv-accent-ink)]" />
                                                        )}
                                                        <span>
                                                            {currentlySpeakingId === msg.id && isSpeaking
                                                                ? 'Stop'
                                                                : 'Read aloud'}
                                                        </span>
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => copyResponse(msg.content)}
                                                        className="px-3 py-1.5 rounded-full bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] hover:border-[var(--hv-accent-ink)] text-[var(--hv-text)] flex items-center space-x-1.5 cursor-pointer font-medium"
                                                    >
                                                        <Copy className="w-3.5 h-3.5 text-[var(--hv-accent-ink)]" />
                                                        <span>Copy</span>
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setInput(
                                                                'Explain the practical timing and product-label guidance for this.'
                                                            )
                                                        }
                                                        className="px-3 py-1.5 rounded-full bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] hover:border-[var(--hv-accent-ink)] text-[var(--hv-text)] flex items-center space-x-1.5 cursor-pointer font-medium"
                                                    >
                                                        <Brain className="w-3.5 h-3.5 text-[var(--hv-accent-warm)]" />
                                                        <span>Follow-up</span>
                                                    </button>
                                                </div>
                                                <Link
                                                    href="/disclaimer"
                                                    className="text-[11px] font-medium text-[var(--hv-mute)] hover:text-[var(--hv-accent-warm)] underline underline-offset-4"
                                                >
                                                    Medical disclaimer
                                                </Link>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}

                    {isLoading && (
                        <div className="max-w-4xl mx-auto p-4 rounded-2xl bg-[var(--hv-card)] border border-[var(--hv-line)] flex items-center space-x-3 text-xs">
                            <RefreshCw className="w-4 h-4 text-[var(--hv-accent-ink)] animate-spin shrink-0" />
                            <p className="text-[var(--hv-text)] font-medium">{THINKING_STEPS[thinkingStep]}</p>
                        </div>
                    )}
                </div>

                {/* Input Bar */}
                <div className="p-3 sm:p-4 border-t border-[var(--hv-line)] shrink-0">
                    <div className="max-w-4xl mx-auto">
                        <div className="p-2 rounded-[24px] bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] focus-within:border-[var(--hv-accent-ink)] focus-within:ring-2 focus-within:ring-[var(--hv-accent-ink)]/25 space-y-1.5">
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
                                className="w-full bg-transparent text-xs text-[var(--hv-text)] placeholder:text-[var(--hv-mute)] focus:outline-none resize-none min-h-[40px] max-h-[120px] px-2.5 py-1"
                                rows={2}
                            />

                            <div className="flex items-center justify-between border-t border-[var(--hv-line)] pt-1.5 px-1">
                                <button
                                    type="button"
                                    onClick={startVoiceRecognition}
                                    className={cn(
                                        'p-1.5 rounded-full transition-colors cursor-pointer',
                                        isVoiceOpen
                                            ? 'bg-[image:var(--hv-grad)] text-[var(--hv-ink-grad)]'
                                            : 'text-[var(--hv-mute)] hover:text-[var(--hv-text)]'
                                    )}
                                    title="Voice input"
                                    aria-label="Voice input"
                                >
                                    <Mic className="w-4 h-4" />
                                </button>

                                <div className="flex items-center space-x-3 text-xs text-[var(--hv-mute)]">
                                    <span className="tabular-nums">{input.length} / 2000</span>
                                    <button
                                        type="button"
                                        onClick={() => sendMessage()}
                                        disabled={!input.trim() || isLoading}
                                        className="h-9 px-4 bg-[var(--hv-btn-bg)] hover:opacity-90 text-[var(--hv-btn-ink)] rounded-full font-semibold text-xs disabled:opacity-40 disabled:pointer-events-none flex items-center space-x-1.5 cursor-pointer transition-opacity"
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
                <div className="fixed inset-0 bg-[#1b1d19]/65 z-50 flex items-center justify-center p-4">
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Voice input"
                        className="hv-glass hv-strong max-w-md w-full p-7 rounded-[28px] text-center space-y-5 relative text-[var(--hv-text)]"
                    >
                        <button
                            type="button"
                            onClick={cancelVoice}
                            className="absolute right-4 top-4 text-[var(--hv-mute)] hover:text-[var(--hv-text)] p-1 rounded-full cursor-pointer"
                            aria-label="Close voice input"
                        >
                            <X className="w-4 h-4" />
                        </button>

                        <div className="space-y-1">
                            <span className="text-xs font-semibold text-[var(--hv-accent-ink)] block">
                                Voice Input
                            </span>
                            <h3 className="text-sm font-bold text-[var(--hv-text)]">
                                {voiceState === 'listening'
                                    ? 'Listening...'
                                    : voiceState === 'transcribing'
                                    ? 'Transcribing...'
                                    : 'Ready'}
                            </h3>
                        </div>

                        <div className="p-4 rounded-2xl bg-[var(--hv-card)] border border-[var(--hv-line)] text-left space-y-1 min-h-[72px]">
                            <span className="text-[11px] text-[var(--hv-mute)] block">Transcript</span>
                            <p className="text-xs text-[var(--hv-text)] leading-relaxed">
                                {liveTranscript || input || 'Speak into your microphone...'}
                            </p>
                        </div>

                        <div className="flex space-x-3 text-xs font-semibold">
                            <button
                                type="button"
                                onClick={cancelVoice}
                                className="flex-1 h-10 border border-[var(--hv-pill-border)] bg-[var(--hv-pill-bg)] hover:border-[var(--hv-accent-ink)] text-[var(--hv-text)] rounded-full cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={stopVoiceAndSend}
                                className="flex-1 h-10 bg-[var(--hv-btn-bg)] hover:opacity-90 text-[var(--hv-btn-ink)] rounded-full cursor-pointer"
                            >
                                Send
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </Window>
    )
}
