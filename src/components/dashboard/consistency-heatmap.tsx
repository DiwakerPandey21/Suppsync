import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import { getLocalDateString } from '@/lib/stats-helpers'
import { CheckCircle2, TrendingUp } from 'lucide-react'

export type AdherenceData = {
    date: string // YYYY-MM-DD
    percentage: number // 0 to 100
}

interface ConsistencyHeatmapProps {
    data: AdherenceData[]
}

const WEEKDAY_LABELS = ['', 'Mon', '', 'Wed', '', 'Fri', ''] as const

export function ConsistencyHeatmap({ data }: ConsistencyHeatmapProps) {
    const safeData = useMemo(() => (Array.isArray(data) ? data : []), [data])

    const { days, calendarCells, averageAdherence, perfectDays } = useMemo(() => {
        const pctByDate = new Map<string, number>()
        for (const item of safeData) {
            if (!item || typeof item.date !== 'string') continue
            const key = item.date.trim().slice(0, 10)
            const pct = Number.isFinite(item.percentage)
                ? Math.min(100, Math.max(0, Math.round(item.percentage)))
                : 0
            pctByDate.set(key, pct)
        }

        const now = new Date()
        const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        const windowDays: Array<{
            date: string
            displayDate: string
            weekday: number
            percentage: number
            isToday: boolean
        }> = []

        for (let i = 27; i >= 0; i--) {
            const d = new Date(
                todayMidnight.getFullYear(),
                todayMidnight.getMonth(),
                todayMidnight.getDate() - i
            )
            const dateStr = getLocalDateString(d)
            const pct = pctByDate.get(dateStr) ?? 0

            windowDays.push({
                date: dateStr,
                displayDate: d.toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                }),
                weekday: d.getDay(), // 0 = Sun .. 6 = Sat
                percentage: pct,
                isToday: i === 0,
            })
        }

        const leadingEmpty = windowDays[0]?.weekday ?? 0
        const totalSlots = Math.ceil((leadingEmpty + windowDays.length) / 7) * 7
        const trailingEmpty = totalSlots - leadingEmpty - windowDays.length

        const cells: Array<(typeof windowDays)[number] | null> = [
            ...Array.from({ length: leadingEmpty }, () => null),
            ...windowDays,
            ...Array.from({ length: Math.max(0, trailingEmpty) }, () => null),
        ]

        const avg =
            safeData.length === 0
                ? 0
                : Math.round(windowDays.reduce((sum, day) => sum + day.percentage, 0) / windowDays.length)
        const perfect = windowDays.filter((d) => d.percentage === 100).length

        return {
            days: windowDays,
            calendarCells: cells,
            averageAdherence: avg,
            perfectDays: perfect,
        }
    }, [safeData])

    const getColorClass = (percentage: number) => {
        if (percentage === 0) return 'bg-[var(--hv-pill-bg)] border border-[var(--hv-line)]'
        if (percentage < 33) return 'bg-[#3cc4b4]/25 border border-[#3cc4b4]/45'
        if (percentage < 66) return 'bg-[#3cc4b4]/55 border border-[#3cc4b4]/75'
        if (percentage < 100) return 'bg-[#7ee8d0]/85 border border-[#3cc4b4]'
        return 'bg-[#e3fbb0] border border-[#7E9172]'
    }

    const weekCount = Math.max(4, Math.ceil(calendarCells.length / 7))

    return (
        <div className="w-full">
            <div className="bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-[28px] p-5 text-[var(--hv-text)]">
                <div className="flex justify-between items-end mb-5">
                    <div>
                        <h2 className="text-[12.5px] font-semibold text-[var(--hv-mute)] flex items-center gap-1.5">
                            <TrendingUp className="w-4 h-4 text-[var(--hv-accent-ink)]" />
                            <span>Consistency</span>
                        </h2>
                        <div className="flex items-baseline space-x-1.5 mt-1">
                            <span className="font-display text-3xl font-bold text-[var(--hv-text)] tabular-nums">{averageAdherence}%</span>
                            <span className="text-xs text-[var(--hv-mute)] font-medium">28d Avg</span>
                        </div>
                    </div>

                    <div className="text-right">
                        <div className="flex items-center justify-end text-[var(--hv-accent-warm)] space-x-1 mb-0.5">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span className="text-sm font-bold tabular-nums">{perfectDays}</span>
                        </div>
                        <span className="text-[11px] text-[var(--hv-mute)] font-medium">Perfect Days</span>
                    </div>
                </div>

                <div className="flex items-stretch gap-2" data-days-count={days.length}>
                    <div className="grid grid-rows-7 gap-1.5 text-[10px] text-[var(--hv-mute)] font-semibold pr-1 select-none">
                        {WEEKDAY_LABELS.map((label, rowIdx) => (
                            <div key={rowIdx} className="flex items-center justify-end h-full leading-none">
                                {label}
                            </div>
                        ))}
                    </div>

                    <div
                        className="flex-1 grid grid-rows-7 grid-flow-col gap-1.5"
                        style={{ gridTemplateColumns: `repeat(${weekCount}, minmax(0, 1fr))` }}
                    >
                        {calendarCells.map((day, idx) =>
                            day ? (
                                <div
                                    key={day.date}
                                    data-date={day.date}
                                    data-weekday={day.weekday}
                                    title={`${day.displayDate}: ${day.percentage}%`}
                                    className={cn(
                                        'w-full aspect-square max-h-7 rounded-[6px] relative transition-all duration-200 hover:brightness-110 cursor-help',
                                        getColorClass(day.percentage),
                                        day.isToday && 'ring-2 ring-[var(--hv-ring)] ring-offset-1 ring-offset-transparent'
                                    )}
                                />
                            ) : (
                                <div
                                    key={`pad-${idx}`}
                                    aria-hidden="true"
                                    className="w-full aspect-square max-h-7 rounded-[6px] bg-transparent"
                                />
                            )
                        )}
                    </div>
                </div>

                <div className="flex items-center justify-end mt-4 space-x-1.5 text-[11px] text-[var(--hv-mute)] font-medium">
                    <span>Less</span>
                    <div className="w-2.5 h-2.5 rounded-[3px] bg-[var(--hv-pill-bg)] border border-[var(--hv-line)]" />
                    <div className="w-2.5 h-2.5 rounded-[3px] bg-[#3cc4b4]/25 border border-[#3cc4b4]/45" />
                    <div className="w-2.5 h-2.5 rounded-[3px] bg-[#3cc4b4]/55 border border-[#3cc4b4]/75" />
                    <div className="w-2.5 h-2.5 rounded-[3px] bg-[#7ee8d0]/85 border border-[#3cc4b4]" />
                    <div className="w-2.5 h-2.5 rounded-[3px] bg-[#e3fbb0] border border-[#7E9172]" />
                    <span>More</span>
                </div>
            </div>
        </div>
    )
}
