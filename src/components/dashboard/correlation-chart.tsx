'use client'

import { useSyncExternalStore } from 'react'
import {
    Line,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
    CartesianGrid,
    ComposedChart,
    Bar
} from 'recharts'
import { Activity } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'

export type CorrelationData = {
    date: string
    displayDate: string
    adherence: number // 0-100%
    energy: number | null // 1-10
}

interface CorrelationChartProps {
    data: CorrelationData[]
}

const emptySubscribe = () => () => {}

export function CorrelationChart({ data }: CorrelationChartProps) {
    const isClient = useSyncExternalStore(emptySubscribe, () => true, () => false)

    const safeData = Array.isArray(data) ? data : []
    const adherenceDaysCount = safeData.filter(
        (d) => d && typeof d.adherence === 'number' && Number.isFinite(d.adherence) && d.adherence > 0
    ).length
    const checkInDaysCount = safeData.filter(
        (d) => d && typeof d.energy === 'number' && Number.isFinite(d.energy) && d.energy > 0
    ).length

    if (safeData.length === 0 || adherenceDaysCount < 2 || checkInDaysCount < 2) {
        return (
            <EmptyState
                className="py-8 px-5"
                icon={<Activity className="w-5 h-5" />}
                title="Adherence vs. Wellness Trends"
                description="Log at least 2 days of doses and Daily Check-Ins (Energy, Focus, Sleep) to plot adherence vs. wellness trends."
            />
        )
    }

    if (!isClient) {
        return (
            <div className="w-full">
                <div className="bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-[28px] p-5 h-[288px] flex items-center justify-center">
                    <div className="w-6 h-6 border-t-2 border-b-2 border-[var(--hv-accent-ink)] rounded-full animate-spin" />
                </div>
            </div>
        )
    }

    return (
        <div className="w-full">
            <div className="bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-[28px] p-5 text-[var(--hv-text)]">
                <div className="flex justify-between items-start gap-2 mb-6">
                    <div>
                        <h2 className="text-[12.5px] font-semibold text-[var(--hv-mute)] flex items-center gap-1.5">
                            <Activity className="w-4 h-4 text-[var(--hv-accent-ink)]" />
                            <span>Energy Correlation</span>
                        </h2>
                        <p className="text-xs text-[var(--hv-mute)] mt-1">Stack adherence vs. your daily energy score.</p>
                    </div>
                    <div className="flex flex-col items-end space-y-1 shrink-0">
                        <div className="flex items-center text-[11px] font-semibold text-[var(--hv-accent-ink)]">
                            <div className="w-2.5 h-2.5 rounded bg-[#3cc4b4] mr-1.5" />
                            Adherence %
                        </div>
                        <div className="flex items-center text-[11px] font-semibold text-[var(--hv-accent-warm)]">
                            <div className="w-2.5 h-2.5 rounded-full bg-[var(--hv-accent-warm)] mr-1.5" />
                            Energy (1-10)
                        </div>
                    </div>
                </div>

                <div className="w-full h-48 min-w-0">
                    <ResponsiveContainer width="100%" height={192} minWidth={0}>
                        <ComposedChart data={safeData} margin={{ top: 10, right: 0, left: -25, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(128, 128, 128, 0.22)" vertical={false} />
                            <XAxis
                                dataKey="displayDate"
                                stroke="var(--hv-mute)"
                                tick={{ fill: 'var(--hv-mute)', fontSize: 10 }}
                                fontSize={10}
                                tickLine={false}
                                axisLine={false}
                                dy={10}
                                tickFormatter={(val, index) => index % 7 === 0 ? val : ''}
                            />
                            <YAxis
                                yAxisId="left"
                                stroke="var(--hv-mute)"
                                tick={{ fill: 'var(--hv-mute)', fontSize: 10 }}
                                fontSize={10}
                                tickLine={false}
                                axisLine={false}
                                domain={[0, 100]}
                                tickFormatter={(val) => `${val}%`}
                            />
                            <YAxis
                                yAxisId="right"
                                orientation="right"
                                stroke="var(--hv-mute)"
                                tick={{ fill: 'var(--hv-mute)', fontSize: 10 }}
                                fontSize={10}
                                tickLine={false}
                                axisLine={false}
                                domain={[0, 10]}
                                tickFormatter={(val) => val.toString()}
                            />

                            <Tooltip
                                cursor={{ fill: 'rgba(128, 128, 128, 0.12)' }}
                                content={({ active, payload }) => {
                                    if (active && payload && payload.length) {
                                        const d = payload[0].payload as CorrelationData
                                        return (
                                            <div className="hv-glass hv-strong border border-[var(--hv-glass-border)] p-3 rounded-2xl shadow-xl text-[var(--hv-text)]">
                                                <p className="text-xs text-[var(--hv-mute)] font-semibold mb-2">{d.displayDate}</p>
                                                <div className="space-y-1">
                                                    <div className="flex justify-between items-center space-x-6">
                                                        <span className="text-[11px] text-[var(--hv-accent-ink)] font-semibold">Adherence</span>
                                                        <span className="text-sm font-bold text-[var(--hv-text)] tabular-nums">{d.adherence}%</span>
                                                    </div>
                                                    <div className="flex justify-between items-center space-x-6">
                                                        <span className="text-[11px] text-[var(--hv-accent-warm)] font-semibold">Energy</span>
                                                        <span className="text-sm font-bold text-[var(--hv-text)] tabular-nums">{d.energy ? `${d.energy}/10` : 'N/A'}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        )
                                    }
                                    return null
                                }}
                            />

                            <Bar
                                yAxisId="left"
                                dataKey="adherence"
                                fill="#3cc4b4"
                                fillOpacity={0.75}
                                radius={[4, 4, 0, 0]}
                                barSize={12}
                            />

                            <Line
                                yAxisId="right"
                                type="monotone"
                                dataKey="energy"
                                stroke="var(--hv-accent-warm)"
                                strokeWidth={3}
                                connectNulls={true}
                                dot={{ r: 3, fill: 'var(--hv-glass-strong)', stroke: 'var(--hv-accent-warm)', strokeWidth: 2 }}
                                activeDot={{ r: 6, fill: 'var(--hv-accent-warm)', stroke: 'var(--hv-btn-ink)', strokeWidth: 2 }}
                            />
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    )
}
