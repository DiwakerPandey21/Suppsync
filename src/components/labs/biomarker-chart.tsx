'use client'

import { useMemo, useSyncExternalStore } from 'react'
import {
    Area,
    AreaChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
    CartesianGrid,
} from 'recharts'

type Biomarker = {
    id: string
    name: string
    value: number
    unit: string
    record_date: string
    notes: string | null
}

interface BiomarkerChartProps {
    data: Biomarker[]
    timeRange: 'W' | 'M' | 'Q' | 'Y' | 'ALL'
}

const emptySubscribe = () => () => {}

function parseSafeDate(dateStr: string): Date | null {
    if (!dateStr) return null
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr)
    const parsed = isoMatch
        ? new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]))
        : new Date(dateStr)
    return Number.isNaN(parsed.getTime()) ? null : parsed
}

export function BiomarkerChart({ data, timeRange }: BiomarkerChartProps) {
    const isMounted = useSyncExternalStore(emptySubscribe, () => true, () => false)

    const chartData = useMemo(() => {
        const normalized = data
            .map((item) => {
                const parsedDate = parseSafeDate(item.record_date)
                const numericValue = Number(item.value)
                if (!parsedDate || !Number.isFinite(numericValue)) return null
                return {
                    ...item,
                    value: numericValue,
                    parsedDate,
                }
            })
            .filter((item): item is NonNullable<typeof item> => item !== null)
            .sort((a, b) => a.parsedDate.getTime() - b.parsedDate.getTime())

        const now = new Date()
        const filtered = normalized.filter((item) => {
            const diffTime = Math.abs(now.getTime() - item.parsedDate.getTime())
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

            if (timeRange === 'W') return diffDays <= 7
            if (timeRange === 'M') return diffDays <= 30
            if (timeRange === 'Q') return diffDays <= 90
            if (timeRange === 'Y') return diffDays <= 365
            return true
        })

        return filtered.map((item) => ({
            ...item,
            formattedDate: item.parsedDate.toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
            }),
        }))
    }, [data, timeRange])

    if (!isMounted) {
        return (
            <div className="w-full h-full flex items-center justify-center">
                <div className="w-full h-24 rounded-2xl bg-white/[0.06] border border-white/12 animate-pulse" />
            </div>
        )
    }

    if (chartData.length === 0) {
        return (
            <div className="w-full h-full flex items-center justify-center text-white/80 text-xs font-medium">
                No logs in this range.
            </div>
        )
    }

    if (chartData.length < 2) {
        return (
            <div className="w-full h-full flex items-center justify-center text-white/80 text-xs font-medium text-center p-4">
                Log one more result to see a trend.
            </div>
        )
    }

    const values = chartData.map((d) => d.value)
    const min = Math.min(...values)
    const max = Math.max(...values)
    const padding = (max - min) * 0.15 || max * 0.15 || 1

    return (
        <div className="w-full h-32 min-w-0">
            <ResponsiveContainer width="100%" height={128} minWidth={0}>
                <AreaChart data={chartData} margin={{ top: 10, right: 5, left: -25, bottom: 0 }}>
                    <defs>
                        <linearGradient id="havenBiomarkerGlow" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3cc4b4" stopOpacity={0.38} />
                            <stop offset="95%" stopColor="#3cc4b4" stopOpacity={0.02} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.10)" vertical={false} />
                    <XAxis
                        dataKey="formattedDate"
                        stroke="#9fb8ad"
                        tick={{ fill: 'rgba(255, 255, 255, 0.78)', fontSize: 10 }}
                        tickLine={false}
                        axisLine={false}
                        dy={6}
                    />
                    <YAxis
                        stroke="#9fb8ad"
                        tick={{ fill: 'rgba(255, 255, 255, 0.78)', fontSize: 10 }}
                        tickLine={false}
                        axisLine={false}
                        domain={[Math.max(0, min - padding), max + padding]}
                        tickFormatter={(val: number) => Math.round(val).toString()}
                    />
                    <Tooltip
                        content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                                const d = payload[0].payload as (typeof chartData)[0]
                                return (
                                    <div className="rounded-2xl bg-[#2c2f29]/95 border border-white/22 p-3 shadow-lg outline-none">
                                        <p className="text-[10px] font-semibold text-white/80 mb-1">{d.formattedDate}</p>
                                        <div className="flex items-baseline space-x-1.5">
                                            <span className="text-lg font-bold text-white leading-none tabular-nums">
                                                {d.value}
                                            </span>
                                            <span className="text-[10px] font-semibold text-[#7ee8d0]">
                                                {d.unit}
                                            </span>
                                        </div>
                                        {d.notes && (
                                            <p className="text-[10px] text-white/80 mt-1.5 max-w-[160px] leading-normal border-t border-white/14 pt-1.5">
                                                {d.notes}
                                            </p>
                                        )}
                                    </div>
                                )
                            }
                            return null
                        }}
                    />
                    <Area
                        type="monotone"
                        dataKey="value"
                        stroke="#7ee8d0"
                        strokeWidth={2.25}
                        fillOpacity={1}
                        fill="url(#havenBiomarkerGlow)"
                        dot={{ r: 3, fill: '#2c2f29', stroke: '#e3fbb0', strokeWidth: 1.5 }}
                        activeDot={{ r: 5, fill: '#e3fbb0', stroke: '#1d3a35', strokeWidth: 1.5 }}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    )
}
