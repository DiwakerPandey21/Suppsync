'use client'

import * as React from 'react'
import { RotateCcw, Sparkles } from 'lucide-react'
import {
    DayDial,
    type DayDialSlot,
    type DayDialSlotSummary,
} from '@/components/day-dial/day-dial'
import { Card, Toggle } from '@/components/haven/haven-controls'
import { cn } from '@/lib/utils'

interface SampleDose {
    id: string
    name: string
    dosage: string
    slot: DayDialSlot
    color: string
    taken: boolean
}

const INITIAL_SAMPLE_DOSES: readonly SampleDose[] = [
    {
        id: 'sample-d3-k2',
        name: 'Vitamin D3 + K2',
        dosage: '2000 IU',
        slot: 'Morning',
        color: '#3cc4b4',
        taken: true,
    },
    {
        id: 'sample-omega3',
        name: 'Omega-3 EPA/DHA',
        dosage: '1000 mg',
        slot: 'Morning',
        color: '#7ee8d0',
        taken: false,
    },
    {
        id: 'sample-creatine',
        name: 'Creatine Monohydrate',
        dosage: '5 g',
        slot: 'Afternoon',
        color: '#e3fbb0',
        taken: false,
    },
    {
        id: 'sample-magnesium',
        name: 'Magnesium Glycinate',
        dosage: '300 mg',
        slot: 'Evening',
        color: '#8ef0d6',
        taken: false,
    },
    {
        id: 'sample-theanine',
        name: 'L-Theanine',
        dosage: '200 mg',
        slot: 'Night',
        color: '#9fb8ad',
        taken: false,
    },
]

const SLOTS: readonly DayDialSlot[] = ['Morning', 'Afternoon', 'Evening', 'Night']

export function AuthPreview() {
    const [doses, setDoses] = React.useState<SampleDose[]>(() => [...INITIAL_SAMPLE_DOSES])
    const [activeSlot, setActiveSlot] = React.useState<DayDialSlot | 'All'>('All')

    const dialSlots: DayDialSlotSummary[] = React.useMemo(
        () =>
            SLOTS.map((slot) => {
                const slotDoses = doses.filter((d) => d.slot === slot)
                return {
                    slot,
                    total: slotDoses.length,
                    taken: slotDoses.filter((d) => d.taken).length,
                    nextDoses: slotDoses.map((d) => ({
                        id: d.id,
                        name: d.name,
                        dosage: d.dosage,
                        taken: d.taken,
                    })),
                }
            }),
        [doses]
    )

    const handleSelectSlot = (slot: DayDialSlot) => {
        setActiveSlot((prev) => (prev === slot ? 'All' : slot))
    }

    const handleQuickLog = (doseId: string) => {
        setDoses((prev) =>
            prev.map((d) => (d.id === doseId ? { ...d, taken: true } : d))
        )
    }

    const handleToggleDose = (doseId: string, nextValue: boolean) => {
        setDoses((prev) =>
            prev.map((d) => (d.id === doseId ? { ...d, taken: nextValue } : d))
        )
    }

    const handleReset = () => {
        setDoses([...INITIAL_SAMPLE_DOSES])
        setActiveSlot('All')
    }

    const visibleDoses =
        activeSlot === 'All'
            ? doses
            : doses.filter((d) => d.slot === activeSlot)

    const takenCount = doses.filter((d) => d.taken).length

    return (
        <aside
            aria-label="Interactive product preview"
            className="w-full space-y-4"
        >
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="inline-flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--hv-badge-bg)] border border-[var(--hv-badge-border)] px-3 py-1 text-xs font-semibold text-[var(--hv-accent-ink)]">
                        <Sparkles className="size-3.5 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                        Interactive Preview
                    </span>
                    <span className="text-xs font-medium text-[var(--hv-mute)]">
                        Sample daily protocol
                    </span>
                </div>
                <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hv-pill-border)] bg-[var(--hv-pill-bg)] hover:bg-[var(--hv-card-hover)] px-3 py-1 text-xs font-semibold text-[var(--hv-text)] transition-colors cursor-pointer"
                >
                    <RotateCcw className="size-3" aria-hidden="true" />
                    Reset sample
                </button>
            </div>

            <div className="flex flex-wrap gap-1.5 px-1" role="group" aria-label="Filter sample protocol by time of day">
                <button
                    type="button"
                    onClick={() => setActiveSlot('All')}
                    aria-pressed={activeSlot === 'All'}
                    className={cn(
                        'px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer',
                        activeSlot === 'All'
                            ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)]'
                            : 'bg-[var(--hv-pill-bg)] text-[var(--hv-mute)] hover:bg-[var(--hv-card-hover)] hover:text-[var(--hv-text)] border border-[var(--hv-pill-border)]'
                    )}
                >
                    All day
                </button>
                {SLOTS.map((slot) => (
                    <button
                        key={slot}
                        type="button"
                        onClick={() => handleSelectSlot(slot)}
                        aria-pressed={activeSlot === slot}
                        className={cn(
                            'px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer',
                            activeSlot === slot
                                ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)]'
                                : 'bg-[var(--hv-pill-bg)] text-[var(--hv-mute)] hover:bg-[var(--hv-card-hover)] hover:text-[var(--hv-text)] border border-[var(--hv-pill-border)]'
                        )}
                    >
                        {slot}
                    </button>
                ))}
            </div>

            <DayDial
                slots={dialSlots}
                activeSlot={activeSlot}
                onSelectSlot={handleSelectSlot}
                onQuickLog={handleQuickLog}
            />

            <Card index={1} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                    <div>
                        <h2 className="text-[17.5px] font-semibold text-[var(--hv-text)] tracking-tight">
                            Today&apos;s Stack Preview
                        </h2>
                        <p className="text-xs text-[var(--hv-mute)] mt-0.5">
                            {activeSlot === 'All'
                                ? 'Toggle any dose to preview daily adherence'
                                : `Filtered to ${activeSlot} slot`}
                        </p>
                    </div>
                    <span className="hv-chip text-[var(--hv-text)] border border-[var(--hv-pill-border)] tabular-nums">
                        {takenCount}/{doses.length} taken
                    </span>
                </div>

                <div className="space-y-2">
                    {visibleDoses.map((dose) => (
                        <div
                            key={dose.id}
                            className={cn(
                                'w-full flex items-center justify-between gap-3 rounded-[20px] border px-4 py-2.5 relative overflow-hidden transition-colors',
                                dose.taken
                                    ? 'bg-[var(--hv-card)] border-[var(--hv-line)] opacity-80'
                                    : 'bg-[var(--hv-card)] border-[var(--hv-pill-border)]'
                            )}
                        >
                            <span
                                aria-hidden="true"
                                className="absolute left-0 top-0 bottom-0 w-1"
                                style={{ backgroundColor: dose.color }}
                            />
                            <div className="min-w-0 pl-1.5">
                                <p
                                    className={cn(
                                        'text-xs font-semibold truncate',
                                        dose.taken
                                            ? 'text-[var(--hv-mute)] line-through'
                                            : 'text-[var(--hv-text)]'
                                    )}
                                >
                                    {dose.name}
                                </p>
                                <p className="text-[11px] text-[var(--hv-mute)]">
                                    {dose.dosage} · {dose.slot}
                                </p>
                            </div>
                            <Toggle
                                checked={dose.taken}
                                onChange={(next) => handleToggleDose(dose.id, next)}
                                label={`Mark ${dose.name} as ${dose.taken ? 'not taken' : 'taken'}`}
                            />
                        </div>
                    ))}
                </div>
            </Card>
        </aside>
    )
}
