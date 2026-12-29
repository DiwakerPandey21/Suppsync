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
                className="rounded-3xl py-8 px-5"
                icon={<Activity className="w-5 h-5 text-[#2D4B3A]" />}
                title="Adherence vs. Wellness Trends"
                description="Log at least 2 days of doses and Daily Check-Ins (Energy, Focus, Sleep) to plot adherence vs. wellness trends."
            />
        )
    }

    if (!isClient) {
        return (
            <div className="w-full">
                <div className="bg-[#FCF9F2] border border-[#2D4B3A]/14 shadow-[0_6px_24px_rgba(45, 75, 58,0.06)] rounded-3xl p-5 h-[288px] flex items-center justify-center">
                    <div className="w-6 h-6 border-t-2 border-b-2 border-[#2D4B3A] rounded-full animate-spin" />
                </div>
            </div>
        )
    }

    return (
        <div className="w-full">
            <div className="bg-[#FCF9F2] border border-[#2D4B3A]/14 shadow-[0_6px_24px_rgba(45, 75, 58,0.06)] rounded-3xl p-5">
                <div className="flex justify-between items-start gap-2 mb-6">
                    <div>
                        <h2 className="text-xs font-semibold text-[#4A5D4D] uppercase tracking-wider flex items-center">
                            <Activity className="w-4 h-4 mr-1.5 text-[#2D4B3A]" />
                            Energy Correlation
                        </h2>
                        <p className="text-xs text-[#4A5D4D] mt-1">Stack adherence vs. your daily energy score.</p>
                    </div>
                    <div className="flex flex-col items-end space-y-1 shrink-0">
                        <div className="flex items-center text-[11px] font-semibold text-[#445642]">
                            <div className="w-2.5 h-2.5 rounded bg-[#445642] mr-1.5" />
                            Adherence %
                        </div>
                        <div className="flex items-center text-[11px] font-semibold text-[#7D2A1B]">
                            <div className="w-2.5 h-2.5 rounded-full bg-[#9A3422] mr-1.5" />
                            Energy (1-10)
                        </div>
                    </div>
                </div>

                <div className="w-full h-48 min-w-0">
                    <ResponsiveContainer width="100%" height={192} minWidth={0}>
                        <ComposedChart data={safeData} margin={{ top: 10, right: 0, left: -25, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(45, 75, 58, 0.14)" vertical={false} />
                            <XAxis
                                dataKey="displayDate"
                                stroke="#4A5D4D"
                                fontSize={10}
                                tickLine={false}
                                axisLine={false}
                                dy={10}
                                tickFormatter={(val, index) => index % 7 === 0 ? val : ''}
                            />
                            <YAxis
                                yAxisId="left"
                                stroke="#4A5D4D"
                                fontSize={10}
                                tickLine={false}
                                axisLine={false}
                                domain={[0, 100]}
                                tickFormatter={(val) => `${val}%`}
                            />
                            <YAxis
                                yAxisId="right"
                                orientation="right"
                                stroke="#4A5D4D"
                                fontSize={10}
                                tickLine={false}
                                axisLine={false}
                                domain={[0, 10]}
                                tickFormatter={(val) => val.toString()}
                            />

                            <Tooltip
                                cursor={{ fill: '#D5DFCE', opacity: 0.25 }}
                                content={({ active, payload }) => {
                                    if (active && payload && payload.length) {
                                        const d = payload[0].payload as CorrelationData
                                        return (
                                            <div className="bg-[#FCF9F2] border border-[#2D4B3A]/25 p-3 rounded-xl shadow-xl">
                                                <p className="text-xs text-[#4A5D4D] font-bold mb-2">{d.displayDate}</p>
                                                <div className="space-y-1">
                                                    <div className="flex justify-between items-center space-x-6">
                                                        <span className="text-[11px] text-[#445642] font-bold uppercase">Adherence</span>
                                                        <span className="text-sm font-black text-[#2D4B3A]">{d.adherence}%</span>
                                                    </div>
                                                    <div className="flex justify-between items-center space-x-6">
                                                        <span className="text-[11px] text-[#7D2A1B] font-bold uppercase">Energy</span>
                                                        <span className="text-sm font-black text-[#2D4B3A]">{d.energy ? `${d.energy}/10` : 'N/A'}</span>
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
                                fill="#445642"
                                fillOpacity={0.78}
                                radius={[4, 4, 0, 0]}
                                barSize={12}
                            />

                            <Line
                                yAxisId="right"
                                type="monotone"
                                dataKey="energy"
                                stroke="#9A3422"
                                strokeWidth={3}
                                connectNulls={true}
                                dot={{ r: 3, fill: '#FCF9F2', stroke: '#9A3422', strokeWidth: 2 }}
                                activeDot={{ r: 6, fill: '#9A3422', stroke: '#FCF9F2', strokeWidth: 2 }}
                            />
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    )
}
