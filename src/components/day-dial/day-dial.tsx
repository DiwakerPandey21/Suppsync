'use client';

import * as React from 'react';
import { Check } from 'lucide-react';
import { ArcDial } from './arc-dial';

export type DayDialSlot = 'Morning' | 'Afternoon' | 'Evening' | 'Night';

export interface DayDialNextDose {
  id: string;
  name: string;
  dosage?: string;
  taken?: boolean;
}

export interface DayDialSlotSummary {
  slot: DayDialSlot;
  total: number;
  taken: number;
  nextDoses?: DayDialNextDose[];
}

export interface DayDialProps {
  slots: DayDialSlotSummary[];
  activeSlot?: DayDialSlot | 'All';
  onSelectSlot?: (slot: DayDialSlot) => void;
  onQuickLog?: (doseId: string) => void;
  /** Compatibility no-op; DayDial always renders the Haven ArcDial without WebGL. */
  disable3D?: boolean;
  compact?: boolean;
  className?: string;
}

export interface NormalizedDayDialSlot extends DayDialSlotSummary {
  total: number;
  taken: number;
  nextDoses: DayDialNextDose[];
  pct: number;
}

export const DAY_DIAL_SLOT_ORDER: readonly DayDialSlot[] = [
  'Morning',
  'Afternoon',
  'Evening',
  'Night',
];

export function normalizeDayDialSlots(
  slots: readonly DayDialSlotSummary[] | undefined
): NormalizedDayDialSlot[] {
  const bySlot = new Map<DayDialSlot, DayDialSlotSummary>();
  if (Array.isArray(slots)) {
    for (const item of slots) {
      if (item && DAY_DIAL_SLOT_ORDER.includes(item.slot)) {
        bySlot.set(item.slot, item);
      }
    }
  }

  return DAY_DIAL_SLOT_ORDER.map((slot) => {
    const raw = bySlot.get(slot);
    const total =
      typeof raw?.total === 'number' && Number.isFinite(raw.total)
        ? Math.max(0, Math.round(raw.total))
        : 0;
    const rawTaken =
      typeof raw?.taken === 'number' && Number.isFinite(raw.taken)
        ? Math.max(0, Math.round(raw.taken))
        : 0;
    const taken = total > 0 ? Math.min(total, rawTaken) : 0;
    const nextDoses = Array.isArray(raw?.nextDoses)
      ? raw.nextDoses.filter(
          (d): d is DayDialNextDose =>
            Boolean(d && typeof d.id === 'string' && typeof d.name === 'string')
        )
      : [];
    const pct = total > 0 ? Math.round((taken / total) * 100) : 0;

    return {
      slot,
      total,
      taken,
      nextDoses,
      pct,
    };
  });
}

export function computeDayDialTotals(
  normalized: readonly NormalizedDayDialSlot[]
) {
  let totalDoses = 0;
  let takenDoses = 0;
  for (const s of normalized) {
    totalDoses += s.total;
    takenDoses += s.taken;
  }
  const pct =
    totalDoses > 0
      ? Math.min(100, Math.round((takenDoses / totalDoses) * 100))
      : 0;
  const isPerfect = totalDoses > 0 && takenDoses === totalDoses;
  return { totalDoses, takenDoses, pct, isPerfect };
}

export function DayDial({
  slots,
  activeSlot = 'All',
  onQuickLog,
  className,
}: DayDialProps) {
  const normalized = React.useMemo(() => normalizeDayDialSlots(slots), [slots]);
  const { totalDoses, takenDoses, pct, isPerfect } = React.useMemo(
    () => computeDayDialTotals(normalized),
    [normalized]
  );

  const activeSummary =
    activeSlot !== 'All'
      ? normalized.find((item) => item.slot === activeSlot) ?? null
      : null;

  const displayTotal = activeSummary ? activeSummary.total : totalDoses;
  const displayTaken = activeSummary ? activeSummary.taken : takenDoses;
  const displayPct = activeSummary ? activeSummary.pct : pct;
  const fraction = displayTotal > 0 ? displayTaken / displayTotal : 0;

  const nextPendingDose = React.useMemo(() => {
    if (activeSummary) {
      return activeSummary.nextDoses.find((d) => !d.taken) ?? null;
    }
    for (const s of normalized) {
      const candidate = s.nextDoses.find((d) => !d.taken);
      if (candidate) return candidate;
    }
    return null;
  }, [activeSummary, normalized]);

  const statusText = React.useMemo(() => {
    if (displayTotal === 0) return 'No doses scheduled';
    if (displayTaken >= displayTotal) return 'All doses logged';
    if (nextPendingDose) {
      return nextPendingDose.dosage
        ? `Next: ${nextPendingDose.name} · ${nextPendingDose.dosage}`
        : `Next: ${nextPendingDose.name}`;
    }
    return 'On track';
  }, [displayTaken, displayTotal, nextPendingDose]);

  const slotBreakdown = normalized
    .map((s) => `${s.slot} ${s.taken} of ${s.total}`)
    .join(', ');

  const srSummary = `Today's supplement progress: ${pct} percent, ${takenDoses} of ${totalDoses} doses taken. ${slotBreakdown}.`;

  const canQuickLog = Boolean(nextPendingDose && onQuickLog);
  const actionLabel = nextPendingDose
    ? `Log next dose: ${nextPendingDose.name}`
    : isPerfect
      ? 'All doses logged'
      : 'No pending dose to log';

  return (
    <div data-slot="day-dial" data-dial-mode="arc">
      <ArcDial
        title={
          activeSummary
            ? `${activeSummary.slot} · ${displayPct}%`
            : `Today · ${displayPct}%`
        }
        status={statusText}
        fraction={fraction}
        value={`${displayTaken}/${displayTotal}`}
        caption={activeSummary ? `${activeSummary.slot} doses` : 'Doses taken'}
        actionLabel={actionLabel}
        actionIcon={<Check className="size-6 text-[var(--hv-text)]" aria-hidden="true" />}
        actionDisabled={!canQuickLog}
        onAction={() => {
          if (nextPendingDose && onQuickLog) {
            onQuickLog(nextPendingDose.id);
          }
        }}
        srSummary={srSummary}
        className={className}
      />
    </div>
  );
}
