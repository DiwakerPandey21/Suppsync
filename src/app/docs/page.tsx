'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowLeft, BookOpen, CalendarClock, FileText, FlaskConical, Pill, Target } from 'lucide-react'
import { Card, Window } from '@/components/haven/haven-controls'

const GUIDES = [
    {
        title: 'Supplement Library & Schedules',
        icon: Pill,
        description:
            'Add supplements with form, category, and dosage units in the Library, then assign morning, afternoon, evening, or night schedules.',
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
            'Record blood test markers with dates and custom report reference bounds, and review trends over time in the Labs view.',
    },
]

export default function DocsPage() {
    return (
        <Window strong>
            <div className="max-w-4xl mx-auto px-2 sm:px-4 py-6 sm:py-8 space-y-8 text-[var(--hv-text)]">
                <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--hv-mute)] hover:text-[var(--hv-accent-warm)] transition-colors"
                >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Back to SuppSync</span>
                </Link>

                <div className="space-y-3">
                    <div className="hv-chip text-[var(--hv-accent-ink)]">
                        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>User guide</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-[var(--hv-text)] tracking-tight">Documentation</h1>
                    <p className="text-sm text-[var(--hv-mute)] max-w-2xl">
                        Overview of SuppSync features, daily logging workflows, and data export options.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                    {GUIDES.map((guide, idx) => {
                        const Icon = guide.icon
                        return (
                            <Card key={guide.title} index={idx} className="space-y-3">
                                <div className="flex items-center gap-2.5 text-[var(--hv-text)]">
                                    <span className="inline-flex size-8 items-center justify-center rounded-full bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] text-[var(--hv-accent-ink)]">
                                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                                    </span>
                                    <h2 className="text-sm font-semibold">{guide.title}</h2>
                                </div>
                                <p className="text-xs text-[var(--hv-mute)] leading-relaxed">{guide.description}</p>
                            </Card>
                        )
                    })}
                </div>

                <Card index={4} className="space-y-3" >
                    <div id="api" className="flex items-center gap-2.5 text-[var(--hv-text)]">
                        <span className="inline-flex size-8 items-center justify-center rounded-full bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] text-[var(--hv-accent-warm)]">
                            <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                        </span>
                        <h2 className="text-sm font-semibold">Data Portability &amp; Exports</h2>
                    </div>
                    <p className="text-xs text-[var(--hv-mute)] leading-relaxed">
                        SuppSync does not expose an external public REST API. Authenticated users can export their supplement logs, schedules, and biomarker records directly as CSV files from the Settings page at any time.
                    </p>
                </Card>
            </div>
        </Window>
    )
}
