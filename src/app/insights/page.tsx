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

function formatShortLocalDate(dateStr: string): string {
    if (!dateStr) return '—'
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr)
    const d = isoMatch
        ? new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]))
        : new Date(dateStr)
    if (Number.isNaN(d.getTime())) return dateStr
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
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
                    date: formatShortLocalDate(String(s.record_date || '')),
                    Energy: s.energy_score ?? null,
                    Focus: s.focus_score ?? null,
                    Sleep: s.sleep_score ?? null,
                }))
                setScoreData(formattedScores)
            }

            if (logsRes.data) {
                const grouped = logsRes.data.reduce<Record<string, AdherenceChartPoint>>((acc, log) => {
                    const rawDate = String(log.log_date || '')
                    if (!rawDate) return acc
                    const label = formatShortLocalDate(rawDate)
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

Stack: ${supps.map((s) => s.name).filter(Boolean).join(', ') || 'None'}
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
                return <TrendingUp className="w-5 h-5 text-[#1B6B78]" />
            case 'suggestion':
                return <Lightbulb className="w-5 h-5 text-[#7B1928]" />
            case 'warning':
                return <AlertCircle className="w-5 h-5 text-[#A82117]" />
            default:
                return <Lightbulb className="w-5 h-5 text-[#7B1928]" />
        }
    }

    return (
        <div className="flex min-h-screen flex-col pt-8 pb-32 max-w-3xl mx-auto w-full space-y-6">
            <div className="flex items-center space-x-3 mb-2">
                <Link
                    href="/dashboard"
                    aria-label="Back to Dashboard"
                    className="p-2.5 rounded-xl bg-[#FBF5EE] border border-[#7B1928]/16 text-[#8B313C] hover:text-[#7B1928] hover:bg-[#E5F9FC] transition-colors"
                >
                    <ArrowLeft className="w-4 h-4" />
                </Link>
                <div>
                    <div className="flex items-center space-x-2">
                        <Brain className="w-5 h-5 text-[#7B1928]" />
                        <h1 className="text-2xl font-bold text-[#7B1928] tracking-tight">Insights</h1>
                    </div>
                    <p className="text-[#8B313C] text-xs mt-0.5">
                        14-day subjective scores, adherence trends, and stack summary.
                    </p>
                </div>
            </div>

            {/* AI Insights Section */}
            <GlassCard gradient="purple">
                <h2 className="text-sm font-semibold text-[#7B1928] mb-3 flex items-center">
                    <Lightbulb className="w-4 h-4 text-[#A82117] mr-2" /> Pattern Summary
                </h2>
                {!hasGenerated ? (
                    <Button
                        onClick={generateInsights}
                        disabled={isLoadingText}
                        className="w-full bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] font-semibold"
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
                                className="flex items-start space-x-3 bg-[#F8ECE1]/85 p-3.5 rounded-xl border border-[#7B1928]/14"
                            >
                                <div className="mt-0.5 shrink-0">{getIcon(insight.type)}</div>
                                <div>
                                    <h3 className="font-semibold text-[#7B1928] text-xs">{insight.title}</h3>
                                    <p className="text-xs text-[#8B313C] mt-0.5">{insight.body}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </GlassCard>

            {/* Charts Section */}
            {isLoadingCharts ? (
                <div className="flex justify-center py-12">
                    <Loader2 className="w-6 h-6 animate-spin text-[#7B1928]" />
                </div>
            ) : (
                <>
                    {/* Scores Chart */}
                    <GlassCard gradient="blue">
                        <h2 className="text-sm font-semibold text-[#7B1928] mb-4 flex items-center">
                            <Activity className="w-4 h-4 text-[#1B6B78] mr-2" /> Subjective Scores (14 Days)
                        </h2>
                        {scoreData.length === 0 ? (
                            <p className="text-xs text-[#8B313C] text-center py-6">No scores logged yet.</p>
                        ) : (
                            <div className="h-64 w-full min-w-0">
                                {mounted && (
                                    <ResponsiveContainer width="100%" height={256} minWidth={0}>
                                        <LineChart data={scoreData} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(123, 25, 40, 0.10)" vertical={false} />
                                            <XAxis dataKey="date" stroke="#8B313C" tick={{ fill: '#8B313C', fontSize: 10 }} tickLine={false} axisLine={false} />
                                            <YAxis stroke="#8B313C" tick={{ fill: '#8B313C', fontSize: 10 }} tickLine={false} axisLine={false} domain={[0, 10]} />
                                            <Tooltip
                                                contentStyle={{
                                                    backgroundColor: '#FBF5EE',
                                                    border: '1px solid rgba(123, 25, 40, 0.2)',
                                                    borderRadius: '10px',
                                                    color: '#7B1928',
                                                }}
                                                itemStyle={{ fontSize: '11px', color: '#7B1928' }}
                                                labelStyle={{ fontSize: '12px', color: '#8B313C', fontWeight: 600, marginBottom: '4px' }}
                                            />
                                            <Legend
                                                wrapperStyle={{ fontSize: '11px', paddingTop: '10px', color: '#7B1928' }}
                                                formatter={(value) => <span style={{ color: '#7B1928', fontWeight: 600 }}>{value}</span>}
                                            />
                                            <Line type="monotone" dataKey="Energy" stroke="#C84B28" strokeWidth={2.5} dot={{ r: 3, fill: '#C84B28' }} connectNulls />
                                            <Line type="monotone" dataKey="Focus" stroke="#7B1928" strokeWidth={2.5} dot={{ r: 3, fill: '#7B1928' }} connectNulls />
                                            <Line type="monotone" dataKey="Sleep" stroke="#1B6B78" strokeWidth={2.5} dot={{ r: 3, fill: '#1B6B78' }} connectNulls />
                                        </LineChart>
                                    </ResponsiveContainer>
                                )}
                            </div>
                        )}
                    </GlassCard>

                    {/* Adherence Chart */}
                    <GlassCard gradient="emerald">
                        <h2 className="text-sm font-semibold text-[#7B1928] mb-4 flex items-center">
                            <TrendingUp className="w-4 h-4 text-[#1B6B78] mr-2" /> Log Adherence (14 Days)
                        </h2>
                        {adherenceData.length === 0 ? (
                            <p className="text-xs text-[#8B313C] text-center py-6">No logs recorded yet.</p>
                        ) : (
                            <div className="h-64 w-full min-w-0">
                                {mounted && (
                                    <ResponsiveContainer width="100%" height={256} minWidth={0}>
                                        <BarChart data={adherenceData} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(123, 25, 40, 0.10)" vertical={false} />
                                            <XAxis dataKey="date" stroke="#8B313C" tick={{ fill: '#8B313C', fontSize: 10 }} tickLine={false} axisLine={false} />
                                            <YAxis stroke="#8B313C" tick={{ fill: '#8B313C', fontSize: 10 }} tickLine={false} axisLine={false} />
                                            <Tooltip
                                                contentStyle={{
                                                    backgroundColor: '#FBF5EE',
                                                    border: '1px solid rgba(123, 25, 40, 0.2)',
                                                    borderRadius: '10px',
                                                    color: '#7B1928',
                                                }}
                                                itemStyle={{ fontSize: '11px', color: '#7B1928' }}
                                                labelStyle={{ fontSize: '12px', color: '#8B313C', fontWeight: 600, marginBottom: '4px' }}
                                            />
                                            <Legend
                                                wrapperStyle={{ fontSize: '11px', paddingTop: '10px', color: '#7B1928' }}
                                                formatter={(value) => <span style={{ color: '#7B1928', fontWeight: 600 }}>{value}</span>}
                                            />
                                            <Bar dataKey="Taken" stackId="a" fill="#1B6B78" radius={[0, 0, 4, 4]} />
                                            <Bar dataKey="Missed" stackId="a" fill="#CF2D20" radius={[4, 4, 0, 0]} />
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
