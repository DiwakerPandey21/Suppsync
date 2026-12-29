'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowLeft, Compass } from 'lucide-react'

const MILESTONES = [
    {
        phase: 'Available Now',
        title: 'Core Stack, Schedules & Routine Player',
        accent: 'bg-[#445642]',
        labelClass: 'text-[#445642]',
        description:
            'Manage supplements, daily dosing schedules, guided routine playback, goals, and personal adherence logs backed by Supabase.',
    },
    {
        phase: 'Available Now',
        title: 'Biomarker & Lab History',
        accent: 'bg-[#2D4B3A]',
        labelClass: 'text-[#2D4B3A]',
        description:
            'Log lab results over time, visualize trends, record genetic notes, and export your full dataset from Settings.',
    },
    {
        phase: 'In Progress',
        title: 'Enhanced Reporting & Wearable Sync',
        accent: 'bg-[#7D2A1B]',
        labelClass: 'text-[#7D2A1B]',
        description:
            'Expanding CSV/PDF summary exports, clearer interaction checks, and smoother routine reminders across desktop and mobile browsers.',
    },
]

export default function RoadmapPage() {
    return (
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-10 text-[#2D4B3A]">
            <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A5D4D] hover:text-[#2D4B3A] transition-colors"
            >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to SuppSync</span>
            </Link>

            <div className="space-y-3">
                <div className="inline-flex items-center gap-2 bg-[#E4EBE0] border border-[#445642]/25 px-3 py-1 rounded-full">
                    <Compass className="w-3.5 h-3.5 text-[#445642]" />
                    <span className="text-xs font-semibold text-[#445642]">Product Roadmap</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#2D4B3A] tracking-tight">Roadmap</h1>
                <p className="text-sm text-[#4A5D4D] max-w-xl">
                    Current capabilities in SuppSync and upcoming improvements we are focused on next.
                </p>
            </div>

            <div className="space-y-6 border-l border-[#2D4B3A]/20 pl-6 ml-2">
                {MILESTONES.map((item) => (
                    <div key={item.title} className="relative space-y-1.5 pb-2">
                        <span
                            className={`absolute -left-[30px] top-1.5 w-3 h-3 rounded-full ${item.accent} ring-4 ring-[#F6F1E5]`}
                        />
                        <span className={`text-xs font-semibold ${item.labelClass}`}>{item.phase}</span>
                        <h2 className="text-base font-semibold text-[#2D4B3A]">{item.title}</h2>
                        <p className="text-xs text-[#4A5D4D] leading-relaxed">{item.description}</p>
                    </div>
                ))}
            </div>
        </div>
    )
}
