'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowLeft, Compass } from 'lucide-react'
import { Card, Window } from '@/components/haven/haven-controls'

const MILESTONES = [
    {
        phase: 'Available Now',
        title: 'Core Stack, Schedules & Routine Player',
        dotClass: 'bg-[#3cc4b4]',
        labelClass: 'text-[var(--hv-accent-ink)]',
        description:
            'Manage supplements, daily dosing schedules, guided routine playback, goals, and personal adherence logs synced securely to your account.',
    },
    {
        phase: 'Available Now',
        title: 'Biomarker & Lab History',
        dotClass: 'bg-[#8ef0d6]',
        labelClass: 'text-[var(--hv-accent-ink)]',
        description:
            'Log lab results over time, visualize trends against custom report ranges, record genetic notes, and export your full dataset from Settings.',
    },
    {
        phase: 'In Progress',
        title: 'Enhanced Reporting & Wearable Sync',
        dotClass: 'bg-[#e3fbb0]',
        labelClass: 'text-[var(--hv-accent-warm)]',
        description:
            'Expanding CSV/PDF summary exports, clearer interaction checks, and smoother routine reminders across desktop and mobile browsers.',
    },
]

export default function RoadmapPage() {
    return (
        <Window strong>
            <div className="max-w-3xl mx-auto px-2 sm:px-4 py-6 sm:py-8 space-y-8 text-[var(--hv-text)]">
                <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--hv-mute)] hover:text-[var(--hv-accent-warm)] transition-colors"
                >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Back to SuppSync</span>
                </Link>

                <div className="space-y-3">
                    <div className="hv-chip text-[var(--hv-accent-ink)]">
                        <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Product roadmap</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-[var(--hv-text)] tracking-tight">Roadmap</h1>
                    <p className="text-sm text-[var(--hv-mute)] max-w-xl">
                        Current capabilities in SuppSync and upcoming improvements we are focused on next.
                    </p>
                </div>

                <div className="space-y-4">
                    {MILESTONES.map((item, idx) => (
                        <Card key={item.title} index={idx} className="space-y-2">
                            <div className="flex items-center gap-2">
                                <span className={`w-2.5 h-2.5 rounded-full ${item.dotClass}`} aria-hidden="true" />
                                <span className={`text-xs font-semibold ${item.labelClass}`}>{item.phase}</span>
                            </div>
                            <h2 className="text-base font-semibold text-[var(--hv-text)]">{item.title}</h2>
                            <p className="text-xs text-[var(--hv-mute)] leading-relaxed">{item.description}</p>
                        </Card>
                    ))}
                </div>
            </div>
        </Window>
    )
}
