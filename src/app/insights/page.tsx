'use client'

import { createClient } from '@/utils/supabase/client'
import { useEffect, useState, useCallback } from 'react'
import { Brain, TrendingUp, AlertCircle, Loader2, Activity, ArrowLeft, Lightbulb } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { GlassCard } from '@/components/dashboard/glass-card'
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    BarChart,
    Bar,
    Legend,
} from 'recharts'
import Link from 'next/link'

type Insight = {
    title: string
    body: string
    type: 'positive' | 'suggestion' | 'warning'
}

type ScoreChartPoint = {
    date: string
    Energy: number | null
    Focus: number | null
    Sleep: number | null
}

type AdherenceChartPoint = {
    date: string
    rawDate: string
    Taken: number
    Missed: number
}

export default function InsightsPage() {
    const [supabase] = useState(() => createClient())
    const [mounted, setMounted] = useState(false)
    const [insights, setInsights] = useState<Insight[]>([])
    const [isLoadingText, setIsLoadingText] = useState(false)
    const [hasGenerated, setHasGenerated] = useState(false)

    const [scoreData, setScoreData] = useState<ScoreChartPoint[]>([])
    const [adherenceData, setAdherenceData] = useState<AdherenceChartPoint[]>([])
    const [isLoadingCharts, setIsLoadingCharts] = useState(true)

    useEffect(() => {
        setMounted(true)
    }, [])

    const loadChartData = useCallback(async () => {
        setIsLoadingCharts(true)
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const daysToLoad = 14
            const dateLimit = new Date()
            dateLimit.setDate(dateLimit.getDate() - daysToLoad)
            const startStr = dateLimit.toLocaleDateString('en-CA')

            const [scoresRes, logsRes] = await Promise.all([
                supabase
                    .from('subjective_scores')
                    .select('record_date, energy_score, focus_score, sleep_score')
                    .eq('user_id', user.id)
                    .gte('record_date', startStr)
                    .order('record_date', { ascending: true }),
                supabase
                    .from('logs')
                    .select('log_date, status')
                    .eq('user_id', user.id)
                    .gte('log_date', startStr),
            ])

            if (scoresRes.data) {
                const formattedScores: ScoreChartPoint[] = scoresRes.data.map((s) => ({
                    date: new Date(s.record_date).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                    }),
                    Energy: s.energy_score,
                    Focus: s.focus_score,
                    Sleep: s.sleep_score,
                }))
                setScoreData(formattedScores)
            }

            if (logsRes.data) {
                const grouped = logsRes.data.reduce<Record<string, AdherenceChartPoint>>((acc, log) => {
                    const rawDate = log.log_date as string
                    const label = new Date(rawDate).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                    })
                    if (!acc[rawDate]) {
                        acc[rawDate] = { date: label, rawDate, Taken: 0, Missed: 0 }
                    }
                    if (log.status === 'taken') acc[rawDate].Taken += 1
                    else acc[rawDate].Missed += 1
                    return acc
                }, {})

                setAdherenceData(
                    Object.values(grouped).sort((a, b) => a.rawDate.localeCompare(b.rawDate))
                )
            }
        } catch (err) {
            console.error('Error loading insights charts:', err)
        } finally {
            setIsLoadingCharts(false)
        }
    }, [supabase])

    useEffect(() => {
        loadChartData()
    }, [loadChartData])

    const generateInsights = async () => {
        setIsLoadingText(true)
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const suppsRes = await supabase.from('supplements').select('name').eq('user_id', user.id)
            const supps = suppsRes.data || []

            const totalTaken = adherenceData.reduce((acc, d) => acc + d.Taken, 0)
            const totalSched = adherenceData.reduce((acc, d) => acc + d.Taken + d.Missed, 0)
            const percent = totalSched > 0 ? Math.round((totalTaken / totalSched) * 100) : 0

            const prompt = `Analyze this user's last 14 days of supplement tracking and provide exactly 3 insights as JSON. Each insight must have "title", "body" (1 actionable sentence), and "type" ("positive", "suggestion", or "warning").

Stack: ${supps.map((s) => s.name).join(', ') || 'None'}
Adherence: ${percent}% (${totalTaken}/${totalSched})
Scores (recent): ${JSON.stringify(scoreData.slice(-3))}

Return ONLY a valid JSON array.`

            const response = await fetch('/api/gemini', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt }),
            })

            if (response.ok) {
                const data = await response.json()
                let raw = data.response
                if (typeof raw === 'string') {
                    raw = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
                    const parsed = JSON.parse(raw)
                    if (Array.isArray(parsed)) {
                        setInsights(
                            parsed.filter(
                                (item): item is Insight =>
                                    typeof item === 'object' &&
                                    item !== null &&
                                    typeof item.title === 'string' &&
                                    typeof item.body === 'string'
                            )
                        )
                    } else {
                        setInsights([
                            {
                                title: 'Unexpected Format',
                                body: 'Could not parse summary output. Please try again.',
                                type: 'warning',
                            },
                        ])
                    }
                }
            } else {
                setInsights([
                    {
                        title: 'Request Unavailable',
                        body: 'Could not generate insights right now. Please try again later.',
                        type: 'warning',
                    },
                ])
            }
            setHasGenerated(true)
        } catch {
            setInsights([
                {
                    title: 'Generation Failed',
                    body: 'Check your connection and try again.',
                    type: 'warning',
                },
            ])
            setHasGenerated(true)
        } finally {
            setIsLoadingText(false)
        }
    }

    const getIcon = (type: string) => {
        switch (type) {
            case 'positive':
                return <TrendingUp className="w-5 h-5 text-emerald-400" />
            case 'suggestion':
                return <Lightbulb className="w-5 h-5 text-blue-400" />
            case 'warning':
                return <AlertCircle className="w-5 h-5 text-amber-400" />
            default:
                return <Lightbulb className="w-5 h-5 text-blue-400" />
        }
    }

    return (
        <div className="flex min-h-screen flex-col pt-8 pb-32 px-4 max-w-3xl mx-auto space-y-6">
            <div className="flex items-center space-x-3 mb-2">
                <Link
                    href="/dashboard"
                    className="p-2 rounded-xl bg-slate-900 border border-white/10 text-slate-400 hover:text-white"
                >
                    <ArrowLeft className="w-4 h-4" />
                </Link>
                <div>
                    <div className="flex items-center space-x-2">
                        <Brain className="w-5 h-5 text-purple-400" />
                        <h1 className="text-2xl font-bold text-white tracking-tight">Insights</h1>
                    </div>
                    <p className="text-slate-400 text-xs mt-0.5">
                        14-day subjective scores, adherence trends, and stack summary.
                    </p>
                </div>
            </div>

            {/* AI Insights Section */}
            <GlassCard gradient="purple">
                <h2 className="text-sm font-semibold text-white mb-3 flex items-center">
                    <Lightbulb className="w-4 h-4 text-purple-400 mr-2" /> Pattern Summary
                </h2>
                {!hasGenerated ? (
                    <Button
                        onClick={generateInsights}
                        disabled={isLoadingText}
                        className="w-full bg-purple-600 hover:bg-purple-700"
                    >
                        {isLoadingText ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                Analyzing...
                            </>
                        ) : (
                            'Generate Summary'
                        )}
                    </Button>
                ) : (
                    <div className="space-y-3">
                        {insights.map((insight, i) => (
                            <div
                                key={i}
                                className="flex items-start space-x-3 bg-slate-900/50 p-3 rounded-xl border border-slate-700/50"
                            >
                                <div className="mt-0.5">{getIcon(insight.type)}</div>
                                <div>
                                    <h3 className="font-semibold text-white text-xs">{insight.title}</h3>
                                    <p className="text-xs text-slate-400 mt-0.5">{insight.body}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </GlassCard>

            {/* Charts Section */}
            {isLoadingCharts ? (
                <div className="flex justify-center py-12">
                    <Loader2 className="w-6 h-6 animate-spin text-slate-500" />
                </div>
            ) : (
                <>
                    {/* Scores Chart */}
                    <GlassCard gradient="blue">
                        <h2 className="text-sm font-semibold text-white mb-4 flex items-center">
                            <Activity className="w-4 h-4 text-blue-400 mr-2" /> Subjective Scores (14 Days)
                        </h2>
                        {scoreData.length === 0 ? (
                            <p className="text-xs text-slate-500 text-center py-6">No scores logged yet.</p>
                        ) : (
                            <div className="h-64 w-full min-w-0">
                                {mounted && (
                                    <ResponsiveContainer width="100%" height={256} minWidth={240}>
                                        <LineChart data={scoreData} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                                            <XAxis dataKey="date" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                                            <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} domain={[0, 10]} />
                                            <Tooltip
                                                contentStyle={{
                                                    backgroundColor: '#0f172a',
                                                    border: '1px solid #1e293b',
                                                    borderRadius: '8px',
                                                }}
                                                itemStyle={{ fontSize: '11px' }}
                                                labelStyle={{ fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}
                                            />
                                            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                                            <Line type="monotone" dataKey="Energy" stroke="#3b82f6" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
                                            <Line type="monotone" dataKey="Focus" stroke="#a855f7" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
                                            <Line type="monotone" dataKey="Sleep" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
                                        </LineChart>
                                    </ResponsiveContainer>
                                )}
                            </div>
                        )}
                    </GlassCard>

                    {/* Adherence Chart */}
                    <GlassCard gradient="emerald">
                        <h2 className="text-sm font-semibold text-white mb-4 flex items-center">
                            <TrendingUp className="w-4 h-4 text-emerald-400 mr-2" /> Log Adherence (14 Days)
                        </h2>
                        {adherenceData.length === 0 ? (
                            <p className="text-xs text-slate-500 text-center py-6">No logs recorded yet.</p>
                        ) : (
                            <div className="h-64 w-full min-w-0">
                                {mounted && (
                                    <ResponsiveContainer width="100%" height={256} minWidth={240}>
                                        <BarChart data={adherenceData} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                                            <XAxis dataKey="date" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                                            <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                                            <Tooltip
                                                contentStyle={{
                                                    backgroundColor: '#0f172a',
                                                    border: '1px solid #1e293b',
                                                    borderRadius: '8px',
                                                }}
                                                itemStyle={{ fontSize: '11px' }}
                                                labelStyle={{ fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}
                                            />
                                            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                                            <Bar dataKey="Taken" stackId="a" fill="#10b981" radius={[0, 0, 4, 4]} />
                                            <Bar dataKey="Missed" stackId="a" fill="#ef4444" radius={[4, 4, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                )}
                            </div>
                        )}
                    </GlassCard>
                </>
            )}
        </div>
    )
}
