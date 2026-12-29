'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Brain, Loader2, Send, Sparkles, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { buildStackCoachPayload } from '@/lib/gemini'
import type { ScoreRow, Supplement } from '@/lib/library-helpers'

interface StackCoachDrawerProps {
    open: boolean
    onClose: () => void
    supplements: readonly Supplement[]
    recentScores: readonly ScoreRow[]
}

interface ChatMessage {
    sender: 'user' | 'ai'
    text: string
    isError?: boolean
}

const SUGGESTED_PROMPTS = [
    'Optimize Sleep',
    'Recovery Timing',
    'Focus Stack',
    'Check Interactions',
] as const

export function StackCoachDrawer({
    open,
    onClose,
    supplements,
    recentScores,
}: StackCoachDrawerProps) {
    const [chatInput, setChatInput] = useState('')
    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
        {
            sender: 'ai',
            text: 'Ask about timing, dosage spacing, or how your current supplements fit your routine.',
        },
    ])
    const [isThinking, setIsThinking] = useState(false)
    const inputRef = useRef<HTMLInputElement>(null)
    const messagesEndRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (!open) return
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault()
                onClose()
            }
        }
        window.addEventListener('keydown', handleKeyDown)
        const timer = window.setTimeout(() => {
            inputRef.current?.focus()
        }, 50)
        return () => {
            window.removeEventListener('keydown', handleKeyDown)
            window.clearTimeout(timer)
        }
    }, [open, onClose])

    useEffect(() => {
        if (open) {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
        }
    }, [chatMessages, isThinking, open])

    const handleSendChatMessage = async (presetText?: string) => {
        const text = (presetText ?? chatInput).trim()
        if (!text || isThinking) return

        const userMsg: ChatMessage = { sender: 'user', text }
        const snapshotMessages = chatMessages
        setChatMessages((prev) => [...prev, userMsg])
        if (!presetText) setChatInput('')
        setIsThinking(true)

        const payload = buildStackCoachPayload({
            chatMessages: snapshotMessages,
            userText: text,
            supplements,
            recentScores,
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

                setChatMessages((prev) => [...prev, { sender: 'ai', text: '' }])
                while (true) {
                    const { done, value } = await reader.read()
                    if (done) break
                    const chunk = decoder.decode(value, { stream: true })
                    responseText += chunk
                    setChatMessages((prev) => {
                        const newMsgs = [...prev]
                        newMsgs[newMsgs.length - 1] = { sender: 'ai', text: responseText }
                        return newMsgs
                    })
                }
                const tail = decoder.decode()
                if (tail) {
                    responseText += tail
                    setChatMessages((prev) => {
                        const newMsgs = [...prev]
                        newMsgs[newMsgs.length - 1] = { sender: 'ai', text: responseText }
                        return newMsgs
                    })
                }

                if (!responseText.trim()) {
                    setChatMessages((prev) => {
                        const newMsgs = [...prev]
                        newMsgs[newMsgs.length - 1] = {
                            sender: 'ai',
                            text: 'Stack Coach returned an empty response. Please try again.',
                            isError: true,
                        }
                        return newMsgs
                    })
                }
            } else {
                const errData = await res.json().catch(() => null)
                const errorMessage =
                    typeof errData?.error === 'string' && errData.error.trim()
                        ? errData.error
                        : `Unable to reach Stack Coach (HTTP ${res.status}).`
                setChatMessages((prev) => [
                    ...prev,
                    {
                        sender: 'ai',
                        text: errorMessage,
                        isError: true,
                    },
                ])
            }
        } catch (err) {
            console.error('Error talking to chat API:', err)
            setChatMessages((prev) => [
                ...prev,
                {
                    sender: 'ai',
                    text: 'Network connection issue. Please try again.',
                    isError: true,
                },
            ])
        } finally {
            setIsThinking(false)
        }
    }

    if (!open) return null

    return (
        <div
            className="fixed inset-0 z-50 flex justify-end bg-[#1b1d19]/60"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onClose()
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Stack Coach"
                className="hv-glass hv-strong w-full max-w-md h-full border-l border-[var(--hv-line)] shadow-2xl flex flex-col text-[var(--hv-text)]"
            >
                {/* Drawer Header */}
                <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--hv-line)] bg-[var(--hv-card)] shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] text-[var(--hv-accent-ink)]">
                            <Brain className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-sm font-semibold text-[var(--hv-text)] leading-tight">
                                Stack Coach
                            </h2>
                            <p className="text-[11px] text-[var(--hv-mute)] truncate">
                                Context: {supplements.length} supplement{supplements.length === 1 ? '' : 's'}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close Stack Coach"
                        className="p-2 rounded-full text-[var(--hv-mute)] hover:text-[var(--hv-text)] hover:bg-[var(--hv-pill-bg)] transition-colors cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-5 space-y-3 text-xs">
                    {chatMessages.map((msg, index) => (
                        <div
                            key={index}
                            className={cn(
                                'p-3.5 rounded-2xl max-w-[88%] leading-relaxed',
                                msg.sender === 'user'
                                    ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)] ml-auto font-medium'
                                    : msg.isError
                                    ? 'bg-[var(--destructive)]/15 border border-[var(--destructive)]/35 text-[var(--destructive-text)] mr-auto'
                                    : 'bg-[var(--hv-card)] border border-[var(--hv-line)] text-[var(--hv-text)] mr-auto'
                            )}
                        >
                            <p
                                className={cn(
                                    'font-semibold text-[11px] mb-1 flex items-center gap-1',
                                    msg.sender === 'user'
                                        ? 'text-[var(--hv-btn-ink)] opacity-75'
                                        : msg.isError
                                        ? 'text-[var(--destructive-text)]'
                                        : 'text-[var(--hv-accent-ink)]'
                                )}
                            >
                                {msg.sender === 'ai' && (
                                    <Sparkles className="w-3 h-3 text-[var(--hv-accent-warm)]" />
                                )}
                                <span>{msg.sender === 'user' ? 'You' : 'Coach'}</span>
                            </p>
                            <p className="whitespace-pre-wrap">{msg.text}</p>
                        </div>
                    ))}
                    {isThinking && (
                        <div className="bg-[var(--hv-card)] border border-[var(--hv-line)] p-3 rounded-2xl mr-auto max-w-[140px] flex items-center space-x-2">
                            <Loader2 className="w-3.5 h-3.5 text-[var(--hv-accent-ink)] animate-spin" />
                            <span className="text-[11px] font-medium text-[var(--hv-mute)]">
                                Thinking...
                            </span>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Suggested Prompts & Input */}
                <div className="p-4 border-t border-[var(--hv-line)] bg-[var(--hv-card)] space-y-3 shrink-0">
                    <div className="flex flex-wrap gap-1.5">
                        {SUGGESTED_PROMPTS.map((prompt) => (
                            <button
                                key={prompt}
                                type="button"
                                onClick={() => handleSendChatMessage(prompt)}
                                disabled={isThinking}
                                className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] text-[var(--hv-text)] hover:border-[var(--hv-accent-ink)] transition-colors cursor-pointer disabled:opacity-50"
                            >
                                {prompt}
                            </button>
                        ))}
                    </div>

                    <div className="flex space-x-2">
                        <input
                            ref={inputRef}
                            type="text"
                            aria-label="Ask about your stack"
                            placeholder="Ask about your stack..."
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault()
                                    void handleSendChatMessage()
                                }
                            }}
                            className="flex-1 min-w-0 bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] rounded-full px-4 py-2.5 text-xs text-[var(--hv-text)] placeholder:text-[var(--hv-mute)] focus:outline-none focus:border-[var(--hv-accent-ink)]"
                        />
                        <button
                            type="button"
                            onClick={() => void handleSendChatMessage()}
                            disabled={isThinking || !chatInput.trim()}
                            aria-label="Send message"
                            className="bg-[var(--hv-btn-bg)] hover:opacity-90 disabled:opacity-50 text-[var(--hv-btn-ink)] px-4 rounded-full text-xs font-semibold transition-opacity cursor-pointer shrink-0 inline-flex items-center gap-1.5"
                        >
                            <Send className="w-3.5 h-3.5" />
                            <span>Send</span>
                        </button>
                    </div>

                    <p className="text-[11px] text-[var(--hv-mute)] text-center">
                        Tracking help only, not medical advice.{' '}
                        <Link
                            href="/disclaimer"
                            className="text-[var(--hv-accent-ink)] underline underline-offset-2 hover:text-[var(--hv-accent-warm)]"
                        >
                            Health disclaimer
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    )
}
