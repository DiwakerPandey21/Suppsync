'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowLeft, Lock, Server, ShieldCheck } from 'lucide-react'

export default function SecurityPage() {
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
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                    <span className="text-xs font-semibold text-blue-300">Security Overview</span>
                </div>
                <h1 className="text-3xl font-bold text-white tracking-tight">Data Security</h1>
                <p className="text-sm text-slate-400">
                    How SuppSync stores, isolates, and protects your account and supplement records.
                </p>
            </div>

            <div className="space-y-6 text-sm text-slate-400 leading-relaxed">
                <div className="space-y-2 p-5 bg-slate-900/60 border border-white/[0.08] rounded-2xl">
                    <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                        <Server className="w-4 h-4 text-blue-400" />
                        <span>Account Isolation & Row Level Security</span>
                    </h2>
                    <p className="text-xs leading-relaxed">
                        User accounts, supplement stacks, schedules, logs, and biomarker entries are stored in Supabase PostgreSQL with Row Level Security (RLS) policies scoped to the authenticated user ID.
                    </p>
                </div>

                <div className="space-y-2 p-5 bg-slate-900/60 border border-white/[0.08] rounded-2xl">
                    <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                        <Lock className="w-4 h-4 text-emerald-400" />
                        <span>Transport & Authentication</span>
                    </h2>
                    <p className="text-xs leading-relaxed">
                        Authentication sessions are managed with Google OAuth via Supabase Auth over HTTPS/TLS. Protected app routes and API endpoints verify your session before reading or modifying user data.
                    </p>
                </div>

                <div className="space-y-2 p-5 bg-slate-900/60 border border-white/[0.08] rounded-2xl">
                    <h2 className="text-sm font-semibold text-white">Reporting Security Issues</h2>
                    <p className="text-xs leading-relaxed">
                        If you discover a potential security issue, please email{' '}
                        <a href="mailto:support@suppsync.ai" className="text-slate-200 underline">
                            support@suppsync.ai
                        </a>{' '}
                        with steps to reproduce so we can investigate promptly.
                    </p>
                </div>
            </div>
        </div>
    )
}
