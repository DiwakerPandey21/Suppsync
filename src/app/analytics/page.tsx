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
    Loader2,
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
        <div className="bg-[#FBF5EE] border border-[#7B1928]/20 rounded-xl p-3 text-xs shadow-lg shadow-[#7B1928]/10 space-y-1">
            <p className="text-[#8B313C] font-semibold border-b border-[#7B1928]/12 pb-1 mb-1">{label}</p>
            {payload.map((p, idx) => {
                const valueColor = p.color === '#C84B28' ? '#A82117' : (p.color || '#7B1928')
                return (
                    <div key={p.name ?? idx} className="flex justify-between items-center space-x-3">
                        <span className="flex items-center space-x-1.5">
                            <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: p.color || '#7B1928' }}
                            />
                            <span className="text-[#7B1928] font-medium">{p.name}:</span>
                        </span>
                        <span className="font-bold text-[#7B1928]" style={{ color: valueColor }}>
                            {p.value ?? '—'}
                            {p.name === 'Adherence' ? '%' : '/10'}
                        </span>
                    </div>
                )
            })}
        </div>
    )
}

export default function AnalyticsPage() {
    const [supabase] = useState(() => createClient())
    const [mounted, setMounted] = useState(false)
    const [data, setData] = useState<DayData[]>([])
    const [supplements, setSupplements] = useState<SupplementRow[]>([])
    const [biomarkers, setBiomarkers] = useState<BiomarkerRow[]>([])
    const [streak, setStreak] = useState<{ current: number; longest: number }>({ current: 0, longest: 0 })
    const [selectedDays, setSelectedDays] = useState<number>(30)
    const [isLoading, setIsLoading] = useState(true)
    const [exportNotice, setExportNotice] = useState<string | null>(null)

    useEffect(() => {
        setMounted(true)
    }, [])

    const fetchData = useCallback(async () => {
        setIsLoading(true)
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const startDate = new Date()
            startDate.setDate(startDate.getDate() - selectedDays)
            const startStr = startDate.toLocaleDateString('en-CA')

            const [logsRes, scoresRes, suppsRes, bioRes, profileRes] = await Promise.all([
                supabase
                    .from('logs')
                    .select('log_date, status')
                    .eq('user_id', user.id)
                    .gte('log_date', startStr),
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
                    .select('current_streak, longest_streak')
                    .eq('id', user.id)
                    .maybeSingle(),
            ])

            const dayMap = new Map<string, DayData>()
            const end = new Date()
            for (let d = new Date(startDate); d <= end; d.setDate(d.getDate() + 1)) {
                const dateStr = d.toLocaleDateString('en-CA')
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

            logsRes.data?.forEach((l) => {
                if (!l?.log_date) return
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
                const e = s.energy_score !== null && s.energy_score !== undefined ? Number(s.energy_score) : null
                const f = s.focus_score !== null && s.focus_score !== undefined ? Number(s.focus_score) : null
                const sl = s.sleep_score !== null && s.sleep_score !== undefined ? Number(s.sleep_score) : null
                day.energy = e !== null && Number.isFinite(e) ? e : null
                day.focus = f !== null && Number.isFinite(f) ? f : null
                day.sleep = sl !== null && Number.isFinite(sl) ? sl : null
            })

            const sorted = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date))
            setData(sorted)
            setSupplements((suppsRes.data as SupplementRow[]) || [])
            setBiomarkers((bioRes.data as BiomarkerRow[]) || [])
            setStreak({
                current: profileRes.data?.current_streak || 0,
                longest: profileRes.data?.longest_streak || 0,
            })
        } catch (err) {
            console.error('Failed to load analytics:', err)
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
            setExportNotice('No logged data available to export for this range yet.')
            setTimeout(() => setExportNotice(null), 4000)
            return
        }

        const header = 'date,taken_doses,scheduled_doses,adherence_pct,energy_score,focus_score,sleep_score'
        const rows = data
            .filter((d) => d.total > 0 || d.energy !== null || d.focus !== null || d.sleep !== null)
            .map((d) =>
                [
                    d.date,
                    d.taken,
                    d.total,
                    d.adherence,
                    d.energy ?? '',
                    d.focus ?? '',
                    d.sleep ?? '',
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
        setExportNotice(`Exported ${rows.length} daily records to CSV.`)
        setTimeout(() => setExportNotice(null), 4000)
    }

    const scoreChartData = useMemo(
        () => data.filter((d) => d.energy !== null || d.focus !== null || d.sleep !== null),
        [data]
    )

    return (
        <div className="min-h-screen text-[#7B1928] pb-32 max-w-6xl mx-auto w-full">
            <div className="space-y-8 pt-6">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#7B1928]/14 pb-5">
                    <div className="flex items-center space-x-3">
                        <Link
                            href="/dashboard"
                            aria-label="Back to Dashboard"
                            className="p-2.5 rounded-xl bg-[#FBF5EE] border border-[#7B1928]/16 text-[#8B313C] hover:text-[#7B1928] hover:bg-[#E5F9FC] transition-colors"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <div>
                            <div className="flex items-center space-x-2">
                                <Activity className="w-5 h-5 text-[#1B6B78]" />
                                <h1 className="text-2xl font-bold text-[#7B1928] tracking-tight">Analytics</h1>
                            </div>
                            <p className="text-xs text-[#8B313C] mt-0.5">
                                Adherence, subjective check-ins, and lab trends from your logged history.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex flex-wrap items-center bg-[#FBF5EE] p-1 rounded-xl border border-[#7B1928]/16">
                            {TIMELINE_OPTIONS.map((opt) => (
                                <button
                                    key={opt.days}
                                    onClick={() => setSelectedDays(opt.days)}
                                    className={cn(
                                        'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                                        selectedDays === opt.days
                                            ? 'bg-[#7B1928] text-[#F8ECE1]'
                                            : 'text-[#8B313C] hover:text-[#7B1928] hover:bg-[#E5F9FC]/70'
                                    )}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>

                        <button
                            onClick={handleExportCsv}
                            className="px-4 py-2 rounded-xl bg-[#FBF5EE] hover:bg-[#E5F9FC] border border-[#7B1928]/20 text-[#7B1928] font-semibold text-xs transition-colors flex items-center space-x-2 cursor-pointer"
                        >
                            <Download className="w-4 h-4" />
                            <span>Export CSV</span>
                        </button>
                    </div>
                </div>

                {exportNotice && (
                    <div className="p-3 rounded-xl bg-[#E5F9FC] border border-[#1B6B78]/25 text-xs font-medium text-[#1B6B78] flex items-center justify-between">
                        <span>{exportNotice}</span>
                    </div>
                )}

                {isLoading ? (
                    <div className="flex items-center justify-center py-24">
                        <Loader2 className="w-6 h-6 animate-spin text-[#7B1928]" />
                    </div>
                ) : (
                    <>
                        {/* KPI Strip */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                            <div className="p-4 rounded-2xl bg-[#FBF5EE] border border-[#7B1928]/14 shadow-xs space-y-1">
                                <span className="text-[11px] font-semibold text-[#8B313C] flex items-center space-x-1.5">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-[#1B6B78]" />
                                    <span>Adherence</span>
                                </span>
                                <span className="text-2xl font-bold text-[#7B1928] block">
                                    {stats.adherencePct !== null ? `${stats.adherencePct}%` : '—'}
                                </span>
                                <span className="text-[11px] text-[#8B313C] block">
                                    {stats.totalDoses > 0 ? `${stats.totalTaken}/${stats.totalDoses} doses` : 'No logs yet'}
                                </span>
                            </div>

                            <div className="p-4 rounded-2xl bg-[#FBF5EE] border border-[#7B1928]/14 shadow-xs space-y-1">
                                <span className="text-[11px] font-semibold text-[#8B313C] flex items-center space-x-1.5">
                                    <Flame className="w-3.5 h-3.5 text-[#C84B28]" />
                                    <span>Streak</span>
                                </span>
                                <span className="text-2xl font-bold text-[#7B1928] block">
                                    {streak.current} {streak.current === 1 ? 'Day' : 'Days'}
                                </span>
                                <span className="text-[11px] text-[#8B313C] block">
                                    Best: {streak.longest}d
                                </span>
                            </div>

                            <div className="p-4 rounded-2xl bg-[#FBF5EE] border border-[#7B1928]/14 shadow-xs space-y-1">
                                <span className="text-[11px] font-semibold text-[#8B313C] flex items-center space-x-1.5">
                                    <Zap className="w-3.5 h-3.5 text-[#C84B28]" />
                                    <span>Avg Energy</span>
                                </span>
                                <span className="text-2xl font-bold text-[#7B1928] block">
                                    {stats.avgEnergy ? `${stats.avgEnergy}/10` : '—'}
                                </span>
                                <span className="text-[11px] text-[#8B313C] block">Check-in average</span>
                            </div>

                            <div className="p-4 rounded-2xl bg-[#FBF5EE] border border-[#7B1928]/14 shadow-xs space-y-1">
                                <span className="text-[11px] font-semibold text-[#8B313C] flex items-center space-x-1.5">
                                    <Brain className="w-3.5 h-3.5 text-[#7B1928]" />
                                    <span>Avg Focus</span>
                                </span>
                                <span className="text-2xl font-bold text-[#7B1928] block">
                                    {stats.avgFocus ? `${stats.avgFocus}/10` : '—'}
                                </span>
                                <span className="text-[11px] text-[#8B313C] block">Check-in average</span>
                            </div>

                            <div className="p-4 rounded-2xl bg-[#FBF5EE] border border-[#7B1928]/14 shadow-xs space-y-1">
                                <span className="text-[11px] font-semibold text-[#8B313C] flex items-center space-x-1.5">
                                    <Moon className="w-3.5 h-3.5 text-[#1B6B78]" />
                                    <span>Avg Sleep</span>
                                </span>
                                <span className="text-2xl font-bold text-[#7B1928] block">
                                    {stats.avgSleep ? `${stats.avgSleep}/10` : '—'}
                                </span>
                                <span className="text-[11px] text-[#8B313C] block">Check-in average</span>
                            </div>

                            <div className="p-4 rounded-2xl bg-[#FBF5EE] border border-[#7B1928]/14 shadow-xs space-y-1">
                                <span className="text-[11px] font-semibold text-[#8B313C] flex items-center space-x-1.5">
                                    <Pill className="w-3.5 h-3.5 text-[#A82117]" />
                                    <span>Active Stack</span>
                                </span>
                                <span className="text-2xl font-bold text-[#7B1928] block">{supplements.length}</span>
                                <span className="text-[11px] text-[#8B313C] block">
                                    {latestBiomarkers.length} biomarkers
                                </span>
                            </div>
                        </div>

                        {/* Charts */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Adherence Chart */}
                            <div className="p-6 rounded-2xl bg-[#FBF5EE] border border-[#7B1928]/14 shadow-xs space-y-4 min-w-0">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center space-x-2">
                                        <TrendingUp className="w-4 h-4 text-[#1B6B78]" />
                                        <h2 className="text-sm font-semibold text-[#7B1928]">Daily Adherence</h2>
                                    </div>
                                    <span className="text-xs font-semibold text-[#1B6B78]">
                                        {stats.adherencePct !== null ? `${stats.adherencePct}% mean` : 'No data'}
                                    </span>
                                </div>

                                {!stats.hasLogs ? (
                                    <div className="h-[260px] flex flex-col items-center justify-center text-center space-y-2 border border-dashed border-[#7B1928]/20 rounded-xl p-6 bg-[#F8ECE1]/60">
                                        <p className="text-sm text-[#7B1928] font-semibold">No supplement logs in this period</p>
                                        <p className="text-xs text-[#8B313C]">
                                            Mark doses as taken on your dashboard to build adherence history.
                                        </p>
                                        <Link
                                            href="/dashboard"
                                            className="mt-2 px-3.5 py-1.5 rounded-lg bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] text-xs font-semibold transition-colors"
                                        >
                                            Go to Dashboard
                                        </Link>
                                    </div>
                                ) : (
                                    <div className="h-[260px] w-full min-w-0">
                                        {mounted && (
                                            <ResponsiveContainer width="100%" height={260} minWidth={0}>
                                                <AreaChart data={data}>
                                                    <defs>
                                                        <linearGradient id="adherenceGradReal" x1="0" y1="0" x2="0" y2="1">
                                                            <stop offset="5%" stopColor="#1B6B78" stopOpacity={0.28} />
                                                            <stop offset="95%" stopColor="#1B6B78" stopOpacity={0.02} />
                                                        </linearGradient>
                                                    </defs>
                                                    <CartesianGrid stroke="rgba(123, 25, 40, 0.10)" strokeDasharray="3 3" vertical={false} />
                                                    <XAxis
                                                        dataKey="date"
                                                        tick={{ fontSize: 10, fill: '#8B313C' }}
                                                        tickLine={false}
                                                        axisLine={false}
                                                        tickFormatter={(d: string) => d.slice(5)}
                                                    />
                                                    <YAxis
                                                        domain={[0, 100]}
                                                        tick={{ fontSize: 10, fill: '#8B313C' }}
                                                        tickLine={false}
                                                        axisLine={false}
                                                    />
                                                    <Tooltip content={<ChartTooltip />} />
                                                    <Area
                                                        type="monotone"
                                                        dataKey="adherence"
                                                        stroke="#1B6B78"
                                                        fill="url(#adherenceGradReal)"
                                                        strokeWidth={2.25}
                                                        name="Adherence"
                                                    />
                                                </AreaChart>
                                            </ResponsiveContainer>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Subjective Scores Chart */}
                            <div className="p-6 rounded-2xl bg-[#FBF5EE] border border-[#7B1928]/14 shadow-xs space-y-4 min-w-0">
                                <div className="flex items-center justify-between flex-wrap gap-2">
                                    <div className="flex items-center space-x-2">
                                        <Activity className="w-4 h-4 text-[#7B1928]" />
                                        <h2 className="text-sm font-semibold text-[#7B1928]">Subjective Check-ins</h2>
                                    </div>
                                    <div className="flex items-center space-x-3 text-xs font-semibold">
                                        <span className="text-[#A82117]">Energy</span>
                                        <span className="text-[#7B1928]">Focus</span>
                                        <span className="text-[#1B6B78]">Sleep</span>
                                    </div>
                                </div>

                                {!stats.hasScores ? (
                                    <div className="h-[260px] flex flex-col items-center justify-center text-center space-y-2 border border-dashed border-[#7B1928]/20 rounded-xl p-6 bg-[#F8ECE1]/60">
                                        <p className="text-sm text-[#7B1928] font-semibold">No check-ins recorded yet</p>
                                        <p className="text-xs text-[#8B313C]">
                                            Log daily energy, focus, and sleep scores on the dashboard to see trends.
                                        </p>
                                        <Link
                                            href="/dashboard"
                                            className="mt-2 px-3.5 py-1.5 rounded-lg bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] text-xs font-semibold transition-colors"
                                        >
                                            Log Check-in
                                        </Link>
                                    </div>
                                ) : (
                                    <div className="h-[260px] w-full min-w-0">
                                        {mounted && (
                                            <ResponsiveContainer width="100%" height={260} minWidth={0}>
                                                <LineChart data={scoreChartData}>
                                                    <CartesianGrid stroke="rgba(123, 25, 40, 0.10)" strokeDasharray="3 3" vertical={false} />
                                                    <XAxis
                                                        dataKey="date"
                                                        tick={{ fontSize: 10, fill: '#8B313C' }}
                                                        tickLine={false}
                                                        axisLine={false}
                                                        tickFormatter={(d: string) => d.slice(5)}
                                                    />
                                                    <YAxis
                                                        domain={[0, 10]}
                                                        tick={{ fontSize: 10, fill: '#8B313C' }}
                                                        tickLine={false}
                                                        axisLine={false}
                                                    />
                                                    <Tooltip content={<ChartTooltip />} />
                                                    <Line
                                                        type="monotone"
                                                        dataKey="energy"
                                                        stroke="#C84B28"
                                                        strokeWidth={2.25}
                                                        dot={{ r: 3, fill: '#C84B28' }}
                                                        connectNulls
                                                        name="Energy"
                                                    />
                                                    <Line
                                                        type="monotone"
                                                        dataKey="focus"
                                                        stroke="#7B1928"
                                                        strokeWidth={2.25}
                                                        dot={{ r: 3, fill: '#7B1928' }}
                                                        connectNulls
                                                        name="Focus"
                                                    />
                                                    <Line
                                                        type="monotone"
                                                        dataKey="sleep"
                                                        stroke="#1B6B78"
                                                        strokeWidth={2.25}
                                                        dot={{ r: 3, fill: '#1B6B78' }}
                                                        connectNulls
                                                        name="Sleep"
                                                    />
                                                </LineChart>
                                            </ResponsiveContainer>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Stack & Biomarkers Summary */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <div className="p-6 rounded-2xl bg-[#FBF5EE] border border-[#7B1928]/14 shadow-xs space-y-4">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center space-x-2">
                                        <Pill className="w-4 h-4 text-[#7B1928]" />
                                        <h2 className="text-sm font-semibold text-[#7B1928]">Current Stack</h2>
                                    </div>
                                    <Link href="/library" className="text-xs font-semibold text-[#1B6B78] hover:text-[#7B1928] transition-colors">
                                        Manage
                                    </Link>
                                </div>

                                {supplements.length === 0 ? (
                                    <p className="text-xs text-[#8B313C] py-6 text-center">
                                        No supplements added yet. Visit the Library to add your stack.
                                    </p>
                                ) : (
                                    <div className="divide-y divide-[#7B1928]/10">
                                        {supplements.slice(0, 8).map((s) => (
                                            <div key={s.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                                                <div className="min-w-0">
                                                    <span className="font-semibold text-[#7B1928] block truncate">{s.name || 'Unnamed Supplement'}</span>
                                                    <span className="text-[#8B313C]">
                                                        {s.brand || 'Unbranded'}
                                                        {s.form ? ` • ${s.form}` : ''}
                                                    </span>
                                                </div>
                                                {s.category && (
                                                    <span className="px-2.5 py-0.5 rounded-md bg-[#F3DDD4] text-[#7B1928] border border-[#7B1928]/15 text-[11px] font-medium shrink-0">
                                                        {s.category}
                                                    </span>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="p-6 rounded-2xl bg-[#FBF5EE] border border-[#7B1928]/14 shadow-xs space-y-4">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center space-x-2">
                                        <FlaskConical className="w-4 h-4 text-[#1B6B78]" />
                                        <h2 className="text-sm font-semibold text-[#7B1928]">Latest Biomarkers</h2>
                                    </div>
                                    <Link href="/labs" className="text-xs font-semibold text-[#1B6B78] hover:text-[#7B1928] transition-colors">
                                        View Labs
                                    </Link>
                                </div>

                                {latestBiomarkers.length === 0 ? (
                                    <p className="text-xs text-[#8B313C] py-6 text-center">
                                        No biomarkers logged yet. Add bloodwork readings in Labs to track changes over time.
                                    </p>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        {latestBiomarkers.slice(0, 6).map((b) => (
                                            <div
                                                key={b.id}
                                                className="p-3 rounded-xl bg-[#F8ECE1] border border-[#7B1928]/12 space-y-1"
                                            >
                                                <span className="text-xs font-semibold text-[#7B1928] block truncate">
                                                    {b.name}
                                                </span>
                                                <span className="text-lg font-bold text-[#7B1928] block">
                                                    {b.value} <span className="text-xs font-medium text-[#8B313C]">{b.unit}</span>
                                                </span>
                                                <span className="text-[11px] text-[#8B313C] block">{b.record_date}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    )
}
