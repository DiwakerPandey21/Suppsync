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

export default function ResearchPage() {
    const params = useParams()
    const name = decodeURIComponent(params.name as string)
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
            let raw = result.response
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
                <Loader2 className="w-8 h-8 animate-spin text-blue-500 mb-3" />
                <p className="text-sm text-slate-400">Loading reference for {name}...</p>
            </div>
        )
    }

    if (!data) {
        return (
            <div className="flex min-h-screen flex-col pt-8 pb-32 px-4 max-w-2xl mx-auto">
                <Link href="/library" className="text-slate-400 text-sm flex items-center mb-6 hover:text-white">
                    <ArrowLeft className="w-4 h-4 mr-1" /> Back to Library
                </Link>
                <div className="p-6 rounded-2xl bg-[#0f172a] border border-white/[0.08] space-y-3">
                    <h1 className="text-xl font-bold text-white">{name}</h1>
                    <p className="text-sm text-slate-400">
                        {errorMsg || 'Research summary is unavailable right now.'}
                    </p>
                    <div className="pt-2">
                        <Link
                            href="/login"
                            className="inline-block px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
                        >
                            Sign In
                        </Link>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className="flex min-h-screen flex-col pt-8 pb-32 px-4 max-w-2xl mx-auto">
            <Link href="/library" className="text-slate-400 text-sm flex items-center mb-4 hover:text-slate-200">
                <ArrowLeft className="w-4 h-4 mr-1" /> Back to Library
            </Link>

            <div className="flex items-center space-x-2 mb-1">
                <BookOpen className="w-5 h-5 text-emerald-400" />
                <h1 className="text-2xl font-bold text-white">{name}</h1>
            </div>
            <p className="text-xs text-slate-400 mb-6">Reference Summary (educational only)</p>

            <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-4 mb-4">
                <p className="text-sm text-slate-300 leading-relaxed">{data.overview}</p>
            </div>

            <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-2xl p-4 mb-4">
                <h2 className="text-sm font-semibold text-emerald-400 flex items-center mb-3">
                    <Beaker className="w-4 h-4 mr-2" /> Potential Benefits
                </h2>
                <ul className="space-y-2">
                    {data.benefits.map((b, i) => (
                        <li key={i} className="text-xs text-slate-300 flex items-start">
                            <span className="text-emerald-400 mr-2 mt-0.5">&bull;</span> {b}
                        </li>
                    ))}
                </ul>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                <div className="bg-blue-500/5 border border-blue-500/20 rounded-2xl p-4">
                    <h2 className="text-xs font-semibold text-blue-400 flex items-center mb-2">
                        <FlaskConical className="w-3.5 h-3.5 mr-1.5" /> Dosage
                    </h2>
                    <p className="text-xs text-slate-300 leading-relaxed">{data.dosage}</p>
                </div>
                <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-4">
                    <h2 className="text-xs font-semibold text-amber-400 flex items-center mb-2">
                        <Clock className="w-3.5 h-3.5 mr-1.5" /> Timing
                    </h2>
                    <p className="text-xs text-slate-300 leading-relaxed">{data.timing}</p>
                </div>
            </div>

            <div className="bg-red-500/5 border border-red-500/20 rounded-2xl p-4 mb-4">
                <h2 className="text-sm font-semibold text-red-400 flex items-center mb-3">
                    <AlertCircle className="w-4 h-4 mr-2" /> Side Effects
                </h2>
                <ul className="space-y-2">
                    {data.side_effects.map((s, i) => (
                        <li key={i} className="text-xs text-slate-300 flex items-start">
                            <span className="text-red-400 mr-2 mt-0.5">&bull;</span> {s}
                        </li>
                    ))}
                </ul>
            </div>

            <div className="bg-purple-500/5 border border-purple-500/20 rounded-2xl p-4">
                <h2 className="text-sm font-semibold text-purple-400 mb-3">Known Interactions</h2>
                <ul className="space-y-2">
                    {data.interactions.map((inter, i) => (
                        <li key={i} className="text-xs text-slate-300 flex items-start">
                            <span className="text-purple-400 mr-2 mt-0.5">&bull;</span> {inter}
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    )
}
