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
        labelClass: 'text-[#7ee8d0]',
        description:
            'Manage supplements, daily dosing schedules, guided routine playback, goals, and personal adherence logs synced securely to your account.',
    },
    {
        phase: 'Available Now',
        title: 'Biomarker & Lab History',
        dotClass: 'bg-[#8ef0d6]',
        labelClass: 'text-[#8ef0d6]',
        description:
            'Log lab results over time, visualize trends against custom report ranges, record genetic notes, and export your full dataset from Settings.',
    },
    {
        phase: 'In Progress',
        title: 'Enhanced Reporting & Wearable Sync',
        dotClass: 'bg-[#e3fbb0]',
        labelClass: 'text-[#e3fbb0]',
        description:
            'Expanding CSV/PDF summary exports, clearer interaction checks, and smoother routine reminders across desktop and mobile browsers.',
    },
]

export default function RoadmapPage() {
    return (
        <Window strong>
            <div className="max-w-3xl mx-auto px-2 sm:px-4 py-6 sm:py-8 space-y-8 text-white">
                <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-white/80 hover:text-[#e3fbb0] transition-colors"
                >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Back to SuppSync</span>
                </Link>

                <div className="space-y-3">
                    <div className="hv-chip text-[#8ef0d6]">
                        <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Product roadmap</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Roadmap</h1>
                    <p className="text-sm text-white/82 max-w-xl">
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
                            <h2 className="text-base font-semibold text-white">{item.title}</h2>
                            <p className="text-xs text-white/82 leading-relaxed">{item.description}</p>
                        </Card>
                    ))}
                </div>
            </div>
        </Window>
    )
}
