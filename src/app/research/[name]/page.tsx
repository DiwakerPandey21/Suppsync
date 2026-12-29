'use client'

import { useState, useEffect, useCallback } from 'react'
import { useParams } from 'next/navigation'
import { BookOpen, Loader2, ArrowLeft, Beaker, AlertCircle, Clock, FlaskConical } from 'lucide-react'
import Link from 'next/link'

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

            if (res.status === 401) {
                setErrorMsg('Please sign in to view AI-generated supplement research summaries.')
                return
            }

            if (!res.ok) {
                setErrorMsg('Unable to load research summary right now. Please try again later.')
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
            setErrorMsg('Could not load research summary.')
        } finally {
            setIsLoading(false)
        }
    }, [name])

    useEffect(() => {
        fetchResearch()
    }, [fetchResearch])

    if (isLoading) {
        return (
            <div className="flex min-h-screen items-center justify-center flex-col">
                <Loader2 className="w-8 h-8 animate-spin text-[#2D4B3A] mb-3" />
                <p className="text-sm text-[#4A5D4D]">Loading reference for {name}...</p>
            </div>
        )
    }

    if (!data) {
        return (
            <div className="flex min-h-screen flex-col pt-8 pb-32 max-w-2xl mx-auto w-full">
                <Link
                    href="/library"
                    className="text-[#4A5D4D] text-sm flex items-center mb-6 hover:text-[#2D4B3A] font-medium w-fit"
                >
                    <ArrowLeft className="w-4 h-4 mr-1" /> Back to Library
                </Link>
                <div className="p-6 rounded-2xl bg-[#FCF9F2] border border-[#2D4B3A]/15 space-y-3 shadow-[0_6px_24px_rgba(45, 75, 58,0.06)]">
                    <h1 className="text-xl font-bold text-[#2D4B3A]">{name}</h1>
                    <p className="text-sm text-[#4A5D4D]">
                        {errorMsg || 'Research summary is unavailable right now.'}
                    </p>
                    <div className="pt-2">
                        <Link
                            href="/login"
                            className="inline-block px-4 py-2 rounded-xl bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] text-xs font-semibold"
                        >
                            Sign In
                        </Link>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className="flex min-h-screen flex-col pt-8 pb-32 max-w-2xl mx-auto w-full">
            <Link
                href="/library"
                className="text-[#4A5D4D] text-sm flex items-center mb-4 hover:text-[#2D4B3A] font-medium w-fit"
            >
                <ArrowLeft className="w-4 h-4 mr-1" /> Back to Library
            </Link>

            <div className="flex items-center space-x-2.5 mb-1">
                <div className="w-9 h-9 rounded-xl bg-[#E4EBE0] border border-[#445642]/25 flex items-center justify-center shrink-0">
                    <BookOpen className="w-4 h-4 text-[#445642]" />
                </div>
                <h1 className="text-2xl font-bold text-[#2D4B3A] tracking-tight">{name}</h1>
            </div>
            <p className="text-xs text-[#4A5D4D] mb-6">Reference Summary (educational only)</p>

            <div className="bg-[#FCF9F2] border border-[#2D4B3A]/15 rounded-2xl p-5 mb-4 shadow-[0_4px_16px_rgba(45, 75, 58,0.05)]">
                <p className="text-sm text-[#2D4B3A] leading-relaxed">{data.overview}</p>
            </div>

            <div className="bg-[#E4EBE0]/70 border border-[#445642]/25 rounded-2xl p-5 mb-4">
                <h2 className="text-sm font-semibold text-[#445642] flex items-center mb-3">
                    <Beaker className="w-4 h-4 mr-2" /> Potential Benefits
                </h2>
                <ul className="space-y-2">
                    {data.benefits.map((b, i) => (
                        <li key={i} className="text-xs text-[#2D4B3A] flex items-start">
                            <span className="text-[#445642] mr-2 mt-0.5 font-bold">&bull;</span> {b}
                        </li>
                    ))}
                </ul>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                <div className="bg-[#FCF9F2] border border-[#2D4B3A]/15 rounded-2xl p-4">
                    <h2 className="text-xs font-semibold text-[#2D4B3A] flex items-center mb-2">
                        <FlaskConical className="w-3.5 h-3.5 mr-1.5 text-[#445642]" /> Dosage
                    </h2>
                    <p className="text-xs text-[#4A5D4D] leading-relaxed">{data.dosage}</p>
                </div>
                <div className="bg-[#EFE2D6]/75 border border-[#2D4B3A]/15 rounded-2xl p-4">
                    <h2 className="text-xs font-semibold text-[#2D4B3A] flex items-center mb-2">
                        <Clock className="w-3.5 h-3.5 mr-1.5 text-[#7D2A1B]" /> Timing
                    </h2>
                    <p className="text-xs text-[#2D4B3A] leading-relaxed">{data.timing}</p>
                </div>
            </div>

            <div className="bg-[#FCF9F2] border border-[#9A3422]/30 rounded-2xl p-5 mb-4">
                <h2 className="text-sm font-semibold text-[#7D2A1B] flex items-center mb-3">
                    <AlertCircle className="w-4 h-4 mr-2" /> Side Effects
                </h2>
                <ul className="space-y-2">
                    {data.side_effects.map((s, i) => (
                        <li key={i} className="text-xs text-[#2D4B3A] flex items-start">
                            <span className="text-[#7D2A1B] mr-2 mt-0.5 font-bold">&bull;</span> {s}
                        </li>
                    ))}
                </ul>
            </div>

            <div className="bg-[#D5DFCE]/35 border border-[#2D4B3A]/20 rounded-2xl p-5">
                <h2 className="text-sm font-semibold text-[#2D4B3A] mb-3">Known Interactions</h2>
                <ul className="space-y-2">
                    {data.interactions.map((inter, i) => (
                        <li key={i} className="text-xs text-[#1A2E23] flex items-start">
                            <span className="text-[#2D4B3A] mr-2 mt-0.5 font-bold">&bull;</span> {inter}
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    )
}
