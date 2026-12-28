'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowLeft, Compass } from 'lucide-react'

const MILESTONES = [
    {
        phase: 'Available Now',
        title: 'Core Stack, Schedules & Routine Player',
        accent: 'bg-emerald-500',
        labelClass: 'text-emerald-400',
        description:
            'Manage supplements, daily dosing schedules, guided routine playback, goals, and personal adherence logs backed by Supabase.',
    },
    {
        phase: 'Available Now',
        title: 'Biomarker & Lab History',
        accent: 'bg-blue-500',
        labelClass: 'text-blue-400',
        description:
            'Log lab results over time, visualize trends, record genetic notes, and export your full dataset from Settings.',
    },
    {
        phase: 'In Progress',
        title: 'Enhanced Reporting & Wearable Sync',
        accent: 'bg-amber-500',
        labelClass: 'text-amber-400',
        description:
            'Expanding CSV/PDF summary exports, clearer interaction checks, and smoother routine reminders across desktop and mobile browsers.',
    },
]

export default function RoadmapPage() {
    return (
        <div className="max-w-3xl mx-auto px-6 py-12 space-y-10 text-slate-300">
            <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors"
            >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to SuppSync</span>
            </Link>

            <div className="space-y-3">
                <div className="inline-flex items-center gap-2 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-full">
                    <Compass className="w-3.5 h-3.5 text-blue-400" />
                    <span className="text-xs font-semibold text-blue-300">Product Roadmap</span>
                </div>
                <h1 className="text-3xl font-bold text-white tracking-tight">Roadmap</h1>
                <p className="text-sm text-slate-400 max-w-xl">
                    Current capabilities in SuppSync and upcoming improvements we are focused on next.
                </p>
            </div>

            <div className="space-y-6 border-l border-white/10 pl-6 ml-2">
                {MILESTONES.map((item) => (
                    <div key={item.title} className="relative space-y-1.5 pb-2">
                        <span
                            className={`absolute -left-[30px] top-1.5 w-3 h-3 rounded-full ${item.accent} ring-4 ring-[#070b14]`}
                        />
                        <span className={`text-xs font-semibold ${item.labelClass}`}>{item.phase}</span>
                        <h2 className="text-base font-semibold text-white">{item.title}</h2>
                        <p className="text-xs text-slate-400 leading-relaxed">{item.description}</p>
                    </div>
                ))}
            </div>
        </div>
    )
}
