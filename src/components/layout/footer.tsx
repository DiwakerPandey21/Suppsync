'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { Check, Copy, Mail } from 'lucide-react'

const PRODUCT_LINKS = [
    { name: 'Dashboard', href: '/dashboard' },
    { name: 'Library', href: '/library' },
    { name: 'Goals', href: '/goals' },
    { name: 'Labs', href: '/labs' },
    { name: 'Insights', href: '/insights' },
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

    const handleCopyEmail = () => {
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
            navigator.clipboard.writeText('support@suppsync.ai')
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
        }
    }

    return (
        <footer className="w-full mt-16 border-t border-white/[0.08] bg-[#070b14] pt-12 pb-28 text-slate-400">
            <div className="max-w-6xl mx-auto px-6 space-y-10">
                <div className="grid grid-cols-1 md:grid-cols-5 gap-8">
                    <div className="md:col-span-2 space-y-3">
                        <Link href="/dashboard" className="inline-flex items-center text-lg font-bold tracking-tight text-white">
                            <span className="text-blue-500">Supp</span>
                            <span className="text-emerald-500">Sync</span>
                        </Link>
                        <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
                            Daily supplement, dosing schedule, and biomarker tracking built for consistent training and nutrition routines.
                        </p>
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                            <button
                                type="button"
                                onClick={handleCopyEmail}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.06] hover:text-white transition-colors"
                            >
                                {copied ? (
                                    <>
                                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                                        <span>Copied support@suppsync.ai</span>
                                    </>
                                ) : (
                                    <>
                                        <Copy className="w-3.5 h-3.5 text-slate-400" />
                                        <span>support@suppsync.ai</span>
                                    </>
                                )}
                            </button>
                            <a
                                href="mailto:support@suppsync.ai"
                                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
                            >
                                <Mail className="w-3.5 h-3.5" />
                                <span>Email support</span>
                            </a>
                        </div>
                    </div>

                    <div className="space-y-2.5">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">Product</h3>
                        <ul className="space-y-2 text-xs">
                            {PRODUCT_LINKS.map((item) => (
                                <li key={item.href}>
                                    <Link href={item.href} className="hover:text-white transition-colors">
                                        {item.name}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="space-y-2.5">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">Resources</h3>
                        <ul className="space-y-2 text-xs">
                            {RESOURCE_LINKS.map((item) => (
                                <li key={item.href}>
                                    <Link href={item.href} className="hover:text-white transition-colors">
                                        {item.name}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="space-y-2.5">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">Support</h3>
                        <ul className="space-y-2 text-xs">
                            {SUPPORT_LINKS.map((item) => (
                                <li key={item.href}>
                                    <Link href={item.href} className="hover:text-white transition-colors">
                                        {item.name}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                <div className="pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
                    <div className="flex flex-wrap items-center gap-4">
                        {LEGAL_LINKS.map((item) => (
                            <Link key={item.href} href={item.href} className="hover:text-slate-300 transition-colors">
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
