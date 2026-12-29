'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowLeft, FileText } from 'lucide-react'
import { Card, Window } from '@/components/haven/haven-controls'

export default function TermsPage() {
    return (
        <Window strong>
            <div className="max-w-2xl mx-auto px-2 sm:px-4 py-6 sm:py-8 space-y-7 text-[var(--hv-text)]">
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
                        <span>Terms</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-[var(--hv-text)] tracking-tight">Terms of Service</h1>
                    <p className="text-xs text-[var(--hv-mute)]">Last updated: March 2026</p>
                </div>

                <div className="space-y-4 text-xs text-[var(--hv-mute)] leading-relaxed">
                    <Card index={0} className="space-y-2">
                        <h2 className="text-sm font-semibold text-[var(--hv-text)]">1. Informational Use Only</h2>
                        <p>
                            SuppSync is a personal tracking tool for supplements, schedules, and lab notes. You are responsible for reviewing any supplement changes or health decisions with a qualified healthcare professional.
                        </p>
                    </Card>

                    <Card index={1} className="space-y-2">
                        <h2 className="text-sm font-semibold text-[var(--hv-text)]">2. Account Responsibility</h2>
                        <p>
                            You are responsible for maintaining access to your signed-in account and ensuring the accuracy of the entries you record in the application.
                        </p>
                    </Card>

                    <Card index={2} className="space-y-2">
                        <h2 className="text-sm font-semibold text-[var(--hv-text)]">3. Service Availability</h2>
                        <p>
                            We may update features, data schemas, and infrastructure over time to keep SuppSync reliable and accurate.
                        </p>
                    </Card>
                </div>
            </div>
        </Window>
    )
}
