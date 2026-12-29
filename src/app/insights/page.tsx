'use client'

import { createClient } from '@/utils/supabase/client'
import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import {
    Brain,
    TrendingUp,
    AlertCircle,
    Loader2,
    Activity,
    ArrowLeft,
    Lightbulb,
} from 'lucide-react'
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
import { Window } from '@/components/haven/haven-controls'
import { PageHeader } from '@/components/ui/page-header'
import { SectionCard } from '@/components/ui/section-card'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState, LoadingSkeleton } from '@/components/ui/haven-states'
import { Button } from '@/components/ui/button'
import { getLocalDateString } from '@/lib/stats-helpers'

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
    const [loadError, setLoadError] = useState<string | null>(null)

    useEffect(() => {
        setMounted(true)
    }, [])

    const loadChartData = useCallback(async () => {
        setIsLoadingCharts(true)
        setLoadError(null)
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const today = new Date()
            const dateLimit = new Date(
                today.getFullYear(),
                today.getMonth(),
                today.getDate() - 14
            )
            const startStr = getLocalDateString(dateLimit)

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

            if (scoresRes.error || logsRes.error) {
                setLoadError('Unable to load 14-day chart data. Please try again.')
                return
            }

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
                const grouped = logsRes.data.reduce<Record<string, AdherenceChartPoint>>(
                    (acc, log) => {
                        const rawDate = String(log.log_date || '')
                        if (!rawDate) return acc
                        const label = formatShortLocalDate(rawDate)
                        if (!acc[rawDate]) {
                            acc[rawDate] = { date: label, rawDate, Taken: 0, Missed: 0 }
                        }
                        if (log.status === 'taken') acc[rawDate].Taken += 1
                        else acc[rawDate].Missed += 1
                        return acc
                    },
                    {}
                )

                setAdherenceData(
                    Object.values(grouped).sort((a, b) => a.rawDate.localeCompare(b.rawDate))
                )
            }
        } catch (err) {
            console.error('Error loading insights charts:', err)
            setLoadError('Failed to load insights charts.')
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

            const suppsRes = await supabase
                .from('supplements')
                .select('name')
                .eq('user_id', user.id)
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
                const errData = await response.json().catch(() => null)
                const errorText =
                    typeof errData?.error === 'string' && errData.error.trim()
                        ? errData.error
                        : `Could not generate insights right now (HTTP ${response.status}).`
                setInsights([
                    {
                        title: 'Request Unavailable',
                        body: errorText,
                        type: 'warning',
                    },
                ])
            }
            setHasGenerated(true)
        } catch (err) {
            setInsights([
                {
                    title: 'Generation Failed',
                    body:
                        err instanceof Error && err.message
                            ? err.message
                            : 'Check your connection and try again.',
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
                return <TrendingUp className="w-5 h-5 text-[var(--hv-accent-ink)]" aria-hidden="true" />
            case 'suggestion':
                return <Lightbulb className="w-5 h-5 text-[var(--hv-accent-warm)]" aria-hidden="true" />
            case 'warning':
                return <AlertCircle className="w-5 h-5 text-[var(--destructive-text)]" aria-hidden="true" />
            default:
                return <Lightbulb className="w-5 h-5 text-[var(--hv-accent-warm)]" aria-hidden="true" />
        }
    }

    return (
        <Window strong className="space-y-6">
            <PageHeader
                eyebrow={
                    <Link
                        href="/dashboard"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--hv-mute)] hover:text-[var(--hv-accent-warm)] transition-colors"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Back to Dashboard</span>
                    </Link>
                }
                title={
                    <span className="inline-flex items-center gap-2.5">
                        <Brain className="w-6 h-6 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                        <span>Insights</span>
                    </span>
                }
                subtitle="14-day subjective scores, adherence trends, and stack summary."
                actions={
                    <Link
                        href="/disclaimer"
                        className="text-xs font-semibold text-[var(--hv-accent-warm)] hover:text-[var(--hv-text)] underline underline-offset-4"
                    >
                        Medical disclaimer
                    </Link>
                }
            />

            {/* AI Pattern Summary */}
            <SectionCard
                title="Pattern Summary"
                subtitle="Educational summary based on your recent logs and check-ins."
                icon={<Lightbulb className="w-4 h-4" />}
                action={
                    <Link
                        href="/disclaimer"
                        className="text-xs font-medium text-[var(--hv-mute)] hover:text-[var(--hv-accent-warm)] underline underline-offset-4"
                    >
                        Disclaimer
                    </Link>
                }
            >
                <div className="space-y-4">
                    {!hasGenerated ? (
                        <Button
                            type="button"
                            onClick={generateInsights}
                            disabled={isLoadingText}
                            className="w-full font-semibold"
                        >
                            {isLoadingText ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Analyzing...</span>
                                </>
                            ) : (
                                'Generate summary'
                            )}
                        </Button>
                    ) : (
                        <div className="space-y-3">
                            {insights.map((insight, i) => (
                                <div
                                    key={i}
                                    className="flex items-start space-x-3 bg-[var(--hv-card)] p-4 rounded-2xl border border-[var(--hv-line)]"
                                >
                                    <div className="mt-0.5 shrink-0">{getIcon(insight.type)}</div>
                                    <div>
                                        <h3 className="font-semibold text-[var(--hv-text)] text-xs">
                                            {insight.title}
                                        </h3>
                                        <p className="text-xs text-[var(--hv-mute)] mt-0.5 leading-relaxed">
                                            {insight.body}
                                        </p>
                                    </div>
                                </div>
                            ))}
                            <div className="flex items-center justify-between pt-1">
                                <p className="text-[11px] text-[var(--hv-mute)]">
                                    Informational summary only &mdash; not medical advice.{' '}
                                    <Link
                                        href="/disclaimer"
                                        className="text-[var(--hv-accent-warm)] underline underline-offset-4"
                                    >
                                        Read disclaimer
                                    </Link>
                                </p>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="xs"
                                    onClick={generateInsights}
                                    disabled={isLoadingText}
                                >
                                    Refresh
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </SectionCard>

            {isLoadingCharts ? (
                <LoadingSkeleton rows={2} />
            ) : loadError ? (
                <ErrorState message={loadError} onRetry={loadChartData} />
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <SectionCard
                        title="Subjective Scores (14 Days)"
                        icon={<Activity className="w-4 h-4" />}
                    >
                        {scoreData.length === 0 ? (
                            <EmptyState
                                icon={<Activity className="w-5 h-5" />}
                                title="No scores logged yet"
                                description="Log daily energy, focus, and sleep check-ins on your dashboard."
                                action={
                                    <Button asChild size="sm">
                                        <Link href="/dashboard">Go to Dashboard</Link>
                                    </Button>
                                }
                            />
                        ) : (
                            <div className="h-64 w-full min-w-0">
                                {mounted && (
                                    <ResponsiveContainer width="100%" height={256} minWidth={0}>
                                        <LineChart
                                            data={scoreData}
                                            margin={{ top: 5, right: 5, left: -25, bottom: 5 }}
                                        >
                                            <CartesianGrid
                                                strokeDasharray="3 3"
                                                stroke="var(--hv-line)"
                                                vertical={false}
                                            />
                                            <XAxis
                                                dataKey="date"
                                                stroke="var(--hv-mute)"
                                                tick={{ fill: 'var(--hv-mute)', fontSize: 10 }}
                                                tickLine={false}
                                                axisLine={false}
                                            />
                                            <YAxis
                                                stroke="var(--hv-mute)"
                                                tick={{ fill: 'var(--hv-mute)', fontSize: 10 }}
                                                tickLine={false}
                                                axisLine={false}
                                                domain={[0, 10]}
                                            />
                                            <Tooltip
                                                contentStyle={{
                                                    backgroundColor: 'var(--hv-glass-strong)',
                                                    border: '1px solid var(--hv-line)',
                                                    borderRadius: '14px',
                                                    color: 'var(--hv-text)',
                                                }}
                                                itemStyle={{ fontSize: '11px', color: 'var(--hv-text)' }}
                                                labelStyle={{
                                                    fontSize: '12px',
                                                    color: 'var(--hv-mute)',
                                                    fontWeight: 600,
                                                    marginBottom: '4px',
                                                }}
                                            />
                                            <Legend
                                                wrapperStyle={{
                                                    fontSize: '11px',
                                                    paddingTop: '10px',
                                                    color: 'var(--hv-text)',
                                                }}
                                                formatter={(value) => (
                                                    <span style={{ color: 'var(--hv-text)', fontWeight: 600 }}>
                                                        {value}
                                                    </span>
                                                )}
                                            />
                                            <Line
                                                type="monotone"
                                                dataKey="Energy"
                                                stroke="var(--hv-accent-warm)"
                                                strokeWidth={2.5}
                                                dot={{ r: 3, fill: 'var(--hv-accent-warm)' }}
                                                connectNulls
                                            />
                                            <Line
                                                type="monotone"
                                                dataKey="Focus"
                                                stroke="var(--hv-accent-ink)"
                                                strokeWidth={2.5}
                                                dot={{ r: 3, fill: 'var(--hv-accent-ink)' }}
                                                connectNulls
                                            />
                                            <Line
                                                type="monotone"
                                                dataKey="Sleep"
                                                stroke="var(--hv-text)"
                                                strokeWidth={2.5}
                                                dot={{ r: 3, fill: 'var(--hv-text)' }}
                                                connectNulls
                                            />
                                        </LineChart>
                                    </ResponsiveContainer>
                                )}
                            </div>
                        )}
                    </SectionCard>

                    <SectionCard
                        title="Log Adherence (14 Days)"
                        icon={<TrendingUp className="w-4 h-4" />}
                    >
                        {adherenceData.length === 0 ? (
                            <EmptyState
                                icon={<TrendingUp className="w-5 h-5" />}
                                title="No logs recorded yet"
                                description="Log your daily supplement doses to see 14-day adherence."
                                action={
                                    <Button asChild size="sm">
                                        <Link href="/dashboard">Go to Dashboard</Link>
                                    </Button>
                                }
                            />
                        ) : (
                            <div className="h-64 w-full min-w-0">
                                {mounted && (
                                    <ResponsiveContainer width="100%" height={256} minWidth={0}>
                                        <BarChart
                                            data={adherenceData}
                                            margin={{ top: 5, right: 5, left: -25, bottom: 5 }}
                                        >
                                            <CartesianGrid
                                                strokeDasharray="3 3"
                                                stroke="var(--hv-line)"
                                                vertical={false}
                                            />
                                            <XAxis
                                                dataKey="date"
                                                stroke="var(--hv-mute)"
                                                tick={{ fill: 'var(--hv-mute)', fontSize: 10 }}
                                                tickLine={false}
                                                axisLine={false}
                                            />
                                            <YAxis
                                                stroke="var(--hv-mute)"
                                                tick={{ fill: 'var(--hv-mute)', fontSize: 10 }}
                                                tickLine={false}
                                                axisLine={false}
                                            />
                                            <Tooltip
                                                contentStyle={{
                                                    backgroundColor: 'var(--hv-glass-strong)',
                                                    border: '1px solid var(--hv-line)',
                                                    borderRadius: '14px',
                                                    color: 'var(--hv-text)',
                                                }}
                                                itemStyle={{ fontSize: '11px', color: 'var(--hv-text)' }}
                                                labelStyle={{
                                                    fontSize: '12px',
                                                    color: 'var(--hv-mute)',
                                                    fontWeight: 600,
                                                    marginBottom: '4px',
                                                }}
                                            />
                                            <Legend
                                                wrapperStyle={{
                                                    fontSize: '11px',
                                                    paddingTop: '10px',
                                                    color: 'var(--hv-text)',
                                                }}
                                                formatter={(value) => (
                                                    <span style={{ color: 'var(--hv-text)', fontWeight: 600 }}>
                                                        {value}
                                                    </span>
                                                )}
                                            />
                                            <Bar
                                                dataKey="Taken"
                                                stackId="a"
                                                fill="#3cc4b4"
                                                radius={[0, 0, 4, 4]}
                                            />
                                            <Bar
                                                dataKey="Missed"
                                                stackId="a"
                                                fill="#9fb8ad"
                                                radius={[4, 4, 0, 0]}
                                            />
                                        </BarChart>
                                    </ResponsiveContainer>
                                )}
                            </div>
                        )}
                    </SectionCard>
                </div>
            )}
        </Window>
    )
}
