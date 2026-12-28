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
        <footer className="w-full mt-16 border-t border-[#7B1928]/14 bg-[#F3DDD4]/65 pt-12 pb-12 text-[#8B313C]">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
                <div className="grid grid-cols-1 md:grid-cols-5 gap-8">
                    <div className="md:col-span-2 space-y-3">
                        <Link href="/" className="inline-flex items-center text-lg font-bold tracking-tight">
                            <span className="text-[#7B1928]">Supp</span>
                            <span className="text-[#A82117]">Sync</span>
                        </Link>
                        <p className="text-xs text-[#8B313C] leading-relaxed max-w-sm">
                            Daily supplement, dosing schedule, and biomarker tracking built for consistent training and nutrition routines.
                        </p>
                        {supportEmail && (
                            <div className="flex flex-wrap items-center gap-3 pt-1">
                                <button
                                    type="button"
                                    onClick={handleCopyEmail}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(123,25,40,0.55)] bg-[#FBF5EE] px-3 py-1.5 text-xs font-medium text-[#7B1928] hover:bg-[#E5F9FC] transition-colors cursor-pointer"
                                >
                                    {copied ? (
                                        <>
                                            <Check className="w-3.5 h-3.5 text-[#1B6B78]" />
                                            <span>Copied {supportEmail}</span>
                                        </>
                                    ) : (
                                        <>
                                            <Copy className="w-3.5 h-3.5 text-[#8B313C]" />
                                            <span>{supportEmail}</span>
                                        </>
                                    )}
                                </button>
                                <a
                                    href={`mailto:${supportEmail}`}
                                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7B1928] hover:text-[#A82117] transition-colors"
                                >
                                    <Mail className="w-3.5 h-3.5" />
                                    <span>Email support</span>
                                </a>
                            </div>
                        )}
                    </div>

                    <div className="space-y-2.5">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7B1928]">Product</h3>
                        <ul className="space-y-2 text-xs">
                            {PRODUCT_LINKS.map((item) => (
                                <li key={item.href}>
                                    <Link href={item.href} className="text-[#8B313C] hover:text-[#7B1928] transition-colors">
                                        {item.name}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="space-y-2.5">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7B1928]">Resources</h3>
                        <ul className="space-y-2 text-xs">
                            {RESOURCE_LINKS.map((item) => (
                                <li key={item.href}>
                                    <Link href={item.href} className="text-[#8B313C] hover:text-[#7B1928] transition-colors">
                                        {item.name}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="space-y-2.5">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7B1928]">Support</h3>
                        <ul className="space-y-2 text-xs">
                            {SUPPORT_LINKS.map((item) => (
                                <li key={item.href}>
                                    <Link href={item.href} className="text-[#8B313C] hover:text-[#7B1928] transition-colors">
                                        {item.name}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                <div className="pt-6 border-t border-[#7B1928]/14 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#8B313C]">
                    <div className="flex flex-wrap items-center gap-4">
                        {LEGAL_LINKS.map((item) => (
                            <Link key={item.href} href={item.href} className="hover:text-[#7B1928] transition-colors">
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
