'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowLeft, Lock, Server, ShieldCheck } from 'lucide-react'
import { Card, Window } from '@/components/haven/haven-controls'

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || ''

export default function SecurityPage() {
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
                        <span>Security overview</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-[var(--hv-text)] tracking-tight">Data Security</h1>
                    <p className="text-sm text-[var(--hv-mute)]">
                        How SuppSync stores, isolates, and protects your account and supplement records.
                    </p>
                </div>

                <div className="space-y-4 text-sm text-[var(--hv-mute)] leading-relaxed">
                    <Card index={0} className="space-y-2">
                        <h2 className="text-sm font-semibold text-[var(--hv-text)] flex items-center gap-2">
                            <Server className="w-4 h-4 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                            <span>Account Isolation &amp; Access Controls</span>
                        </h2>
                        <p className="text-xs leading-relaxed">
                            User accounts, supplement stacks, schedules, logs, and biomarker entries are stored with strict per-user access isolation scoped to your authenticated account.
                        </p>
                    </Card>

                    <Card index={1} className="space-y-2">
                        <h2 className="text-sm font-semibold text-[var(--hv-text)] flex items-center gap-2">
                            <Lock className="w-4 h-4 text-[var(--hv-accent-warm)]" aria-hidden="true" />
                            <span>Transport &amp; Authentication</span>
                        </h2>
                        <p className="text-xs leading-relaxed">
                            Authentication sessions are managed with Google OAuth and email verification codes over HTTPS/TLS. Protected app routes and server endpoints verify your session before reading or modifying user data.
                        </p>
                    </Card>

                    <Card index={2} className="space-y-2">
                        <h2 className="text-sm font-semibold text-[var(--hv-text)]">Reporting Security Issues</h2>
                        {supportEmail ? (
                            <p className="text-xs leading-relaxed">
                                If you discover a potential security issue, please email{' '}
                                <a href={`mailto:${supportEmail}`} className="font-medium text-[var(--hv-accent-ink)] hover:text-[var(--hv-accent-warm)] underline underline-offset-2">
                                    {supportEmail}
                                </a>{' '}
                                with steps to reproduce so we can investigate promptly.
                            </p>
                        ) : (
                            <p className="text-xs leading-relaxed">
                                If you discover a potential security issue, please prepare reproduction steps via the{' '}
                                <Link href="/bugs" className="font-medium text-[var(--hv-accent-ink)] hover:text-[var(--hv-accent-warm)] underline underline-offset-2">
                                    Bug Report
                                </Link>{' '}
                                page without including sensitive credentials or personal tokens.
                            </p>
                        )}
                    </Card>
                </div>
            </div>
        </Window>
    )
}
