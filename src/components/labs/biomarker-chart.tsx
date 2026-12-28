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

export function BiomarkerChart({ data, timeRange }: BiomarkerChartProps) {
    const isMounted = useSyncExternalStore(emptySubscribe, () => true, () => false)

    const chartData = useMemo(() => {
        const sorted = [...data].sort(
            (a, b) => new Date(a.record_date).getTime() - new Date(b.record_date).getTime()
        )

        const now = new Date()
        const filtered = sorted.filter((item) => {
            const date = new Date(item.record_date)
            const diffTime = Math.abs(now.getTime() - date.getTime())
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

            if (timeRange === 'W') return diffDays <= 7
            if (timeRange === 'M') return diffDays <= 30
            if (timeRange === 'Q') return diffDays <= 90
            if (timeRange === 'Y') return diffDays <= 365
            return true
        })

        return filtered.map((item) => ({
            ...item,
            formattedDate: new Date(item.record_date).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
            }),
        }))
    }, [data, timeRange])

    if (!isMounted) {
        return (
            <div className="w-full h-full flex items-center justify-center">
                <div className="w-5 h-5 border-t-2 border-b-2 border-indigo-500 rounded-full animate-spin" />
            </div>
        )
    }

    if (chartData.length === 0) {
        return (
            <div className="w-full h-full flex items-center justify-center text-slate-500 text-xs font-medium">
                No logs in this range.
            </div>
        )
    }

    if (chartData.length < 2) {
        return (
            <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs font-medium text-center p-4">
                Log one more result to see a trend.
            </div>
        )
    }

    const values = chartData.map((d) => d.value)
    const min = Math.min(...values)
    const max = Math.max(...values)
    const padding = (max - min) * 0.15 || max * 0.15

    return (
        <div className="w-full h-32 min-w-0">
            <ResponsiveContainer width="100%" height={128} minWidth={180}>
                <AreaChart data={chartData} margin={{ top: 10, right: 5, left: -25, bottom: 0 }}>
                    <defs>
                        <linearGradient id="chartGlow" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                    <XAxis
                        dataKey="formattedDate"
                        stroke="rgba(255, 255, 255, 0.3)"
                        fontSize={10}
                        tickLine={false}
                        axisLine={false}
                        dy={6}
                    />
                    <YAxis
                        stroke="rgba(255, 255, 255, 0.3)"
                        fontSize={10}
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
                                    <div className="bg-[#0b0c1e] border border-white/[0.08] p-3 rounded-xl shadow-2xl outline-none">
                                        <p className="text-[10px] font-semibold text-slate-400 mb-1">{d.formattedDate}</p>
                                        <div className="flex items-baseline space-x-1.5">
                                            <span className="text-lg font-bold text-white leading-none">{d.value}</span>
                                            <span className="text-[10px] font-semibold text-blue-400">{d.unit}</span>
                                        </div>
                                        {d.notes && (
                                            <p className="text-[10px] text-slate-400 mt-1.5 max-w-[160px] leading-normal border-t border-white/[0.06] pt-1.5">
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
                        stroke="#3b82f6"
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#chartGlow)"
                        dot={{ r: 3, fill: '#070b14', stroke: '#3b82f6', strokeWidth: 1.5 }}
                        activeDot={{ r: 5, fill: '#3b82f6', stroke: '#fff', strokeWidth: 1.5 }}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    )
}
