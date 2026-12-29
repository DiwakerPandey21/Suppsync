'use client'

import React from 'react'
import Link from 'next/link'
import { LogoGraphic } from '@/components/ui/logo'

const PUBLIC_NAV_LINKS = [
    { name: 'Demo', href: '/demo' },
    { name: 'Features', href: '/features' },
    { name: 'Docs', href: '/docs' },
    { name: 'Roadmap', href: '/roadmap' },
    { name: 'Security', href: '/security' },
] as const

export function PublicHeader() {
    return (
        <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-md">
            <div className="w-full max-w-[var(--content-max-width)] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
                <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
                >
                    <LogoGraphic className="w-7 h-7 sm:w-8 sm:h-8 shrink-0" />
                    <span className="text-lg sm:text-xl font-black tracking-tight">
                        <span className="text-[#2D4B3A]">Supp</span>
                        <span className="text-[#7D2A1B]">Sync</span>
                    </span>
                </Link>

                <nav aria-label="Public navigation" className="hidden md:flex items-center gap-6">
                    {PUBLIC_NAV_LINKS.map((link) => (
                        <Link
                            key={link.href}
                            href={link.href}
                            className="text-sm font-medium text-[#4A5D4D] hover:text-[#2D4B3A] transition-colors"
                        >
                            {link.name}
                        </Link>
                    ))}
                </nav>

                <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                    <Link
                        href="/demo"
                        className="md:hidden inline-flex items-center justify-center rounded-xl border border-[#445642]/30 bg-[#E4EBE0] hover:bg-[#EFE2D6] px-2.5 py-1.5 text-xs font-semibold text-[#445642] transition-colors"
                    >
                        Demo
                    </Link>
                    <Link
                        href="/login"
                        className="inline-flex items-center justify-center rounded-xl border border-input bg-[#FCF9F2] hover:bg-[#E4EBE0] px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-[#2D4B3A] transition-colors"
                    >
                        Sign in
                    </Link>
                    <Link
                        href="/register"
                        className="inline-flex items-center justify-center rounded-xl bg-[#2D4B3A] hover:bg-[#20372A] px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-[#F6F1E5] transition-colors shadow-xs"
                    >
                        Get started
                    </Link>
                </div>
            </div>
        </header>
    )
}
