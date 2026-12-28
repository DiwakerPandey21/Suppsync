'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowLeft, FileText } from 'lucide-react'

export default function TermsPage() {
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
                    <FileText className="w-3.5 h-3.5 text-[#1B6B78]" />
                    <span className="text-xs font-semibold text-[#1B6B78]">Terms</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#7B1928] tracking-tight">Terms of Service</h1>
                <p className="text-xs text-[#8B313C]">Last updated: March 2026</p>
            </div>

            <div className="space-y-6 text-xs text-[#8B313C] leading-relaxed">
                <div className="space-y-2 p-5 bg-[#FBF5EE] border border-[#7B1928]/14 rounded-2xl shadow-xs">
                    <h2 className="text-sm font-semibold text-[#7B1928]">1. Informational Use Only</h2>
                    <p>
                        SuppSync is a personal tracking tool for supplements, schedules, and lab notes. You are responsible for reviewing any supplement changes or health decisions with a qualified healthcare professional.
                    </p>
                </div>

                <div className="space-y-2 p-5 bg-[#FBF5EE] border border-[#7B1928]/14 rounded-2xl shadow-xs">
                    <h2 className="text-sm font-semibold text-[#7B1928]">2. Account Responsibility</h2>
                    <p>
                        You are responsible for maintaining access to your signed-in account and ensuring the accuracy of the entries you record in the application.
                    </p>
                </div>

                <div className="space-y-2 p-5 bg-[#FBF5EE] border border-[#7B1928]/14 rounded-2xl shadow-xs">
                    <h2 className="text-sm font-semibold text-[#7B1928]">3. Service Availability</h2>
                    <p>
                        We may update features, data schemas, and infrastructure over time to keep SuppSync reliable and accurate.
                    </p>
                </div>
            </div>
        </div>
    )
}
