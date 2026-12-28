import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import { CheckCircle2, TrendingUp } from 'lucide-react'

export type AdherenceData = {
    date: string // YYYY-MM-DD
    percentage: number // 0 to 100
}

interface ConsistencyHeatmapProps {
    data: AdherenceData[]
}

export function ConsistencyHeatmap({ data }: ConsistencyHeatmapProps) {
    const safeData = useMemo(() => (Array.isArray(data) ? data : []), [data])

    const days = useMemo(() => {
        const result = []
        for (let i = 27; i >= 0; i--) {
            const date = new Date()
            date.setDate(date.getDate() - i)
            const dateStr = date.toLocaleDateString('en-CA')
            const dayData = safeData.find(d => d.date === dateStr)
            const pct = dayData && Number.isFinite(dayData.percentage) ? dayData.percentage : 0

            result.push({
                date: dateStr,
                displayDate: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                percentage: pct,
                isToday: i === 0
            })
        }
        return result
    }, [safeData])

    const averageAdherence = useMemo(() => {
        if (safeData.length === 0) return 0
        const total = safeData.reduce((sum, day) => sum + (Number.isFinite(day.percentage) ? day.percentage : 0), 0)
        return Math.round(total / safeData.length)
    }, [safeData])

    const perfectDays = safeData.filter(d => d.percentage === 100).length

    const getColorClass = (percentage: number) => {
        if (percentage === 0) return 'bg-[#F3DDD4] border border-[#7B1928]/15'
        if (percentage < 33) return 'bg-[#E7BCAD] border border-[#9E5847]/40'
        if (percentage < 66) return 'bg-[#E6623D]/75 border border-[#C84B28]/60'
        if (percentage < 100) return 'bg-[#CF2D20]/85 border border-[#A82117]'
        return 'bg-[#7B1928] border border-[#54101B]'
    }

    return (
        <div className="w-full">
            <div className="bg-[#FBF5EE] border border-[#7B1928]/14 shadow-[0_6px_24px_rgba(123,25,40,0.06)] rounded-3xl p-5">
                <div className="flex justify-between items-end mb-6">
                    <div>
                        <h2 className="text-xs font-semibold text-[#8B313C] uppercase tracking-wider flex items-center">
                            <TrendingUp className="w-4 h-4 mr-1.5 text-[#7B1928]" />
                            Consistency
                        </h2>
                        <div className="flex items-baseline space-x-1 mt-1">
                            <span className="text-3xl font-black text-[#7B1928]">{averageAdherence}%</span>
                            <span className="text-xs text-[#8B313C] font-medium">Avg</span>
                        </div>
                    </div>

                    <div className="text-right">
                        <div className="flex items-center justify-end text-[#1B6B78] space-x-1 mb-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span className="text-sm font-bold">{perfectDays}</span>
                        </div>
                        <span className="text-[11px] text-[#8B313C] font-medium uppercase tracking-wider">Perfect Days</span>
                    </div>
                </div>

                <div className="flex space-x-2">
                    <div className="flex flex-col justify-around text-[10px] text-[#8B313C] font-semibold py-1 pr-1">
                        <span>Mon</span>
                        <span>Wed</span>
                        <span>Fri</span>
                    </div>

                    <div className="flex-1 grid grid-cols-7 grid-rows-4 gap-1.5 grid-flow-col">
                        {days.map((day) => (
                            <div
                                key={day.date}
                                title={`${day.displayDate}: ${day.percentage}%`}
                                className={cn(
                                    "w-full pt-[100%] rounded-sm relative transition-all duration-200 hover:brightness-95 cursor-help",
                                    getColorClass(day.percentage),
                                    day.isToday && "ring-2 ring-[#7B1928] ring-offset-1 ring-offset-[#FBF5EE]"
                                )}
                            />
                        ))}
                    </div>
                </div>

                <div className="flex items-center justify-end mt-4 space-x-1.5 text-[11px] text-[#8B313C] font-medium">
                    <span>Less</span>
                    <div className="w-2.5 h-2.5 rounded-[2px] bg-[#F3DDD4] border border-[#7B1928]/20" />
                    <div className="w-2.5 h-2.5 rounded-[2px] bg-[#E7BCAD] border border-[#9E5847]/40" />
                    <div className="w-2.5 h-2.5 rounded-[2px] bg-[#E6623D]/75 border border-[#C84B28]/60" />
                    <div className="w-2.5 h-2.5 rounded-[2px] bg-[#CF2D20]/85 border border-[#A82117]" />
                    <div className="w-2.5 h-2.5 rounded-[2px] bg-[#7B1928]" />
                    <span>More</span>
                </div>
            </div>
        </div>
    )
}
