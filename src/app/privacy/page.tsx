'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowLeft, ShieldCheck } from 'lucide-react'

export default function PrivacyPage() {
    return (
        <div className="max-w-2xl mx-auto px-6 py-12 space-y-8 text-slate-300">
            <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors"
            >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to SuppSync</span>
            </Link>

            <div className="space-y-3">
                <div className="inline-flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-xs font-semibold text-emerald-300">Privacy</span>
                </div>
                <h1 className="text-3xl font-bold text-white tracking-tight">Privacy Policy</h1>
                <p className="text-xs text-slate-400">Last updated: March 2026</p>
            </div>

            <div className="space-y-6 text-xs text-slate-400 leading-relaxed">
                <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-white">1. Data You Provide</h2>
                    <p>
                        SuppSync stores the supplement stacks, dosing schedules, daily logs, goals, and biomarker entries you choose to record. We do not sell or rent your personal data to third parties or data brokers.
                    </p>
                </div>

                <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-white">2. Storage & Authentication</h2>
                    <p>
                        Account authentication is handled via Google OAuth and Supabase Auth. Your records are stored in Supabase databases protected by HTTPS/TLS in transit and access controls scoped to your account.
                    </p>
                </div>

                <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-white">3. Optional Analysis Features</h2>
                    <p>
                        When you explicitly request stack analysis, lab image parsing, or chat assistance, the relevant prompt context is sent to the configured AI service solely to generate your response.
                    </p>
                </div>
            </div>
        </div>
    )
}
