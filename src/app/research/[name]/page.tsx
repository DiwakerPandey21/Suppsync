'use client'

import { useState, useEffect, useCallback } from 'react'
import { useParams } from 'next/navigation'
import { BookOpen, Loader2, ArrowLeft, Beaker, AlertCircle, Clock, FlaskConical, ShieldAlert } from 'lucide-react'
import Link from 'next/link'
import { Card, Window } from '@/components/haven/haven-controls'

type ResearchData = {
    overview: string
    benefits: string[]
    dosage: string
    timing: string
    side_effects: string[]
    interactions: string[]
}

function safeDecodeParam(value: string | string[] | undefined): string {
    const raw = Array.isArray(value) ? value[0] : value
    if (!raw) return 'Supplement'
    try {
        return decodeURIComponent(raw)
    } catch {
        return raw
    }
}

export default function ResearchPage() {
    const params = useParams()
    const name = safeDecodeParam(params?.name)
    const [data, setData] = useState<ResearchData | null>(null)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [isLoading, setIsLoading] = useState(true)

    const fetchResearch = useCallback(async () => {
        setErrorMsg(null)
        const prompt = `Provide a concise, evidence-informed supplement reference summary for "${name}".

Respond with ONLY a JSON object (no markdown, no backticks):
{
  "overview": "2-3 sentence overview of what this supplement is and its primary use",
  "benefits": ["benefit 1", "benefit 2", "benefit 3", "benefit 4"],
  "dosage": "typical dosage range with specifics",
  "timing": "when to take it and with what (e.g. with food, on empty stomach)",
  "side_effects": ["side effect 1", "side effect 2", "side effect 3"],
  "interactions": ["interaction 1", "interaction 2"]
}`

        try {
            const res = await fetch('/api/gemini', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt }),
            })

            if (!res.ok) {
                const errData = await res.json().catch(() => null)
                if (typeof errData?.error === 'string' && errData.error.trim()) {
                    setErrorMsg(errData.error)
                } else if (res.status === 401) {
                    setErrorMsg('Please sign in to view AI-generated supplement research summaries.')
                } else {
                    setErrorMsg(`Unable to load research summary right now (HTTP ${res.status}).`)
                }
                return
            }

            const result = await res.json()
            let raw = result?.response
            if (typeof raw === 'string') {
                raw = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
                const parsed = JSON.parse(raw) as Partial<ResearchData>
                if (
                    typeof parsed.overview === 'string' &&
                    Array.isArray(parsed.benefits) &&
                    typeof parsed.dosage === 'string' &&
                    typeof parsed.timing === 'string' &&
                    Array.isArray(parsed.side_effects) &&
                    Array.isArray(parsed.interactions)
                ) {
                    setData(parsed as ResearchData)
                } else {
                    setErrorMsg('Received an unexpected format while loading research details.')
                }
            }
        } catch (err) {
            console.error('Research error:', err)
            setErrorMsg(
                err instanceof Error && err.message
                    ? err.message
                    : 'Could not load research summary.'
            )
        } finally {
            setIsLoading(false)
        }
    }, [name])

    useEffect(() => {
        fetchResearch()
    }, [fetchResearch])

    if (isLoading) {
        return (
            <Window strong>
                <div className="flex min-h-[45vh] items-center justify-center flex-col gap-3 py-10 text-[var(--hv-text)]">
                    <Loader2 className="w-8 h-8 animate-spin text-[var(--hv-accent-ink)]" aria-hidden="true" />
                    <p className="text-sm text-[var(--hv-mute)]">Loading reference for {name}...</p>
                </div>
            </Window>
        )
    }

    if (!data) {
        return (
            <Window strong>
                <div className="max-w-2xl mx-auto px-1 sm:px-3 py-6 space-y-5 text-[var(--hv-text)]">
                    <Link
                        href="/library"
                        className="text-[var(--hv-mute)] text-sm inline-flex items-center gap-1.5 hover:text-[var(--hv-accent-warm)] font-medium transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                        <span>Back to Library</span>
                    </Link>

                    <Card className="p-6 space-y-4">
                        <h1 className="text-xl font-bold text-[var(--hv-text)]">{name}</h1>
                        <p role="alert" className="text-sm text-[var(--hv-mute)]">
                            {errorMsg || 'Research summary is unavailable right now.'}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                            <Link
                                href="/login"
                                className="inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-[var(--hv-btn-bg)] hover:opacity-90 text-[var(--hv-btn-ink)] text-xs font-semibold transition-opacity"
                            >
                                Sign in
                            </Link>
                            <Link
                                href="/disclaimer"
                                className="text-xs font-medium text-[var(--hv-accent-ink)] hover:text-[var(--hv-accent-warm)] underline underline-offset-2"
                            >
                                Medical disclaimer
                            </Link>
                        </div>
                    </Card>
                </div>
            </Window>
        )
    }

    return (
        <Window strong>
            <div className="max-w-2xl mx-auto px-1 sm:px-3 py-6 space-y-4 text-[var(--hv-text)]">
                <Link
                    href="/library"
                    className="text-[var(--hv-mute)] text-sm inline-flex items-center gap-1.5 hover:text-[var(--hv-accent-warm)] font-medium transition-colors"
                >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Back to Library</span>
                </Link>

                <div className="flex items-center gap-3 pt-1">
                    <div className="w-10 h-10 rounded-full bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] flex items-center justify-center shrink-0">
                        <BookOpen className="w-4 h-4 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-[var(--hv-text)] tracking-tight">{name}</h1>
                        <p className="text-xs text-[var(--hv-mute)]">
                            Reference summary (educational only) &middot;{' '}
                            <Link
                                href="/disclaimer"
                                className="text-[var(--hv-accent-ink)] hover:text-[var(--hv-accent-warm)] underline underline-offset-2"
                            >
                                Medical disclaimer
                            </Link>
                        </p>
                    </div>
                </div>

                <Card index={0} className="space-y-3 border-[var(--hv-pill-border)] bg-[var(--hv-card)]">
                    <div className="flex items-start gap-2.5 text-xs text-[var(--hv-text)]">
                        <ShieldAlert className="w-4 h-4 text-[var(--hv-accent-warm)] shrink-0 mt-0.5" aria-hidden="true" />
                        <p className="leading-relaxed">
                            AI-generated summaries are for informational tracking only and are not medical advice. Consult a doctor or pharmacist for dosing, medications, conditions, or pregnancy.{' '}
                            <Link
                                href="/disclaimer"
                                className="font-semibold text-[var(--hv-accent-ink)] hover:text-[var(--hv-accent-warm)] underline underline-offset-2"
                            >
                                Read full disclaimer
                            </Link>
                        </p>
                    </div>
                </Card>

                <Card index={1}>
                    <p className="text-sm text-[var(--hv-text)] leading-relaxed">{data.overview}</p>
                </Card>

                <Card index={2}>
                    <h2 className="text-sm font-semibold text-[var(--hv-accent-ink)] flex items-center mb-3">
                        <Beaker className="w-4 h-4 mr-2" aria-hidden="true" /> Potential Benefits
                    </h2>
                    <ul className="space-y-2">
                        {data.benefits.map((b, i) => (
                            <li key={i} className="text-xs text-[var(--hv-text)] flex items-start">
                                <span className="text-[var(--hv-accent-ink)] mr-2 mt-0.5 font-bold">&bull;</span> {b}
                            </li>
                        ))}
                    </ul>
                </Card>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Card index={3}>
                        <h2 className="text-xs font-semibold text-[var(--hv-text)] flex items-center mb-2">
                            <FlaskConical className="w-3.5 h-3.5 mr-1.5 text-[var(--hv-accent-ink)]" aria-hidden="true" /> Dosage
                        </h2>
                        <p className="text-xs text-[var(--hv-mute)] leading-relaxed">{data.dosage}</p>
                    </Card>
                    <Card index={4}>
                        <h2 className="text-xs font-semibold text-[var(--hv-text)] flex items-center mb-2">
                            <Clock className="w-3.5 h-3.5 mr-1.5 text-[var(--hv-accent-warm)]" aria-hidden="true" /> Timing
                        </h2>
                        <p className="text-xs text-[var(--hv-mute)] leading-relaxed">{data.timing}</p>
                    </Card>
                </div>

                <Card index={5} className="border-[var(--destructive)]/35 bg-[var(--destructive)]/15">
                    <h2 className="text-sm font-semibold text-[var(--destructive-text)] flex items-center mb-3">
                        <AlertCircle className="w-4 h-4 mr-2" aria-hidden="true" /> Side Effects
                    </h2>
                    <ul className="space-y-2">
                        {data.side_effects.map((s, i) => (
                            <li key={i} className="text-xs text-[var(--hv-text)] flex items-start">
                                <span className="text-[var(--destructive-text)] mr-2 mt-0.5 font-bold">&bull;</span> {s}
                            </li>
                        ))}
                    </ul>
                </Card>

                <Card index={6}>
                    <h2 className="text-sm font-semibold text-[var(--hv-text)] mb-3">Known Interactions</h2>
                    <ul className="space-y-2">
                        {data.interactions.map((inter, i) => (
                            <li key={i} className="text-xs text-[var(--hv-text)] flex items-start">
                                <span className="text-[var(--hv-accent-ink)] mr-2 mt-0.5 font-bold">&bull;</span> {inter}
                            </li>
                        ))}
                    </ul>
                </Card>
            </div>
        </Window>
    )
}
