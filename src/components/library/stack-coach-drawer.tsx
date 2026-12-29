'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Brain, Loader2, Send, Sparkles, X } from 'lucide-react'
import { cn } from '@/lib/utils'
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
        setChatMessages((prev) => [...prev, userMsg])
        if (!presetText) setChatInput('')
        setIsThinking(true)

        const prevMessages = chatMessages
            .filter((_, idx) => idx !== 0)
            .map((m) => ({
                role: m.sender === 'user' ? 'user' : 'assistant',
                content: m.text,
            }))

        const payload = {
            messages: [...prevMessages, { role: 'user', content: text }],
            context: {
                supplements: supplements.map((s) => ({ name: s.name })),
                recentScores: recentScores.slice(0, 1),
            },
        }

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
            } else {
                setChatMessages((prev) => [
                    ...prev,
                    {
                        sender: 'ai',
                        text: 'Unable to generate a response right now. Please try again.',
                    },
                ])
            }
        } catch (err) {
            console.error('Error talking to chat API:', err)
            setChatMessages((prev) => [
                ...prev,
                { sender: 'ai', text: 'Network connection issue. Please try again.' },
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
                className="hv-glass hv-strong w-full max-w-md h-full border-l border-white/22 shadow-2xl flex flex-col text-white"
            >
                {/* Drawer Header */}
                <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/14 bg-white/[0.04] shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#3cc4b4]/20 border border-[#7ee8d0]/30 text-[#7ee8d0]">
                            <Brain className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-sm font-semibold text-white leading-tight">
                                Stack Coach
                            </h2>
                            <p className="text-[11px] text-white/80 truncate">
                                Context: {supplements.length} supplement{supplements.length === 1 ? '' : 's'}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close Stack Coach"
                        className="p-2 rounded-full text-white/80 hover:text-white hover:bg-white/14 transition-colors cursor-pointer"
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
                                    ? 'bg-white text-[#1b1d19] ml-auto font-medium'
                                    : 'bg-white/[0.08] border border-white/14 text-white mr-auto'
                            )}
                        >
                            <p
                                className={cn(
                                    'font-semibold text-[11px] mb-1 flex items-center gap-1',
                                    msg.sender === 'user' ? 'text-[#1b1d19]/70' : 'text-[#7ee8d0]'
                                )}
                            >
                                {msg.sender === 'ai' && <Sparkles className="w-3 h-3 text-[#e3fbb0]" />}
                                <span>{msg.sender === 'user' ? 'You' : 'Coach'}</span>
                            </p>
                            <p className="whitespace-pre-wrap">{msg.text}</p>
                        </div>
                    ))}
                    {isThinking && (
                        <div className="bg-white/[0.08] border border-white/14 p-3 rounded-2xl mr-auto max-w-[140px] flex items-center space-x-2">
                            <Loader2 className="w-3.5 h-3.5 text-[#7ee8d0] animate-spin" />
                            <span className="text-[11px] font-medium text-white/80">Thinking...</span>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Suggested Prompts & Input */}
                <div className="p-4 border-t border-white/14 bg-white/[0.04] space-y-3 shrink-0">
                    <div className="flex flex-wrap gap-1.5">
                        {SUGGESTED_PROMPTS.map((prompt) => (
                            <button
                                key={prompt}
                                type="button"
                                onClick={() => handleSendChatMessage(prompt)}
                                disabled={isThinking}
                                className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-white/10 border border-white/18 text-white hover:bg-white/18 transition-colors cursor-pointer disabled:opacity-50"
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
                            className="flex-1 min-w-0 bg-white/10 border border-white/24 rounded-full px-4 py-2.5 text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-[#e3fbb0]"
                        />
                        <button
                            type="button"
                            onClick={() => void handleSendChatMessage()}
                            disabled={isThinking || !chatInput.trim()}
                            aria-label="Send message"
                            className="bg-white hover:bg-[#e3fbb0] disabled:opacity-50 text-[#1b1d19] px-4 rounded-full text-xs font-semibold transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1.5"
                        >
                            <Send className="w-3.5 h-3.5" />
                            <span>Send</span>
                        </button>
                    </div>

                    <p className="text-[11px] text-white/75 text-center">
                        Tracking help only, not medical advice.{' '}
                        <Link href="/disclaimer" className="text-[#7ee8d0] underline underline-offset-2 hover:text-[#e3fbb0]">
                            Health disclaimer
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    )
}
