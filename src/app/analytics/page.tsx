'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import {
    TrendingUp,
    ArrowLeft,
    Activity,
    Zap,
    Brain,
    Moon,
    Download,
    CheckCircle2,
    Flame,
    Pill,
    FlaskConical,
} from 'lucide-react'
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    CartesianGrid,
    Area,
    AreaChart,
} from 'recharts'
import Link from 'next/link'
import { Window } from '@/components/haven/haven-controls'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { PageHeader } from '@/components/ui/page-header'
import { SectionCard } from '@/components/ui/section-card'
import { StatTile } from '@/components/ui/stat-tile'
import { EmptyState } from '@/components/ui/empty-state'
import { escapeCsvCell } from '@/lib/csv'
import { ErrorState, LoadingSkeleton } from '@/components/ui/haven-states'
import { Button } from '@/components/ui/button'
import { computeCurrentStreak, getLocalDateString } from '@/lib/stats-helpers'
import { cn } from '@/lib/utils'

type DayData = {
    date: string
    adherence: number
    taken: number
    total: number
    energy: number | null
    focus: number | null
    sleep: number | null
}

type SupplementRow = {
    id: string
    name: string
    brand: string | null
    category: string | null
    form: string | null
}

type BiomarkerRow = {
    id: string
    name: string
    value: number
    unit: string
    record_date: string
}

type TooltipPayloadItem = {
    name?: string
    value?: number | string
    color?: string
}

const TIMELINE_OPTIONS = [
    { label: '7 Days', days: 7 },
    { label: '30 Days', days: 30 },
    { label: '90 Days', days: 90 },
    { label: '6 Months', days: 180 },
    { label: '1 Year', days: 365 },
]

function ChartTooltip({
    active,
    payload,
    label,
}: {
    active?: boolean
    payload?: TooltipPayloadItem[]
    label?: string
}) {
    if (!active || !payload?.length) return null
    return (
        <div className="hv-glass hv-strong border border-[var(--hv-glass-border)] rounded-2xl p-3 text-xs shadow-lg space-y-1 text-[var(--hv-text)]">
            <p className="text-[var(--hv-mute)] font-semibold border-b border-[var(--hv-line)] pb-1 mb-1">{label}</p>
            {payload.map((p, idx) => (
                <div key={p.name ?? idx} className="flex justify-between items-center space-x-3">
                    <span className="flex items-center space-x-1.5">
                        <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: p.color || 'var(--hv-accent-ink)' }}
                        />
                        <span className="text-[var(--hv-text)] font-medium">{p.name}:</span>
                    </span>
                    <span
                        className="font-bold tabular-nums"
                        style={{ color: p.color || 'var(--hv-accent-warm)' }}
                    >
                        {p.value ?? '—'}
                        {p.name === 'Adherence' ? '%' : '/10'}
                    </span>
                </div>
            ))}
        </div>
    )
}

export default function AnalyticsPage() {
    const [supabase] = useState(() => createClient())
    const { showToast } = useHavenShell()
    const [mounted, setMounted] = useState(false)
    const [data, setData] = useState<DayData[]>([])
    const [supplements, setSupplements] = useState<SupplementRow[]>([])
    const [biomarkers, setBiomarkers] = useState<BiomarkerRow[]>([])
    const [streak, setStreak] = useState<{ current: number; longest: number }>({
        current: 0,
        longest: 0,
    })
    const [selectedDays, setSelectedDays] = useState<number>(30)
    const [isLoading, setIsLoading] = useState(true)
    const [loadError, setLoadError] = useState<string | null>(null)

    useEffect(() => {
        setMounted(true)
    }, [])

    const fetchData = useCallback(async () => {
        setIsLoading(true)
        setLoadError(null)
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const today = new Date()
            const todayStr = getLocalDateString(today)
            const startDate = new Date(
                today.getFullYear(),
                today.getMonth(),
                today.getDate() - selectedDays
            )
            const startStr = getLocalDateString(startDate)

            const streakStartDate = new Date(
                today.getFullYear(),
                today.getMonth(),
                today.getDate() - Math.max(selectedDays, 60)
            )
            const streakStartStr = getLocalDateString(streakStartDate)

            const [logsRes, scoresRes, suppsRes, bioRes, profileRes] = await Promise.all([
                supabase
                    .from('logs')
                    .select('log_date, status')
                    .eq('user_id', user.id)
                    .gte('log_date', streakStartStr),
                supabase
                    .from('subjective_scores')
                    .select('record_date, energy_score, focus_score, sleep_score')
                    .eq('user_id', user.id)
                    .gte('record_date', startStr),
                supabase
                    .from('supplements')
                    .select('id, name, brand, category, form')
                    .eq('user_id', user.id)
                    .order('name', { ascending: true }),
                supabase
                    .from('biomarkers')
                    .select('id, name, value, unit, record_date')
                    .eq('user_id', user.id)
                    .order('record_date', { ascending: false }),
                supabase
                    .from('profiles')
                    .select('longest_streak')
                    .eq('id', user.id)
                    .maybeSingle(),
            ])

            if (logsRes.error) {
                setLoadError('Unable to load analytics data. Please try again.')
                return
            }

            const dayMap = new Map<string, DayData>()
            for (let d = new Date(startDate); d <= today; d.setDate(d.getDate() + 1)) {
                const dateStr = getLocalDateString(d)
                dayMap.set(dateStr, {
                    date: dateStr,
                    adherence: 0,
                    taken: 0,
                    total: 0,
                    energy: null,
                    focus: null,
                    sleep: null,
                })
            }

            const takenDates: string[] = []
            logsRes.data?.forEach((l) => {
                if (!l?.log_date) return
                if (l.status === 'taken') takenDates.push(l.log_date)
                const day = dayMap.get(l.log_date)
                if (!day) return
                day.total += 1
                if (l.status === 'taken') day.taken += 1
            })

            dayMap.forEach((day) => {
                day.adherence = day.total > 0 ? Math.round((day.taken / day.total) * 100) : 0
            })

            scoresRes.data?.forEach((s) => {
                if (!s?.record_date) return
                const day = dayMap.get(s.record_date)
                if (!day) return
                const e =
                    s.energy_score !== null && s.energy_score !== undefined
                        ? Number(s.energy_score)
                        : null
                const f =
                    s.focus_score !== null && s.focus_score !== undefined
                        ? Number(s.focus_score)
                        : null
                const sl =
                    s.sleep_score !== null && s.sleep_score !== undefined
                        ? Number(s.sleep_score)
                        : null
                day.energy = e !== null && Number.isFinite(e) ? e : null
                day.focus = f !== null && Number.isFinite(f) ? f : null
                day.sleep = sl !== null && Number.isFinite(sl) ? sl : null
            })

            const sorted = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date))
            const computedCurrentStreak = computeCurrentStreak(takenDates, todayStr)
            setData(sorted)
            setSupplements((suppsRes.data as SupplementRow[]) || [])
            setBiomarkers((bioRes.data as BiomarkerRow[]) || [])
            setStreak({
                current: computedCurrentStreak,
                longest: Math.max(computedCurrentStreak, profileRes.data?.longest_streak || 0),
            })
        } catch (err) {
            console.error('Failed to load analytics:', err)
            setLoadError('Failed to load analytics.')
        } finally {
            setIsLoading(false)
        }
    }, [supabase, selectedDays])

    useEffect(() => {
        fetchData()
    }, [fetchData])

    const stats = useMemo(() => {
        const loggedDays = data.filter((d) => d.total > 0)
        const totalTaken = loggedDays.reduce((acc, d) => acc + d.taken, 0)
        const totalDoses = loggedDays.reduce((acc, d) => acc + d.total, 0)
        const adherencePct = totalDoses > 0 ? Math.round((totalTaken / totalDoses) * 100) : null

        const avgScore = (key: 'energy' | 'focus' | 'sleep') => {
            const valid = data
                .map((d) => d[key])
                .filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0)
            if (valid.length === 0) return null
            return (valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(1)
        }

        return {
            adherencePct,
            totalTaken,
            totalDoses,
            loggedDaysCount: loggedDays.length,
            avgEnergy: avgScore('energy'),
            avgFocus: avgScore('focus'),
            avgSleep: avgScore('sleep'),
            hasLogs: totalDoses > 0,
            hasScores: data.some((d) => d.energy !== null || d.focus !== null || d.sleep !== null),
        }
    }, [data])

    const latestBiomarkers = useMemo(() => {
        const seen = new Map<string, BiomarkerRow>()
        for (const b of biomarkers) {
            if (!b?.name) continue
            if (!seen.has(b.name)) {
                seen.set(b.name, b)
            }
        }
        return Array.from(seen.values())
    }, [biomarkers])

    const handleExportCsv = () => {
        if (!stats.hasLogs && !stats.hasScores && biomarkers.length === 0) {
            showToast('No logged data available to export')
            return
        }

        const header =
            'date,taken_doses,scheduled_doses,adherence_pct,energy_score,focus_score,sleep_score'
        const rows = data
            .filter((d) => d.total > 0 || d.energy !== null || d.focus !== null || d.sleep !== null)
            .map((d) =>
                [
                    escapeCsvCell(d.date),
                    escapeCsvCell(d.taken),
                    escapeCsvCell(d.total),
                    escapeCsvCell(d.adherence),
                    escapeCsvCell(d.energy ?? ''),
                    escapeCsvCell(d.focus ?? ''),
                    escapeCsvCell(d.sleep ?? ''),
                ].join(',')
            )

        const csv = [header, ...rows].join('\n')
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `suppsync-analytics-${selectedDays}d.csv`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
        showToast(`Exported ${rows.length} daily records`)
    }

    const scoreChartData = useMemo(
        () => data.filter((d) => d.energy !== null || d.focus !== null || d.sleep !== null),
        [data]
    )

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
                        <Activity className="w-6 h-6 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                        <span>Analytics</span>
                    </span>
                }
                subtitle="Adherence, subjective check-ins, and lab trends from your logged history."
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex flex-wrap items-center bg-[var(--hv-pill-bg)] p-1 rounded-full border border-[var(--hv-pill-border)]">
                            {TIMELINE_OPTIONS.map((opt) => (
                                <button
                                    key={opt.days}
                                    type="button"
                                    onClick={() => setSelectedDays(opt.days)}
                                    className={cn(
                                        'px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer',
                                        selectedDays === opt.days
                                            ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)]'
                                            : 'text-[var(--hv-mute)] hover:text-[var(--hv-text)]'
                                    )}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>

                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleExportCsv}
                            className="rounded-full text-xs"
                        >
                            <Download className="w-4 h-4" />
                            <span>Export CSV</span>
                        </Button>
                    </div>
                }
            />

            {isLoading ? (
                <LoadingSkeleton rows={4} />
            ) : loadError ? (
                <ErrorState message={loadError} onRetry={fetchData} />
            ) : (
                <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        <StatTile
                            label="Adherence"
                            value={stats.adherencePct !== null ? `${stats.adherencePct}%` : '—'}
                            sublabel={
                                stats.totalDoses > 0
                                    ? `${stats.totalTaken}/${stats.totalDoses} doses`
                                    : 'No logs yet'
                            }
                            icon={<CheckCircle2 className="w-4 h-4" />}
                            tone="teal"
                        />
                        <StatTile
                            label="Streak"
                            value={`${streak.current} ${streak.current === 1 ? 'Day' : 'Days'}`}
                            sublabel={`Best: ${streak.longest}d`}
                            icon={<Flame className="w-4 h-4" />}
                            tone="ember"
                        />
                        <StatTile
                            label="Avg Energy"
                            value={stats.avgEnergy ? `${stats.avgEnergy}/10` : '—'}
                            sublabel="Check-in average"
                            icon={<Zap className="w-4 h-4" />}
                        />
                        <StatTile
                            label="Avg Focus"
                            value={stats.avgFocus ? `${stats.avgFocus}/10` : '—'}
                            sublabel="Check-in average"
                            icon={<Brain className="w-4 h-4" />}
                        />
                        <StatTile
                            label="Avg Sleep"
                            value={stats.avgSleep ? `${stats.avgSleep}/10` : '—'}
                            sublabel="Check-in average"
                            icon={<Moon className="w-4 h-4" />}
                        />
                        <StatTile
                            label="Active Stack"
                            value={supplements.length}
                            sublabel={`${latestBiomarkers.length} biomarkers`}
                            icon={<Pill className="w-4 h-4" />}
                        />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <SectionCard
                            title="Daily Adherence"
                            icon={<TrendingUp className="w-4 h-4" />}
                            action={
                                <span className="text-xs font-semibold text-[var(--hv-accent-ink)] tabular-nums">
                                    {stats.adherencePct !== null ? `${stats.adherencePct}% mean` : 'No data'}
                                </span>
                            }
                        >
                            {!stats.hasLogs ? (
                                <EmptyState
                                    icon={<TrendingUp className="w-5 h-5" />}
                                    title="No supplement logs in this period"
                                    description="Mark doses as taken on your dashboard to build adherence history."
                                    action={
                                        <Button asChild size="sm">
                                            <Link href="/dashboard">Go to Dashboard</Link>
                                        </Button>
                                    }
                                />
                            ) : (
                                <div className="h-[260px] w-full min-w-0">
                                    {mounted && (
                                        <ResponsiveContainer width="100%" height={260} minWidth={0}>
                                            <AreaChart data={data}>
                                                <defs>
                                                    <linearGradient
                                                        id="havenAdherenceGrad"
                                                        x1="0"
                                                        y1="0"
                                                        x2="0"
                                                        y2="1"
                                                    >
                                                        <stop offset="5%" stopColor="#3cc4b4" stopOpacity={0.38} />
                                                        <stop offset="95%" stopColor="#3cc4b4" stopOpacity={0.02} />
                                                    </linearGradient>
                                                </defs>
                                                <CartesianGrid
                                                    stroke="rgba(128, 128, 128, 0.22)"
                                                    strokeDasharray="3 3"
                                                    vertical={false}
                                                />
                                                <XAxis
                                                    dataKey="date"
                                                    stroke="var(--hv-mute)"
                                                    tick={{ fontSize: 10, fill: 'var(--hv-mute)' }}
                                                    tickLine={false}
                                                    axisLine={false}
                                                    tickFormatter={(d: string) => d.slice(5)}
                                                />
                                                <YAxis
                                                    domain={[0, 100]}
                                                    stroke="var(--hv-mute)"
                                                    tick={{ fontSize: 10, fill: 'var(--hv-mute)' }}
                                                    tickLine={false}
                                                    axisLine={false}
                                                />
                                                <Tooltip content={<ChartTooltip />} />
                                                <Area
                                                    type="monotone"
                                                    dataKey="adherence"
                                                    stroke="var(--hv-accent-ink)"
                                                    fill="url(#havenAdherenceGrad)"
                                                    strokeWidth={2.25}
                                                    name="Adherence"
                                                />
                                            </AreaChart>
                                        </ResponsiveContainer>
                                    )}
                                </div>
                            )}
                        </SectionCard>

                        <SectionCard
                            title="Subjective Check-ins"
                            icon={<Activity className="w-4 h-4" />}
                            action={
                                <div className="flex items-center space-x-3 text-xs font-semibold">
                                    <span className="text-[var(--hv-accent-warm)]">Energy</span>
                                    <span className="text-[var(--hv-accent-ink)]">Focus</span>
                                    <span className="text-[var(--hv-text)]">Sleep</span>
                                </div>
                            }
                        >
                            {!stats.hasScores ? (
                                <EmptyState
                                    icon={<Activity className="w-5 h-5" />}
                                    title="No check-ins recorded yet"
                                    description="Log daily energy, focus, and sleep scores on the dashboard to see trends."
                                    action={
                                        <Button asChild size="sm">
                                            <Link href="/dashboard">Log check-in</Link>
                                        </Button>
                                    }
                                />
                            ) : (
                                <div className="h-[260px] w-full min-w-0">
                                    {mounted && (
                                        <ResponsiveContainer width="100%" height={260} minWidth={0}>
                                            <LineChart data={scoreChartData}>
                                                <CartesianGrid
                                                    stroke="rgba(128, 128, 128, 0.22)"
                                                    strokeDasharray="3 3"
                                                    vertical={false}
                                                />
                                                <XAxis
                                                    dataKey="date"
                                                    stroke="var(--hv-mute)"
                                                    tick={{ fontSize: 10, fill: 'var(--hv-mute)' }}
                                                    tickLine={false}
                                                    axisLine={false}
                                                    tickFormatter={(d: string) => d.slice(5)}
                                                />
                                                <YAxis
                                                    domain={[0, 10]}
                                                    stroke="var(--hv-mute)"
                                                    tick={{ fontSize: 10, fill: 'var(--hv-mute)' }}
                                                    tickLine={false}
                                                    axisLine={false}
                                                />
                                                <Tooltip content={<ChartTooltip />} />
                                                <Line
                                                    type="monotone"
                                                    dataKey="energy"
                                                    stroke="var(--hv-accent-warm)"
                                                    strokeWidth={2.25}
                                                    dot={{ r: 3, fill: 'var(--hv-accent-warm)' }}
                                                    connectNulls
                                                    name="Energy"
                                                />
                                                <Line
                                                    type="monotone"
                                                    dataKey="focus"
                                                    stroke="var(--hv-accent-ink)"
                                                    strokeWidth={2.25}
                                                    dot={{ r: 3, fill: 'var(--hv-accent-ink)' }}
                                                    connectNulls
                                                    name="Focus"
                                                />
                                                <Line
                                                    type="monotone"
                                                    dataKey="sleep"
                                                    stroke="var(--hv-text)"
                                                    strokeWidth={2.25}
                                                    dot={{ r: 3, fill: 'var(--hv-text)' }}
                                                    connectNulls
                                                    name="Sleep"
                                                />
                                            </LineChart>
                                        </ResponsiveContainer>
                                    )}
                                </div>
                            )}
                        </SectionCard>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <SectionCard
                            title="Current Stack"
                            icon={<Pill className="w-4 h-4" />}
                            action={
                                <Link
                                    href="/library"
                                    className="text-xs font-semibold text-[var(--hv-accent-ink)] hover:text-[var(--hv-accent-warm)] transition-colors"
                                >
                                    Manage
                                </Link>
                            }
                        >
                            {supplements.length === 0 ? (
                                <EmptyState
                                    icon={<Pill className="w-5 h-5" />}
                                    title="No supplements added yet"
                                    description="Visit the Library to add supplements to your daily stack."
                                    action={
                                        <Button asChild size="sm">
                                            <Link href="/library">Open Library</Link>
                                        </Button>
                                    }
                                />
                            ) : (
                                <div className="divide-y divide-[var(--hv-line)]">
                                    {supplements.slice(0, 8).map((s) => (
                                        <div
                                            key={s.id}
                                            className="py-2.5 flex items-center justify-between gap-2 text-xs"
                                        >
                                            <div className="min-w-0">
                                                <span className="font-semibold text-[var(--hv-text)] block truncate">
                                                    {s.name || 'Unnamed Supplement'}
                                                </span>
                                                <span className="text-[var(--hv-mute)]">
                                                    {s.brand || 'Personal stack'}
                                                    {s.form ? ` • ${s.form}` : ''}
                                                </span>
                                            </div>
                                            {s.category && (
                                                <span className="px-2.5 py-0.5 rounded-full bg-[var(--hv-pill-bg)] text-[var(--hv-text)] border border-[var(--hv-pill-border)] text-[11px] font-medium shrink-0">
                                                    {s.category}
                                                </span>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </SectionCard>

                        <SectionCard
                            title="Latest Biomarkers"
                            icon={<FlaskConical className="w-4 h-4" />}
                            action={
                                <Link
                                    href="/labs"
                                    className="text-xs font-semibold text-[var(--hv-accent-ink)] hover:text-[var(--hv-accent-warm)] transition-colors"
                                >
                                    View Labs
                                </Link>
                            }
                        >
                            {latestBiomarkers.length === 0 ? (
                                <EmptyState
                                    icon={<FlaskConical className="w-5 h-5" />}
                                    title="No biomarkers logged yet"
                                    description="Add bloodwork readings in Labs to track changes over time."
                                    action={
                                        <Button asChild size="sm">
                                            <Link href="/labs">Open Labs</Link>
                                        </Button>
                                    }
                                />
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {latestBiomarkers.slice(0, 6).map((b) => (
                                        <div
                                            key={b.id}
                                            className="p-3.5 rounded-2xl bg-[var(--hv-card)] border border-[var(--hv-line)] space-y-1"
                                        >
                                            <span className="text-xs font-semibold text-[var(--hv-text)] block truncate">
                                                {b.name}
                                            </span>
                                            <span className="text-lg font-bold text-[var(--hv-text)] block tabular-nums">
                                                {b.value}{' '}
                                                <span className="text-xs font-medium text-[var(--hv-accent-ink)]">
                                                    {b.unit}
                                                </span>
                                            </span>
                                            <span className="text-[11px] text-[var(--hv-mute)] block">
                                                {b.record_date}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </SectionCard>
                    </div>
                </>
            )}
        </Window>
    )
}
