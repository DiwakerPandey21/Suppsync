'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowLeft, FileText } from 'lucide-react'

export default function TermsPage() {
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
                <div className="inline-flex items-center gap-2 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-full">
                    <FileText className="w-3.5 h-3.5 text-blue-400" />
                    <span className="text-xs font-semibold text-blue-300">Terms</span>
                </div>
                <h1 className="text-3xl font-bold text-white tracking-tight">Terms of Service</h1>
                <p className="text-xs text-slate-400">Last updated: March 2026</p>
            </div>

            <div className="space-y-6 text-xs text-slate-400 leading-relaxed">
                <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-white">1. Informational Use Only</h2>
                    <p>
                        SuppSync is a personal tracking tool for supplements, schedules, and lab notes. You are responsible for reviewing any supplement changes or health decisions with a qualified healthcare professional.
                    </p>
                </div>

                <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-white">2. Account Responsibility</h2>
                    <p>
                        You are responsible for maintaining access to your signed-in account and ensuring the accuracy of the entries you record in the application.
                    </p>
                </div>

                <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-white">3. Service Availability</h2>
                    <p>
                        We may update features, data schemas, and infrastructure over time to keep SuppSync reliable and accurate.
                    </p>
                </div>
            </div>
        </div>
    )
}
