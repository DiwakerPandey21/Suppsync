'use client'

import * as React from 'react'
import { Check, RotateCcw, Sparkles } from 'lucide-react'
import {
    DayDial,
    type DayDialSlot,
    type DayDialSlotSummary,
} from '@/components/day-dial/day-dial'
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
        color: '#2D4B3A',
        taken: true,
    },
    {
        id: 'sample-omega3',
        name: 'Omega-3 EPA/DHA',
        dosage: '1000 mg',
        slot: 'Morning',
        color: '#2D4B3A',
        taken: false,
    },
    {
        id: 'sample-creatine',
        name: 'Creatine Monohydrate',
        dosage: '5 g',
        slot: 'Afternoon',
        color: '#445642',
        taken: false,
    },
    {
        id: 'sample-magnesium',
        name: 'Magnesium Glycinate',
        dosage: '300 mg',
        slot: 'Evening',
        color: '#925C37',
        taken: false,
    },
    {
        id: 'sample-theanine',
        name: 'L-Theanine',
        dosage: '200 mg',
        slot: 'Night',
        color: '#20372A',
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

    const handleToggleDose = (doseId: string) => {
        setDoses((prev) =>
            prev.map((d) => (d.id === doseId ? { ...d, taken: !d.taken } : d))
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
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E4EBE0] border border-[#445642]/25 px-3 py-1 text-[11px] font-bold text-[#445642]">
                        <Sparkles className="size-3.5" aria-hidden="true" />
                        Interactive Preview
                    </span>
                    <span className="text-xs font-medium text-[#4A5D4D]">
                        Sample daily protocol
                    </span>
                </div>
                <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(45, 75, 58,0.35)] bg-[#FCF9F2] hover:bg-[#E4EBE0] px-2.5 py-1 text-[11px] font-semibold text-[#2D4B3A] transition-colors cursor-pointer"
                >
                    <RotateCcw className="size-3" aria-hidden="true" />
                    Reset sample
                </button>
            </div>

            <DayDial
                slots={dialSlots}
                activeSlot={activeSlot}
                onSelectSlot={handleSelectSlot}
                onQuickLog={handleQuickLog}
                disable3D
                compact
            />

            <div className="rounded-[var(--radius-card)] border border-[#2D4B3A]/15 bg-[#FCF9F2] p-4 sm:p-5 shadow-[var(--shadow-card)]">
                <div className="mb-3 flex items-center justify-between gap-2">
                    <div>
                        <h2 className="text-sm font-bold text-[#2D4B3A]">
                            Today&apos;s Stack Preview
                        </h2>
                        <p className="text-[11px] font-medium text-[#4A5D4D]">
                            {activeSlot === 'All'
                                ? 'Tap any item to toggle taken status'
                                : `Filtered to ${activeSlot} slot`}
                        </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center rounded-full bg-[#EFE2D6] border border-[#2D4B3A]/18 px-2.5 py-0.5 text-[11px] font-bold text-[#2D4B3A] tabular-nums">
                        {takenCount}/{doses.length} taken
                    </span>
                </div>

                <div className="space-y-2">
                    {visibleDoses.map((dose) => (
                        <button
                            key={dose.id}
                            type="button"
                            onClick={() => handleToggleDose(dose.id)}
                            aria-pressed={dose.taken}
                            className={cn(
                                'w-full flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors relative overflow-hidden cursor-pointer',
                                dose.taken
                                    ? 'bg-[#EFE2D6]/70 border-[#2D4B3A]/15'
                                    : 'bg-[#F6F1E5] border-[#2D4B3A]/14 hover:border-[#2D4B3A]/30'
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
                                            ? 'text-[#4A5D4D] line-through'
                                            : 'text-[#2D4B3A]'
                                    )}
                                >
                                    {dose.name}
                                </p>
                                <p className="text-[11px] text-[#4A5D4D]">
                                    {dose.dosage} · {dose.slot}
                                </p>
                            </div>
                            <span
                                aria-hidden="true"
                                className={cn(
                                    'size-5 rounded-full border flex items-center justify-center shrink-0 transition-colors',
                                    dose.taken
                                        ? 'bg-[#2D4B3A] border-[#2D4B3A]'
                                        : 'border-[rgba(45, 75, 58,0.55)] bg-[#FFFFFF]'
                                )}
                            >
                                {dose.taken ? (
                                    <Check className="size-3 text-[#F6F1E5] stroke-[3px]" />
                                ) : null}
                            </span>
                        </button>
                    ))}
                </div>
            </div>
        </aside>
    )
}
