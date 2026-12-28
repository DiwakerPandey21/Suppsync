'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowLeft, BookOpen, CalendarClock, FileText, FlaskConical, Pill, Target } from 'lucide-react'

const GUIDES = [
    {
        title: 'Supplement Library & Schedules',
        icon: Pill,
        description:
            'Add supplements with form, category, and dosage units in the Library, then assign morning, afternoon, evening, or anytime schedules.',
    },
    {
        title: 'Daily Dashboard & Routine Player',
        icon: CalendarClock,
        description:
            'Check off scheduled doses directly from the Dashboard or launch the step-by-step Routine Player for focused daily logging.',
    },
    {
        title: 'Goals & Adherence Tracking',
        icon: Target,
        description:
            'Create personal training or supplement consistency goals and track progress alongside your daily log history.',
    },
    {
        title: 'Biomarkers & Lab Records',
        icon: FlaskConical,
        description:
            'Record blood test markers with dates and reference notes, and review trends over time in the Labs view.',
    },
]

export default function DocsPage() {
    return (
        <div className="max-w-4xl mx-auto px-6 py-12 space-y-10 text-slate-300">
            <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors"
            >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to SuppSync</span>
            </Link>

            <div className="space-y-3">
                <div className="inline-flex items-center gap-2 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-full">
                    <FileText className="w-3.5 h-3.5 text-blue-400" />
                    <span className="text-xs font-semibold text-blue-300">User Guide</span>
                </div>
                <h1 className="text-3xl font-bold text-white tracking-tight">Documentation</h1>
                <p className="text-sm text-slate-400 max-w-2xl">
                    Overview of SuppSync features, daily logging workflows, and data export options.
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {GUIDES.map((guide) => {
                    const Icon = guide.icon
                    return (
                        <div
                            key={guide.title}
                            className="space-y-3 p-6 bg-slate-900/60 border border-white/[0.08] rounded-2xl"
                        >
                            <div className="flex items-center gap-2.5 text-white">
                                <Icon className="w-4 h-4 text-blue-400 shrink-0" />
                                <h2 className="text-sm font-semibold">{guide.title}</h2>
                            </div>
                            <p className="text-xs text-slate-400 leading-relaxed">{guide.description}</p>
                        </div>
                    )
                })}
            </div>

            <div id="api" className="p-6 bg-slate-900/60 border border-white/[0.08] rounded-2xl space-y-3">
                <div className="flex items-center gap-2.5 text-white">
                    <BookOpen className="w-4 h-4 text-emerald-400 shrink-0" />
                    <h2 className="text-sm font-semibold">Data Portability & Exports</h2>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                    SuppSync does not expose an external public REST API. Authenticated users can export their supplement logs, schedules, and biomarker records directly as CSV files from the Settings page at any time.
                </p>
            </div>
        </div>
    )
}
