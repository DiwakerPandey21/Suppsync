'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowLeft, Lock, Server, ShieldCheck } from 'lucide-react'

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || ''

export default function SecurityPage() {
    return (
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-8 text-[#2D4B3A]">
            <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A5D4D] hover:text-[#2D4B3A] transition-colors"
            >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to SuppSync</span>
            </Link>

            <div className="space-y-3">
                <div className="inline-flex items-center gap-2 bg-[#E4EBE0] border border-[#445642]/25 px-3 py-1 rounded-full">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#445642]" />
                    <span className="text-xs font-semibold text-[#445642]">Security Overview</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#2D4B3A] tracking-tight">Data Security</h1>
                <p className="text-sm text-[#4A5D4D]">
                    How SuppSync stores, isolates, and protects your account and supplement records.
                </p>
            </div>

            <div className="space-y-6 text-sm text-[#4A5D4D] leading-relaxed">
                <div className="space-y-2 p-5 bg-[#FCF9F2] border border-[#2D4B3A]/14 rounded-2xl shadow-xs">
                    <h2 className="text-sm font-semibold text-[#2D4B3A] flex items-center gap-2">
                        <Server className="w-4 h-4 text-[#7D2A1B]" />
                        <span>Account Isolation & Row Level Security</span>
                    </h2>
                    <p className="text-xs leading-relaxed">
                        User accounts, supplement stacks, schedules, logs, and biomarker entries are stored in Supabase PostgreSQL with Row Level Security (RLS) policies scoped to the authenticated user ID.
                    </p>
                </div>

                <div className="space-y-2 p-5 bg-[#FCF9F2] border border-[#2D4B3A]/14 rounded-2xl shadow-xs">
                    <h2 className="text-sm font-semibold text-[#2D4B3A] flex items-center gap-2">
                        <Lock className="w-4 h-4 text-[#445642]" />
                        <span>Transport & Authentication</span>
                    </h2>
                    <p className="text-xs leading-relaxed">
                        Authentication sessions are managed with Google OAuth via Supabase Auth over HTTPS/TLS. Protected app routes and API endpoints verify your session before reading or modifying user data.
                    </p>
                </div>

                <div className="space-y-2 p-5 bg-[#FCF9F2] border border-[#2D4B3A]/14 rounded-2xl shadow-xs">
                    <h2 className="text-sm font-semibold text-[#2D4B3A]">Reporting Security Issues</h2>
                    {supportEmail ? (
                        <p className="text-xs leading-relaxed">
                            If you discover a potential security issue, please email{' '}
                            <a href={`mailto:${supportEmail}`} className="font-medium text-[#7D2A1B] hover:text-[#2D4B3A] underline underline-offset-2">
                                {supportEmail}
                            </a>{' '}
                            with steps to reproduce so we can investigate promptly.
                        </p>
                    ) : (
                        <p className="text-xs leading-relaxed">
                            If you discover a potential security issue, please prepare reproduction steps via the{' '}
                            <Link href="/bugs" className="font-medium text-[#7D2A1B] hover:text-[#2D4B3A] underline underline-offset-2">
                                Bug Report
                            </Link>{' '}
                            page without including sensitive credentials or personal tokens.
                        </p>
                    )}
                </div>
            </div>
        </div>
    )
}
