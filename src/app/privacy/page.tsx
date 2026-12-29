'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { Card, Window } from '@/components/haven/haven-controls'

export default function PrivacyPage() {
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
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Privacy</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-[var(--hv-text)] tracking-tight">Privacy Policy</h1>
                    <p className="text-xs text-[var(--hv-mute)]">Last updated: March 2026</p>
                </div>

                <div className="space-y-4 text-xs text-[var(--hv-mute)] leading-relaxed">
                    <Card index={0} className="space-y-2">
                        <h2 className="text-sm font-semibold text-[var(--hv-text)]">1. Data You Provide</h2>
                        <p>
                            SuppSync stores the supplement stacks, dosing schedules, daily logs, goals, and biomarker entries you choose to record. We do not sell or rent your personal data to third parties or data brokers.
                        </p>
                    </Card>

                    <Card index={1} className="space-y-2">
                        <h2 className="text-sm font-semibold text-[var(--hv-text)]">2. Storage &amp; Authentication</h2>
                        <p>
                            Account authentication is handled via Google OAuth and Supabase Auth. Your records are stored in Supabase databases protected by HTTPS/TLS in transit and access controls scoped to your account.
                        </p>
                    </Card>

                    <Card index={2} className="space-y-2">
                        <h2 className="text-sm font-semibold text-[var(--hv-text)]">3. Optional Analysis Features</h2>
                        <p>
                            When you explicitly request stack analysis, lab image parsing, or chat assistance, the relevant prompt context is sent to the configured AI service solely to generate your response.
                        </p>
                    </Card>
                </div>
            </div>
        </Window>
    )
}
