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
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-10 text-[#7B1928]">
            <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8B313C] hover:text-[#7B1928] transition-colors"
            >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to SuppSync</span>
            </Link>

            <div className="space-y-3">
                <div className="inline-flex items-center gap-2 bg-[#E5F9FC] border border-[#1B6B78]/25 px-3 py-1 rounded-full">
                    <FileText className="w-3.5 h-3.5 text-[#1B6B78]" />
                    <span className="text-xs font-semibold text-[#1B6B78]">User Guide</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#7B1928] tracking-tight">Documentation</h1>
                <p className="text-sm text-[#8B313C] max-w-2xl">
                    Overview of SuppSync features, daily logging workflows, and data export options.
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {GUIDES.map((guide) => {
                    const Icon = guide.icon
                    return (
                        <div
                            key={guide.title}
                            className="space-y-3 p-6 bg-[#FBF5EE] border border-[#7B1928]/14 rounded-2xl shadow-xs"
                        >
                            <div className="flex items-center gap-2.5 text-[#7B1928]">
                                <Icon className="w-4 h-4 text-[#A82117] shrink-0" />
                                <h2 className="text-sm font-semibold">{guide.title}</h2>
                            </div>
                            <p className="text-xs text-[#8B313C] leading-relaxed">{guide.description}</p>
                        </div>
                    )
                })}
            </div>

            <div id="api" className="p-6 bg-[#FBF5EE] border border-[#7B1928]/14 rounded-2xl shadow-xs space-y-3">
                <div className="flex items-center gap-2.5 text-[#7B1928]">
                    <BookOpen className="w-4 h-4 text-[#1B6B78] shrink-0" />
                    <h2 className="text-sm font-semibold">Data Portability & Exports</h2>
                </div>
                <p className="text-xs text-[#8B313C] leading-relaxed">
                    SuppSync does not expose an external public REST API. Authenticated users can export their supplement logs, schedules, and biomarker records directly as CSV files from the Settings page at any time.
                </p>
            </div>
        </div>
    )
}
