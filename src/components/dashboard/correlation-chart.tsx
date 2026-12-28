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

    if (!data || data.length === 0) return null

    if (!isClient) {
        return (
            <div className="w-full">
                <div className="bg-slate-900/70 border border-white/[0.08] rounded-3xl p-5 h-[288px] flex items-center justify-center">
                    <div className="w-6 h-6 border-t-2 border-b-2 border-blue-500 rounded-full animate-spin" />
                </div>
            </div>
        )
    }

    return (
        <div className="w-full">
            <div className="bg-slate-900/70 border border-white/[0.08] rounded-3xl p-5">
                <div className="flex justify-between items-start mb-6">
                    <div>
                        <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center">
                            <Activity className="w-4 h-4 mr-1.5" />
                            Energy Correlation
                        </h2>
                        <p className="text-xs text-slate-500 mt-1">Stack adherence vs. your daily energy score.</p>
                    </div>
                    <div className="flex flex-col items-end space-y-1">
                        <div className="flex items-center text-[11px] font-semibold text-blue-400">
                            <div className="w-2 h-2 rounded bg-blue-500 mr-1.5 opacity-40" />
                            Adherence %
                        </div>
                        <div className="flex items-center text-[11px] font-semibold text-amber-400">
                            <div className="w-2 h-2 rounded-full bg-amber-500 mr-1.5" />
                            Energy (1-10)
                        </div>
                    </div>
                </div>

                <div className="w-full h-48 min-w-0">
                    <ResponsiveContainer width="100%" height={192} minWidth={0}>
                        <ComposedChart data={data} margin={{ top: 10, right: 0, left: -25, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                            <XAxis
                                dataKey="displayDate"
                                stroke="#475569"
                                fontSize={10}
                                tickLine={false}
                                axisLine={false}
                                dy={10}
                                tickFormatter={(val, index) => index % 7 === 0 ? val : ''}
                            />
                            <YAxis
                                yAxisId="left"
                                stroke="#475569"
                                fontSize={10}
                                tickLine={false}
                                axisLine={false}
                                domain={[0, 100]}
                                tickFormatter={(val) => `${val}%`}
                            />
                            <YAxis
                                yAxisId="right"
                                orientation="right"
                                stroke="#475569"
                                fontSize={10}
                                tickLine={false}
                                axisLine={false}
                                domain={[0, 10]}
                                tickFormatter={(val) => val.toString()}
                            />

                            <Tooltip
                                cursor={{ fill: '#1e293b', opacity: 0.4 }}
                                content={({ active, payload }) => {
                                    if (active && payload && payload.length) {
                                        const d = payload[0].payload as CorrelationData
                                        return (
                                            <div className="bg-[#0F172A] border border-slate-700 p-3 rounded-xl shadow-2xl">
                                                <p className="text-xs text-slate-400 font-bold mb-2">{d.displayDate}</p>
                                                <div className="space-y-1">
                                                    <div className="flex justify-between items-center space-x-6">
                                                        <span className="text-[11px] text-blue-400 font-bold uppercase">Adherence</span>
                                                        <span className="text-sm font-black text-white">{d.adherence}%</span>
                                                    </div>
                                                    <div className="flex justify-between items-center space-x-6">
                                                        <span className="text-[11px] text-amber-500 font-bold uppercase">Energy</span>
                                                        <span className="text-sm font-black text-white">{d.energy ? `${d.energy}/10` : 'N/A'}</span>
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
                                fill="#3b82f6"
                                opacity={0.2}
                                radius={[4, 4, 0, 0]}
                                barSize={12}
                            />

                            <Line
                                yAxisId="right"
                                type="monotone"
                                dataKey="energy"
                                stroke="#eab308"
                                strokeWidth={3}
                                connectNulls={true}
                                dot={{ r: 3, fill: '#0F172A', stroke: '#eab308', strokeWidth: 2 }}
                                activeDot={{ r: 6, fill: '#eab308', stroke: '#fff', strokeWidth: 2 }}
                            />
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    )
}
