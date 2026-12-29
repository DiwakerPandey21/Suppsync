'use client'

import { useState } from 'react'
import {
    Activity,
    AlertTriangle,
    ArrowDownRight,
    ArrowUpRight,
    CheckCircle2,
    Minus,
    Pencil,
    RotateCcw,
} from 'lucide-react'
import { BiomarkerChart } from '@/components/labs/biomarker-chart'
import { Card } from '@/components/haven/haven-controls'
import { Button } from '@/components/ui/button'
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
    isCustomRange?: boolean
    onSaveCustomRange?: (patch: { min?: number; max?: number; unit?: string }) => void
    onResetCustomRange?: () => void
}

export function BiomarkerCard({
    name,
    history,
    rangeInfo,
    evaluation,
    formattedLatestDate,
    timeRange,
    onTimeRangeChange,
    isCustomRange = false,
    onSaveCustomRange,
    onResetCustomRange,
}: BiomarkerCardProps) {
    const latest = history[0]
    const rawLatestVal = Number(latest?.value ?? 0)
    const safeLatestVal = Number.isFinite(rawLatestVal) ? rawLatestVal : 0
    const unitLabel = latest?.unit || rangeInfo.unit

    const [isEditingRange, setIsEditingRange] = useState(false)
    const [editMin, setEditMin] = useState(rangeInfo.min !== undefined ? String(rangeInfo.min) : '')
    const [editMax, setEditMax] = useState(rangeInfo.max !== undefined ? String(rangeInfo.max) : '')
    const [editUnit, setEditUnit] = useState(rangeInfo.unit || unitLabel || '')
    const [rangeError, setRangeError] = useState<string | null>(null)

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

    const openRangeEditor = () => {
        setEditMin(rangeInfo.min !== undefined ? String(rangeInfo.min) : '')
        setEditMax(rangeInfo.max !== undefined ? String(rangeInfo.max) : '')
        setEditUnit(rangeInfo.unit || unitLabel || '')
        setRangeError(null)
        setIsEditingRange(true)
    }

    const handleSaveRange = () => {
        if (!onSaveCustomRange) return
        const parsedMin = editMin.trim() === '' ? undefined : Number(editMin)
        const parsedMax = editMax.trim() === '' ? undefined : Number(editMax)

        if (parsedMin !== undefined && !Number.isFinite(parsedMin)) {
            setRangeError('Minimum bound must be a valid number.')
            return
        }
        if (parsedMax !== undefined && !Number.isFinite(parsedMax)) {
            setRangeError('Maximum bound must be a valid number.')
            return
        }
        if (parsedMin !== undefined && parsedMax !== undefined && parsedMin >= parsedMax) {
            setRangeError('Minimum bound must be lower than maximum bound.')
            return
        }
        if (parsedMin === undefined && parsedMax === undefined) {
            setRangeError('Enter at least a minimum or maximum report limit.')
            return
        }

        onSaveCustomRange({
            min: parsedMin,
            max: parsedMax,
            unit: editUnit.trim() || undefined,
        })
        setRangeError(null)
        setIsEditingRange(false)
    }

    return (
        <Card className="flex flex-col justify-between min-h-[340px] min-w-0 text-white">
            <div className="space-y-4">
                {/* Header: Name, Date, Value & Trend Badge */}
                <div className="flex justify-between items-start gap-3">
                    <div className="flex items-center space-x-3 min-w-0">
                        <div className="w-10 h-10 bg-white/10 rounded-2xl flex items-center justify-center border border-white/16 shrink-0">
                            <Activity className="w-5 h-5 text-[#7ee8d0]" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="font-semibold text-white text-[16px] truncate">{name}</h3>
                                <span
                                    className={cn(
                                        'inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border',
                                        evaluation.tone === 'positive'
                                            ? 'bg-[#3cc4b4]/20 text-[#e3fbb0] border-[#7ee8d0]/35'
                                            : evaluation.tone === 'warning'
                                            ? 'bg-[#e56b5e]/20 text-[#ffd0ca] border-[#ffd0ca]/35'
                                            : 'bg-white/10 text-white/85 border-white/18'
                                    )}
                                >
                                    {evaluation.tone === 'positive' ? (
                                        <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                                    ) : evaluation.tone === 'warning' ? (
                                        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                                    ) : null}
                                    <span>{evaluation.label}</span>
                                </span>
                            </div>
                            <span className="text-[12px] text-white/80 block mt-0.5">
                                Latest draw: {formattedLatestDate}
                            </span>
                        </div>
                    </div>

                    <div className="flex flex-col items-end shrink-0">
                        <div className="flex items-baseline space-x-1 bg-white/12 border border-white/18 px-3 py-1.5 rounded-2xl">
                            <span className="text-lg font-bold text-white leading-none tabular-nums">
                                {safeLatestVal}
                            </span>
                            {unitLabel && (
                                <span className="text-[11px] font-semibold text-[#7ee8d0]">
                                    {unitLabel}
                                </span>
                            )}
                        </div>

                        {differenceMetrics ? (
                            <span
                                className={cn(
                                    'text-[11px] font-semibold mt-1.5 inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full border tabular-nums',
                                    differenceMetrics.diff === 0
                                        ? 'bg-white/10 text-white/85 border-white/16'
                                        : differenceMetrics.diff > 0
                                        ? 'bg-[#3cc4b4]/18 text-[#e3fbb0] border-[#7ee8d0]/30'
                                        : 'bg-[#e56b5e]/16 text-[#ffd0ca] border-[#ffd0ca]/30'
                                )}
                            >
                                {differenceMetrics.diff === 0 ? (
                                    <Minus className="w-3 h-3" aria-hidden="true" />
                                ) : differenceMetrics.diff > 0 ? (
                                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                                ) : (
                                    <ArrowDownRight className="w-3 h-3" aria-hidden="true" />
                                )}
                                <span>
                                    {differenceMetrics.diff > 0 ? '+' : ''}
                                    {differenceMetrics.percent}% vs previous
                                </span>
                            </span>
                        ) : (
                            <span className="text-[11px] text-white/75 mt-1.5">First reading</span>
                        )}
                    </div>
                </div>

                {/* Out-of-range guidance (verbatim required copy + icon, never color alone) */}
                {evaluation.tone === 'warning' && (
                    <div
                        role="status"
                        className="flex items-start gap-2 rounded-2xl bg-[#e56b5e]/16 border border-[#ffd0ca]/35 px-3.5 py-2.5 text-xs font-medium text-[#ffd0ca]"
                    >
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Outside the reference range. Discuss it with a doctor.</span>
                    </div>
                )}

                {/* Visual Reference Range Bar + Editable Report Range */}
                <div className="p-3.5 rounded-2xl bg-white/[0.06] border border-white/12 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11.5px]">
                        <div className="flex items-center gap-2 min-w-0">
                            <span className="font-medium text-white/80">
                                {isCustomRange ? 'Lab report range' : 'Reference range'}
                            </span>
                            {isCustomRange && (
                                <span className="px-2 py-0.5 rounded-full bg-[#3cc4b4]/20 border border-[#7ee8d0]/30 text-[10px] font-semibold text-[#e3fbb0]">
                                    Report
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <span className="font-semibold text-white font-mono tabular-nums">
                                {rangeInfo.range} {rangeInfo.unit}
                            </span>
                            {onSaveCustomRange && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        isEditingRange ? setIsEditingRange(false) : openRangeEditor()
                                    }
                                    aria-label={`Edit reference range for ${name}`}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/18 border border-white/16 text-[10.5px] font-semibold text-white/90 transition-colors cursor-pointer"
                                >
                                    <Pencil className="w-2.5 h-2.5" aria-hidden="true" />
                                    <span>{isEditingRange ? 'Close' : 'Edit range'}</span>
                                </button>
                            )}
                        </div>
                    </div>

                    {isEditingRange && onSaveCustomRange && (
                        <div className="p-3 rounded-2xl bg-white/[0.06] border border-white/16 space-y-2.5">
                            <p className="text-[11px] text-white/80">
                                Enter the reference range printed on your lab report.
                            </p>
                            <div className="grid grid-cols-3 gap-2">
                                <div>
                                    <label
                                        htmlFor={`min-${name}`}
                                        className="block text-[10px] text-white/75 mb-1"
                                    >
                                        Min
                                    </label>
                                    <input
                                        id={`min-${name}`}
                                        type="number"
                                        step="0.01"
                                        value={editMin}
                                        onChange={(e) => setEditMin(e.target.value)}
                                        placeholder="Min"
                                        className="w-full h-8 rounded-xl border border-white/24 bg-white/10 px-2.5 text-xs text-white placeholder:text-white/55 focus:outline-none focus:border-[#e3fbb0]"
                                    />
                                </div>
                                <div>
                                    <label
                                        htmlFor={`max-${name}`}
                                        className="block text-[10px] text-white/75 mb-1"
                                    >
                                        Max
                                    </label>
                                    <input
                                        id={`max-${name}`}
                                        type="number"
                                        step="0.01"
                                        value={editMax}
                                        onChange={(e) => setEditMax(e.target.value)}
                                        placeholder="Max"
                                        className="w-full h-8 rounded-xl border border-white/24 bg-white/10 px-2.5 text-xs text-white placeholder:text-white/55 focus:outline-none focus:border-[#e3fbb0]"
                                    />
                                </div>
                                <div>
                                    <label
                                        htmlFor={`unit-${name}`}
                                        className="block text-[10px] text-white/75 mb-1"
                                    >
                                        Unit
                                    </label>
                                    <input
                                        id={`unit-${name}`}
                                        type="text"
                                        value={editUnit}
                                        onChange={(e) => setEditUnit(e.target.value)}
                                        placeholder="ng/mL"
                                        className="w-full h-8 rounded-xl border border-white/24 bg-white/10 px-2.5 text-xs text-white placeholder:text-white/55 focus:outline-none focus:border-[#e3fbb0]"
                                    />
                                </div>
                            </div>
                            {rangeError && (
                                <p className="text-[11px] text-[#ffd0ca] font-medium">{rangeError}</p>
                            )}
                            <div className="flex items-center justify-between gap-2">
                                {isCustomRange && onResetCustomRange ? (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            onResetCustomRange()
                                            setIsEditingRange(false)
                                        }}
                                        className="inline-flex items-center gap-1 text-[11px] text-white/80 hover:text-white cursor-pointer"
                                    >
                                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                                        <span>Reset default</span>
                                    </button>
                                ) : (
                                    <span />
                                )}
                                <Button
                                    type="button"
                                    size="xs"
                                    variant="mint"
                                    onClick={handleSaveRange}
                                    className="px-3 font-semibold"
                                >
                                    Save range
                                </Button>
                            </div>
                        </div>
                    )}

                    {barGeometry ? (
                        <div className="space-y-1.5">
                            <div
                                className="relative h-2.5 w-full rounded-full bg-white/10 border border-white/14 overflow-visible"
                                aria-label={`Reference range ${rangeInfo.range} ${rangeInfo.unit}, current ${safeLatestVal}`}
                            >
                                <div
                                    className="absolute top-0 bottom-0 rounded-full bg-[#3cc4b4]/35 border border-[#7ee8d0]/60"
                                    style={{
                                        left: `${barGeometry.zoneLeftPct}%`,
                                        width: `${barGeometry.zoneWidthPct}%`,
                                    }}
                                />
                                <div
                                    className={cn(
                                        'absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full border-2 border-[#2c2f29] shadow-sm',
                                        evaluation.tone === 'warning' ? 'bg-[#ffd0ca]' : 'bg-[#e3fbb0]'
                                    )}
                                    style={{ left: `${barGeometry.dotPct}%` }}
                                    title={`${safeLatestVal} ${unitLabel}`}
                                />
                            </div>
                            <div className="flex justify-between text-[10.5px] font-mono text-white/75 tabular-nums">
                                <span>Min {barGeometry.minLabel}</span>
                                <span>
                                    Prev:{' '}
                                    {history[1] ? `${history[1].value} ${history[1].unit}` : 'None'}
                                </span>
                                <span>Max {barGeometry.maxLabel}</span>
                            </div>
                        </div>
                    ) : (
                        <div className="flex items-center justify-between text-[11px] text-white/78">
                            <span>Set your report bounds to enable range bar</span>
                            <span className="font-mono text-white tabular-nums">
                                Prev: {history[1] ? `${history[1].value} ${history[1].unit}` : 'None'}
                            </span>
                        </div>
                    )}
                </div>

                <p className="text-xs text-white/80 leading-normal">{rangeInfo.desc}</p>
            </div>

            {/* Chart & Time Scale */}
            <div className="space-y-3 mt-4 pt-3 border-t border-white/14">
                <div className="flex justify-between items-center text-xs text-white/80">
                    <span className="font-medium">History ({history.length})</span>
                    <div className="flex items-center gap-0.5 bg-white/10 border border-white/16 p-0.5 rounded-full">
                        {(['W', 'M', 'Q', 'Y', 'ALL'] as const).map((scale) => (
                            <button
                                key={scale}
                                type="button"
                                onClick={() => onTimeRangeChange(scale)}
                                className={cn(
                                    'min-w-[28px] min-h-[28px] px-2.5 py-1 inline-flex items-center justify-center rounded-full text-[11px] font-semibold cursor-pointer transition-colors',
                                    timeRange === scale
                                        ? 'bg-white text-[#1b1d19]'
                                        : 'text-white/80 hover:text-white'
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
        </Card>
    )
}
