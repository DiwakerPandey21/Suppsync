'use client'

import { Activity, ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { BiomarkerChart } from '@/components/labs/biomarker-chart'
import { cn } from '@/lib/utils'

export type BiomarkerRecord = {
    id: string
    name: string
    value: number
    unit: string
    record_date: string
    notes: string | null
}

export type BiomarkerReferenceInfo = {
    min?: number
    max?: number
    range: string
    unit: string
    desc: string
}

export type BiomarkerEvaluation = {
    label: string
    tone: 'positive' | 'warning' | 'neutral'
}

interface BiomarkerCardProps {
    name: string
    history: BiomarkerRecord[]
    rangeInfo: BiomarkerReferenceInfo
    evaluation: BiomarkerEvaluation
    formattedLatestDate: string
    timeRange: 'W' | 'M' | 'Q' | 'Y' | 'ALL'
    onTimeRangeChange: (scale: 'W' | 'M' | 'Q' | 'Y' | 'ALL') => void
}

export function BiomarkerCard({
    name,
    history,
    rangeInfo,
    evaluation,
    formattedLatestDate,
    timeRange,
    onTimeRangeChange,
}: BiomarkerCardProps) {
    const latest = history[0]
    const rawLatestVal = Number(latest?.value ?? 0)
    const safeLatestVal = Number.isFinite(rawLatestVal) ? rawLatestVal : 0
    const unitLabel = latest?.unit || rangeInfo.unit

    const differenceMetrics = (() => {
        if (history.length < 2) return null
        const prev = Number(history[1]?.value)
        if (!Number.isFinite(prev) || prev === 0) return null
        const diff = safeLatestVal - prev
        const percent = Math.round((diff / prev) * 100)
        return { diff, percent }
    })()

    const barGeometry = (() => {
        if (
            rangeInfo.min === undefined ||
            rangeInfo.max === undefined ||
            rangeInfo.max <= rangeInfo.min
        ) {
            return null
        }
        const span = rangeInfo.max - rangeInfo.min
        const scaleMin = Math.max(0, rangeInfo.min - span * 0.5)
        const scaleMax = rangeInfo.max + span * 0.5
        const totalSpan = Math.max(0.0001, scaleMax - scaleMin)
        const zoneLeftPct = Math.max(0, Math.min(100, ((rangeInfo.min - scaleMin) / totalSpan) * 100))
        const zoneRightPct = Math.max(0, Math.min(100, ((rangeInfo.max - scaleMin) / totalSpan) * 100))
        const zoneWidthPct = Math.max(6, zoneRightPct - zoneLeftPct)
        const dotPct = Math.max(3, Math.min(97, ((safeLatestVal - scaleMin) / totalSpan) * 100))
        return {
            zoneLeftPct,
            zoneWidthPct,
            dotPct,
            minLabel: rangeInfo.min,
            maxLabel: rangeInfo.max,
        }
    })()

    return (
        <div className="bg-[#FBF5EE] border border-[#7B1928]/16 rounded-[var(--radius-card)] p-5 sm:p-6 flex flex-col justify-between min-h-[340px] min-w-0 shadow-[var(--shadow-card)]">
            <div className="space-y-4">
                {/* Header: Name, Date, Value & Trend Badge */}
                <div className="flex justify-between items-start gap-3">
                    <div className="flex items-center space-x-3 min-w-0">
                        <div className="w-10 h-10 bg-[#E5F9FC] rounded-xl flex items-center justify-center border border-[#1B6B78]/20 shrink-0">
                            <Activity className="w-5 h-5 text-[#1B6B78]" />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="font-bold text-[#7B1928] text-sm truncate">{name}</h3>
                                <span
                                    className={cn(
                                        'text-[10px] font-semibold px-2 py-0.5 rounded-full',
                                        evaluation.tone === 'positive'
                                            ? 'bg-[#E5F9FC] text-[#1B6B78] border border-[#1B6B78]/25'
                                            : evaluation.tone === 'warning'
                                            ? 'bg-[#E7BCAD]/65 text-[#3D0B13] border border-[#7B1928]/25'
                                            : 'bg-[#F3DDD4] text-[#7B1928] border border-[#7B1928]/15'
                                    )}
                                >
                                    {evaluation.label}
                                </span>
                            </div>
                            <span className="text-[11px] text-[#8B313C] block mt-0.5">
                                Latest draw: {formattedLatestDate}
                            </span>
                        </div>
                    </div>

                    <div className="flex flex-col items-end shrink-0">
                        <div className="flex items-baseline space-x-1 bg-[#E5F9FC] border border-[#1B6B78]/25 px-3 py-1 rounded-xl">
                            <span className="text-lg font-bold text-[#7B1928] leading-none tabular-nums">
                                {safeLatestVal}
                            </span>
                            {unitLabel && (
                                <span className="text-[11px] font-semibold text-[#1B6B78]">
                                    {unitLabel}
                                </span>
                            )}
                        </div>

                        {differenceMetrics ? (
                            <span
                                className={cn(
                                    'text-[11px] font-semibold mt-1.5 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full border',
                                    differenceMetrics.diff === 0
                                        ? 'bg-[#F3DDD4] text-[#7B1928] border-[#7B1928]/15'
                                        : differenceMetrics.diff > 0
                                        ? 'bg-[#E5F9FC] text-[#1B6B78] border-[#1B6B78]/25'
                                        : 'bg-[#CF2D20]/10 text-[#A82117] border-[#CF2D20]/25'
                                )}
                            >
                                {differenceMetrics.diff === 0 ? (
                                    <Minus className="w-3 h-3" />
                                ) : differenceMetrics.diff > 0 ? (
                                    <ArrowUpRight className="w-3 h-3" />
                                ) : (
                                    <ArrowDownRight className="w-3 h-3" />
                                )}
                                <span>
                                    {differenceMetrics.diff > 0 ? '+' : ''}
                                    {differenceMetrics.percent}% vs previous
                                </span>
                            </span>
                        ) : (
                            <span className="text-[11px] text-[#8B313C] mt-1.5">First reading</span>
                        )}
                    </div>
                </div>

                {/* Visual Reference Range Bar */}
                <div className="p-3 rounded-xl bg-[#F8ECE1] border border-[#7B1928]/12 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-[#8B313C]">Reference Range</span>
                        <span className="font-semibold text-[#7B1928] font-mono">
                            {rangeInfo.range} {rangeInfo.unit}
                        </span>
                    </div>

                    {barGeometry ? (
                        <div className="space-y-1.5">
                            <div
                                className="relative h-2.5 w-full rounded-full bg-[#F3DDD4] border border-[#7B1928]/15 overflow-visible"
                                aria-label={`Reference range ${rangeInfo.range} ${rangeInfo.unit}, current ${safeLatestVal}`}
                            >
                                <div
                                    className="absolute top-0 bottom-0 rounded-full bg-[#E5F9FC] border border-[#1B6B78]/45"
                                    style={{
                                        left: `${barGeometry.zoneLeftPct}%`,
                                        width: `${barGeometry.zoneWidthPct}%`,
                                    }}
                                />
                                <div
                                    className={cn(
                                        'absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full border-2 border-[#FBF5EE] shadow-sm',
                                        evaluation.tone === 'warning' ? 'bg-[#A82117]' : 'bg-[#1B6B78]'
                                    )}
                                    style={{ left: `${barGeometry.dotPct}%` }}
                                    title={`${safeLatestVal} ${unitLabel}`}
                                />
                            </div>
                            <div className="flex justify-between text-[10px] font-mono text-[#8B313C]">
                                <span>Min {barGeometry.minLabel}</span>
                                <span>
                                    Prev:{' '}
                                    {history[1] ? `${history[1].value} ${history[1].unit}` : 'None'}
                                </span>
                                <span>Max {barGeometry.maxLabel}</span>
                            </div>
                        </div>
                    ) : (
                        <div className="flex items-center justify-between text-[11px] text-[#8B313C]">
                            <span>Custom marker bounds</span>
                            <span className="font-mono text-[#7B1928]">
                                Prev: {history[1] ? `${history[1].value} ${history[1].unit}` : 'None'}
                            </span>
                        </div>
                    )}
                </div>

                <p className="text-xs text-[#8B313C] leading-normal">{rangeInfo.desc}</p>
            </div>

            {/* Chart & Time Scale */}
            <div className="space-y-3 mt-4 pt-3 border-t border-[#7B1928]/12">
                <div className="flex justify-between items-center text-xs text-[#8B313C]">
                    <span className="font-medium">History ({history.length})</span>
                    <div className="flex items-center gap-0.5 bg-[#F8ECE1] border border-[#7B1928]/16 p-0.5 rounded-lg">
                        {(['W', 'M', 'Q', 'Y', 'ALL'] as const).map((scale) => (
                            <button
                                key={scale}
                                type="button"
                                onClick={() => onTimeRangeChange(scale)}
                                className={cn(
                                    'min-w-[28px] min-h-[28px] px-2 py-1 inline-flex items-center justify-center rounded text-[11px] font-semibold cursor-pointer transition-colors',
                                    timeRange === scale
                                        ? 'bg-[#7B1928] text-[#F8ECE1]'
                                        : 'text-[#8B313C] hover:text-[#7B1928]'
                                )}
                            >
                                {scale}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="w-full h-32 min-w-0">
                    <BiomarkerChart data={history} timeRange={timeRange} />
                </div>
            </div>
        </div>
    )
}
