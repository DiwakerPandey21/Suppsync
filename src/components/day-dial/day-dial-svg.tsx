'use client'

import * as React from 'react'
import { Check, Clock, Plus, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'

export type DayDialSlot = 'Morning' | 'Afternoon' | 'Evening' | 'Night'

export interface DayDialNextDose {
  id: string
  name: string
  dosage?: string
  taken?: boolean
}

export interface DayDialSlotSummary {
  slot: DayDialSlot
  total: number
  taken: number
  nextDoses?: DayDialNextDose[]
}

export interface DayDialProps {
  slots: DayDialSlotSummary[]
  activeSlot?: DayDialSlot | 'All'
  onSelectSlot?: (slot: DayDialSlot) => void
  onQuickLog?: (doseId: string) => void
  disable3D?: boolean
  compact?: boolean
  className?: string
}

export interface NormalizedDayDialSlot extends DayDialSlotSummary {
  total: number
  taken: number
  nextDoses: DayDialNextDose[]
  pct: number
}

export interface DayDialSlotMeta {
  slot: DayDialSlot
  windowLabel: string
  arcHex: string
  webglHex: string
  inkHex: string
  startDeg: number
  endDeg: number
}

export const DAY_DIAL_SLOT_ORDER: readonly DayDialSlot[] = [
  'Morning',
  'Afternoon',
  'Evening',
  'Night',
]

export const DAY_DIAL_SLOT_META: Record<DayDialSlot, DayDialSlotMeta> = {
  Morning: {
    slot: 'Morning',
    windowLabel: '6a–12p',
    arcHex: '#7B1928',
    webglHex: '#7B1928',
    inkHex: '#7B1928',
    startDeg: -84,
    endDeg: -6,
  },
  Afternoon: {
    slot: 'Afternoon',
    windowLabel: '12p–5p',
    arcHex: '#1B6B78',
    webglHex: '#1B6B78',
    inkHex: '#1B6B78',
    startDeg: 6,
    endDeg: 84,
  },
  Evening: {
    slot: 'Evening',
    windowLabel: '5p–9p',
    arcHex: '#C84B28',
    webglHex: '#E6623D',
    inkHex: '#A82117',
    startDeg: 96,
    endDeg: 174,
  },
  Night: {
    slot: 'Night',
    windowLabel: '9p–6a',
    arcHex: '#54101B',
    webglHex: '#54101B',
    inkHex: '#54101B',
    startDeg: 186,
    endDeg: 264,
  },
}

export function normalizeDayDialSlots(
  slots: readonly DayDialSlotSummary[] | undefined
): NormalizedDayDialSlot[] {
  const bySlot = new Map<DayDialSlot, DayDialSlotSummary>()
  if (Array.isArray(slots)) {
    for (const item of slots) {
      if (item && DAY_DIAL_SLOT_ORDER.includes(item.slot)) {
        bySlot.set(item.slot, item)
      }
    }
  }

  return DAY_DIAL_SLOT_ORDER.map((slot) => {
    const raw = bySlot.get(slot)
    const total =
      typeof raw?.total === 'number' && Number.isFinite(raw.total)
        ? Math.max(0, Math.round(raw.total))
        : 0
    const rawTaken =
      typeof raw?.taken === 'number' && Number.isFinite(raw.taken)
        ? Math.max(0, Math.round(raw.taken))
        : 0
    const taken = total > 0 ? Math.min(total, rawTaken) : 0
    const nextDoses = Array.isArray(raw?.nextDoses)
      ? raw.nextDoses.filter(
          (d): d is DayDialNextDose =>
            Boolean(d && typeof d.id === 'string' && typeof d.name === 'string')
        )
      : []
    const pct = total > 0 ? Math.round((taken / total) * 100) : 0

    return {
      slot,
      total,
      taken,
      nextDoses,
      pct,
    }
  })
}

export function computeDayDialTotals(normalized: readonly NormalizedDayDialSlot[]) {
  let totalDoses = 0
  let takenDoses = 0
  for (const s of normalized) {
    totalDoses += s.total
    takenDoses += s.taken
  }
  const pct = totalDoses > 0 ? Math.min(100, Math.round((takenDoses / totalDoses) * 100)) : 0
  const isPerfect = totalDoses > 0 && takenDoses === totalDoses
  return { totalDoses, takenDoses, pct, isPerfect }
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  }
}

function describeArc(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number
): string {
  const safeSpan = Math.max(0.5, endDeg - startDeg)
  const start = polarToCartesian(cx, cy, radius, startDeg)
  const end = polarToCartesian(cx, cy, radius, startDeg + safeSpan)
  const largeArcFlag = safeSpan > 180 ? 1 : 0
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`
}

export function DayDialCenterReadout({
  pct,
  takenDoses,
  totalDoses,
  isPerfect,
  activeSummary,
  compact,
}: {
  pct: number
  takenDoses: number
  totalDoses: number
  isPerfect: boolean
  activeSummary: NormalizedDayDialSlot | null
  compact?: boolean
}) {
  return (
    <div className="pointer-events-none flex flex-col items-center justify-center text-center px-3">
      <span
        className={cn(
          'font-black tracking-tight tabular-nums leading-none',
          compact ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl',
          isPerfect ? 'text-[#1B6B78]' : 'text-[#7B1928]'
        )}
      >
        {pct}%
      </span>
      <span className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-[#8B313C] tabular-nums">
        {takenDoses}/{totalDoses} doses
      </span>
      {activeSummary ? (
        <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#F3DDD4] border border-[#7B1928]/20 px-2 py-0.5 text-[10px] font-bold text-[#7B1928] tabular-nums">
          <span>{activeSummary.slot}</span>
          <span>
            {activeSummary.taken}/{activeSummary.total}
          </span>
        </span>
      ) : (
        <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#E5F9FC] border border-[#1B6B78]/25 px-2 py-0.5 text-[10px] font-semibold text-[#1B6B78]">
          {isPerfect ? 'Day complete' : '24h protocol'}
        </span>
      )}
    </div>
  )
}

export function DayDialControls({
  normalized,
  activeSlot = 'All',
  onSelectSlot,
  onQuickLog,
  compact = false,
}: {
  normalized: readonly NormalizedDayDialSlot[]
  activeSlot?: DayDialSlot | 'All'
  onSelectSlot?: (slot: DayDialSlot) => void
  onQuickLog?: (doseId: string) => void
  compact?: boolean
}) {
  const activeSlotObj =
    activeSlot !== 'All'
      ? normalized.find((item) => item.slot === activeSlot) ?? null
      : null

  const visibleDoses: Array<DayDialNextDose & { slot: DayDialSlot }> = React.useMemo(() => {
    const collected: Array<DayDialNextDose & { slot: DayDialSlot }> = []
    if (activeSlotObj) {
      for (const d of activeSlotObj.nextDoses) {
        collected.push({ ...d, slot: activeSlotObj.slot })
      }
    } else {
      const pending: Array<DayDialNextDose & { slot: DayDialSlot }> = []
      const done: Array<DayDialNextDose & { slot: DayDialSlot }> = []
      for (const item of normalized) {
        for (const d of item.nextDoses) {
          if (d.taken) {
            done.push({ ...d, slot: item.slot })
          } else {
            pending.push({ ...d, slot: item.slot })
          }
        }
      }
      collected.push(...pending, ...done)
    }
    return compact ? collected.slice(0, 3) : collected.slice(0, 5)
  }, [activeSlotObj, normalized, compact])

  return (
    <div className="space-y-4">
      <div
        role="group"
        aria-label="Time of day slots"
        className={cn(
          'grid gap-2',
          compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
        )}
      >
        {normalized.map((item) => {
          const meta = DAY_DIAL_SLOT_META[item.slot]
          const isSelected = activeSlot === item.slot
          const isDone = item.total > 0 && item.taken >= item.total

          return (
            <button
              key={item.slot}
              type="button"
              aria-pressed={isSelected}
              aria-label={`${item.slot} (${meta.windowLabel}): ${item.taken} of ${item.total} doses taken`}
              onClick={() => onSelectSlot?.(item.slot)}
              className={cn(
                'group flex flex-col items-start justify-between gap-1.5 rounded-[var(--radius-control)] border px-3 py-2.5 text-left transition-colors cursor-pointer min-w-0',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CF2D20]',
                isSelected
                  ? 'bg-[#7B1928] border-[#7B1928] text-[#F8ECE1] shadow-xs'
                  : 'bg-[#FBF5EE] border-[#7B1928]/16 text-[#7B1928] hover:bg-[#E5F9FC] hover:border-[#7B1928]/30'
              )}
            >
              <div className="flex w-full items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 rounded-full border border-[#FBF5EE]/70"
                    style={{ backgroundColor: meta.arcHex }}
                  />
                  <span className="truncate text-xs font-bold leading-tight">
                    {item.slot}
                  </span>
                </span>
                <span
                  className={cn(
                    'shrink-0 text-[11px] font-bold tabular-nums',
                    isSelected
                      ? 'text-[#E5F9FC]'
                      : isDone
                        ? 'text-[#1B6B78]'
                        : 'text-[#8B313C]'
                  )}
                >
                  {item.taken}/{item.total}
                </span>
              </div>
              <div className="flex w-full items-center justify-between gap-2">
                <span
                  className={cn(
                    'text-[10px] font-medium leading-none',
                    isSelected ? 'text-[#E7BCAD]' : 'text-[#8B313C]'
                  )}
                >
                  {meta.windowLabel}
                </span>
                <span
                  className={cn(
                    'text-[10px] font-semibold tabular-nums leading-none',
                    isSelected ? 'text-[#F8ECE1]' : 'text-[#7B1928]'
                  )}
                >
                  {item.total > 0 ? `${item.pct}%` : '—'}
                </span>
              </div>
            </button>
          )
        })}
      </div>

      {visibleDoses.length > 0 ? (
        <div className="rounded-[var(--radius-control)] border border-[#7B1928]/14 bg-[#F8ECE1]/70 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8B313C]">
              <Clock className="size-3.5 text-[#1B6B78]" aria-hidden="true" />
              {activeSlotObj ? `${activeSlotObj.slot} doses` : 'Next doses'}
            </span>
            <span className="text-[11px] font-semibold text-[#7B1928] tabular-nums">
              {visibleDoses.filter((d) => !d.taken).length} remaining
            </span>
          </div>

          <ul className="space-y-1.5">
            {visibleDoses.map((dose) => {
              const meta = DAY_DIAL_SLOT_META[dose.slot]
              return (
                <li
                  key={`${dose.slot}-${dose.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#7B1928]/12 bg-[#FBF5EE] px-3 py-2"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: meta.arcHex }}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#7B1928]">
                        {dose.name}
                      </p>
                      <p className="truncate text-[11px] text-[#8B313C]">
                        {dose.slot}
                        {dose.dosage ? ` · ${dose.dosage}` : ''}
                      </p>
                    </div>
                  </div>

                  {dose.taken ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E5F9FC] border border-[#1B6B78]/25 px-2.5 py-1 text-[11px] font-bold text-[#1B6B78]">
                      <Check className="size-3" aria-hidden="true" />
                      Logged
                    </span>
                  ) : onQuickLog ? (
                    <button
                      type="button"
                      onClick={() => onQuickLog(dose.id)}
                      aria-label={`Log ${dose.name}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#7B1928] hover:bg-[#54101B] px-3 py-1.5 text-[11px] font-bold text-[#F8ECE1] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CF2D20]"
                    >
                      <Plus className="size-3" aria-hidden="true" />
                      Log
                    </button>
                  ) : (
                    <span className="inline-flex shrink-0 items-center rounded-full bg-[#F3DDD4] border border-[#7B1928]/15 px-2.5 py-1 text-[11px] font-semibold text-[#7B1928]">
                      Pending
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      ) : (
        <div className="rounded-[var(--radius-control)] border border-[#7B1928]/12 bg-[#F8ECE1]/60 px-3 py-2.5 text-center">
          <p className="text-xs font-medium text-[#8B313C]">
            {activeSlotObj
              ? `No doses scheduled for ${activeSlotObj.slot}.`
              : 'No doses scheduled yet for today.'}
          </p>
        </div>
      )}
    </div>
  )
}

export interface DayDialInternalProps extends DayDialProps {
  dialMode?: 'svg' | 'svg-fallback'
}

export function DayDialSvg({
  slots,
  activeSlot = 'All',
  onSelectSlot,
  onQuickLog,
  compact = false,
  className,
  dialMode = 'svg',
}: DayDialInternalProps) {
  const normalized = React.useMemo(() => normalizeDayDialSlots(slots), [slots])
  const { totalDoses, takenDoses, pct, isPerfect } = React.useMemo(
    () => computeDayDialTotals(normalized),
    [normalized]
  )
  const activeSummary =
    activeSlot !== 'All'
      ? normalized.find((item) => item.slot === activeSlot) ?? null
      : null

  const cx = 140
  const cy = 140
  const radius = 104
  const haloRadius = 119

  return (
    <section
      data-slot="day-dial"
      data-dial-mode={dialMode}
      aria-label="24-hour supplement day dial"
      className={cn(
        'bg-[#FBF5EE] text-[#7B1928] border border-[#7B1928]/15 rounded-[var(--radius-card)] shadow-[var(--shadow-card)]',
        compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6',
        className
      )}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[#F3DDD4] border border-[#7B1928]/15 text-[#7B1928]">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold tracking-tight text-[#7B1928]">
              24-Hour Day Dial
            </h3>
            <p className="text-[11px] font-medium text-[#8B313C]">
              Select a time window to inspect or log doses
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center rounded-full bg-[#E5F9FC] border border-[#1B6B78]/25 px-2.5 py-1 text-[11px] font-bold text-[#1B6B78] tabular-nums">
          {takenDoses}/{totalDoses} logged
        </span>
      </div>

      <div className="flex flex-col items-center gap-5">
        <div
          className={cn(
            'relative mx-auto w-full aspect-square flex items-center justify-center',
            compact ? 'max-w-[208px]' : 'max-w-[256px]'
          )}
        >
          <svg
            viewBox="0 0 280 280"
            className="h-full w-full overflow-visible"
            aria-hidden="true"
          >
            {/* Subtle warm inner disk */}
            <circle
              cx={cx}
              cy={cy}
              r={84}
              fill="#F8ECE1"
              stroke="#7B1928"
              strokeOpacity="0.1"
              strokeWidth="1"
            />

            {normalized.map((item) => {
              const meta = DAY_DIAL_SLOT_META[item.slot]
              const isSelected = activeSlot === item.slot
              const spanDeg = meta.endDeg - meta.startDeg
              const progressSpanDeg =
                item.total > 0 ? spanDeg * Math.min(1, item.taken / item.total) : 0
              const trackPath = describeArc(cx, cy, radius, meta.startDeg, meta.endDeg)
              const fillPath =
                progressSpanDeg > 0
                  ? describeArc(
                      cx,
                      cy,
                      radius,
                      meta.startDeg,
                      meta.startDeg + progressSpanDeg
                    )
                  : null
              const haloPath = isSelected
                ? describeArc(cx, cy, haloRadius, meta.startDeg, meta.endDeg)
                : null

              return (
                <g
                  key={item.slot}
                  onClick={() => onSelectSlot?.(item.slot)}
                  className={onSelectSlot ? 'cursor-pointer' : undefined}
                >
                  {haloPath ? (
                    <path
                      d={haloPath}
                      fill="none"
                      stroke={meta.arcHex}
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                  ) : null}
                  <path
                    d={trackPath}
                    fill="none"
                    stroke={item.total > 0 ? '#E7BCAD' : '#F3DDD4'}
                    strokeWidth={isSelected ? '18' : '15'}
                    strokeLinecap="round"
                  />
                  {fillPath ? (
                    <path
                      d={fillPath}
                      fill="none"
                      stroke={meta.arcHex}
                      strokeWidth={isSelected ? '18' : '15'}
                      strokeLinecap="round"
                    />
                  ) : null}
                </g>
              )
            })}
          </svg>

          <div className="absolute inset-0 flex items-center justify-center">
            <DayDialCenterReadout
              pct={pct}
              takenDoses={takenDoses}
              totalDoses={totalDoses}
              isPerfect={isPerfect}
              activeSummary={activeSummary}
              compact={compact}
            />
          </div>
        </div>

        <div className="w-full">
          <DayDialControls
            normalized={normalized}
            activeSlot={activeSlot}
            onSelectSlot={onSelectSlot}
            onQuickLog={onQuickLog}
            compact={compact}
          />
        </div>
      </div>
    </section>
  )
}
