'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowLeft, ShieldCheck } from 'lucide-react'

export default function PrivacyPage() {
    return (
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-8 text-[#7B1928]">
            <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8B313C] hover:text-[#7B1928] transition-colors"
            >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to SuppSync</span>
            </Link>

            <div className="space-y-3">
                <div className="inline-flex items-center gap-2 bg-[#E5F9FC] border border-[#1B6B78]/25 px-3 py-1 rounded-full">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#1B6B78]" />
                    <span className="text-xs font-semibold text-[#1B6B78]">Privacy</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#7B1928] tracking-tight">Privacy Policy</h1>
                <p className="text-xs text-[#8B313C]">Last updated: March 2026</p>
            </div>

            <div className="space-y-6 text-xs text-[#8B313C] leading-relaxed">
                <div className="space-y-2 p-5 bg-[#FBF5EE] border border-[#7B1928]/14 rounded-2xl shadow-xs">
                    <h2 className="text-sm font-semibold text-[#7B1928]">1. Data You Provide</h2>
                    <p>
                        SuppSync stores the supplement stacks, dosing schedules, daily logs, goals, and biomarker entries you choose to record. We do not sell or rent your personal data to third parties or data brokers.
                    </p>
                </div>

                <div className="space-y-2 p-5 bg-[#FBF5EE] border border-[#7B1928]/14 rounded-2xl shadow-xs">
                    <h2 className="text-sm font-semibold text-[#7B1928]">2. Storage & Authentication</h2>
                    <p>
                        Account authentication is handled via Google OAuth and Supabase Auth. Your records are stored in Supabase databases protected by HTTPS/TLS in transit and access controls scoped to your account.
                    </p>
                </div>

                <div className="space-y-2 p-5 bg-[#FBF5EE] border border-[#7B1928]/14 rounded-2xl shadow-xs">
                    <h2 className="text-sm font-semibold text-[#7B1928]">3. Optional Analysis Features</h2>
                    <p>
                        When you explicitly request stack analysis, lab image parsing, or chat assistance, the relevant prompt context is sent to the configured AI service solely to generate your response.
                    </p>
                </div>
            </div>
        </div>
    )
}
