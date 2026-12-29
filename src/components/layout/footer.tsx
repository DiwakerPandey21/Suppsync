'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { Check, Copy, Mail } from 'lucide-react'

const PRODUCT_LINKS = [
    { name: 'Interactive Demo', href: '/demo' },
    { name: 'Features', href: '/features' },
    { name: 'Sign In', href: '/login' },
    { name: 'Create Account', href: '/register' },
]

const RESOURCE_LINKS = [
    { name: 'Documentation', href: '/docs' },
    { name: 'Roadmap', href: '/roadmap' },
    { name: 'Security', href: '/security' },
]

const SUPPORT_LINKS = [
    { name: 'Report a Bug', href: '/bugs' },
    { name: 'Request Feature', href: '/features' },
    { name: 'Partnerships', href: '/partners' },
]

const LEGAL_LINKS = [
    { name: 'Privacy', href: '/privacy' },
    { name: 'Terms', href: '/terms' },
    { name: 'Disclaimer', href: '/disclaimer' },
]

export function Footer() {
    const [copied, setCopied] = useState(false)
    const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || ''

    const handleCopyEmail = async () => {
        if (!supportEmail) return
        try {
            if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(supportEmail)
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
            }
        } catch {
            // Clipboard unavailable or permission denied
        }
    }

    return (
        <footer className="hv-surface-strong w-full rounded-[32px] px-6 sm:px-8 py-8 sm:py-10 text-[var(--hv-mute)]">
            <div className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-5 gap-8">
                    <div className="md:col-span-2 space-y-3">
                        <Link href="/" className="inline-flex items-center text-lg font-display font-bold tracking-tight">
                            <span className="text-[var(--hv-text)]">Supp</span>
                            <span className="text-[var(--hv-accent-ink)]">Sync</span>
                        </Link>
                        <p className="text-xs text-[var(--hv-mute)] leading-relaxed max-w-sm">
                            Daily supplement, dosing schedule, and biomarker tracking built for consistent training and nutrition routines.
                        </p>
                        {supportEmail && (
                            <div className="flex flex-wrap items-center gap-3 pt-1">
                                <button
                                    type="button"
                                    onClick={handleCopyEmail}
                                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hv-pill-border)] bg-[var(--hv-pill-bg)] px-3 py-1.5 text-xs font-medium text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)] transition-colors cursor-pointer"
                                >
                                    {copied ? (
                                        <>
                                            <Check className="w-3.5 h-3.5 text-[var(--hv-accent-ink)]" />
                                            <span>Copied {supportEmail}</span>
                                        </>
                                    ) : (
                                        <>
                                            <Copy className="w-3.5 h-3.5 text-[var(--hv-mute)]" />
                                            <span>{supportEmail}</span>
                                        </>
                                    )}
                                </button>
                                <a
                                    href={`mailto:${supportEmail}`}
                                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--hv-accent-ink)] hover:text-[var(--hv-accent-warm)] transition-colors"
                                >
                                    <Mail className="w-3.5 h-3.5" />
                                    <span>Email support</span>
                                </a>
                            </div>
                        )}
                    </div>

                    <div className="space-y-2.5">
                        <h3 className="text-xs font-semibold tracking-tight text-[var(--hv-text)]">Product</h3>
                        <ul className="space-y-2 text-xs">
                            {PRODUCT_LINKS.map((item) => (
                                <li key={item.href}>
                                    <Link href={item.href} className="text-[var(--hv-mute)] hover:text-[var(--hv-accent-ink)] transition-colors">
                                        {item.name}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="space-y-2.5">
                        <h3 className="text-xs font-semibold tracking-tight text-[var(--hv-text)]">Resources</h3>
                        <ul className="space-y-2 text-xs">
                            {RESOURCE_LINKS.map((item) => (
                                <li key={item.href}>
                                    <Link href={item.href} className="text-[var(--hv-mute)] hover:text-[var(--hv-accent-ink)] transition-colors">
                                        {item.name}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="space-y-2.5">
                        <h3 className="text-xs font-semibold tracking-tight text-[var(--hv-text)]">Support</h3>
                        <ul className="space-y-2 text-xs">
                            {SUPPORT_LINKS.map((item) => (
                                <li key={item.href}>
                                    <Link href={item.href} className="text-[var(--hv-mute)] hover:text-[var(--hv-accent-ink)] transition-colors">
                                        {item.name}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                <div className="pt-6 border-t border-[var(--hv-line)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[var(--hv-mute)]">
                    <div className="flex flex-wrap items-center gap-4">
                        {LEGAL_LINKS.map((item) => (
                            <Link key={item.href} href={item.href} className="hover:text-[var(--hv-text)] transition-colors">
                                {item.name}
                            </Link>
                        ))}
                    </div>
                    <p>© {new Date().getFullYear()} SuppSync. Informational tracking only — not medical advice.</p>
                </div>
            </div>
        </footer>
    )
}
