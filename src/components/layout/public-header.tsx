'use client'

import React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LogoHorizontal } from '@/components/ui/logo'

const PUBLIC_NAV_LINKS = [
    { name: 'Demo', href: '/demo' },
    { name: 'Features', href: '/features' },
    { name: 'Docs', href: '/docs' },
    { name: 'Roadmap', href: '/roadmap' },
    { name: 'Security', href: '/security' },
] as const

export function PublicHeader() {
    const pathname = usePathname() || '/'

    return (
        <header className="hv-glass hv-strong sticky top-3 z-30 w-full rounded-[32px] px-4 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
            <Link
                href="/"
                className="inline-flex items-center rounded-full bg-[#ECE6DC]/95 px-2 sm:px-3 py-1 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hv-ring)]"
            >
                <LogoHorizontal className="h-7 sm:h-8 w-auto" />
            </Link>

            <nav aria-label="Public navigation" className="hidden lg:flex items-center gap-1.5">
                {PUBLIC_NAV_LINKS.map((link) => {
                    const active = pathname === link.href || pathname.startsWith(`${link.href}/`)
                    return (
                        <Link
                            key={link.href}
                            href={link.href}
                            aria-current={active ? 'page' : undefined}
                            className={
                                active
                                    ? 'rounded-full bg-[var(--hv-btn-bg)] px-3.5 py-1.5 text-sm font-semibold text-[var(--hv-btn-ink)] transition-colors'
                                    : 'rounded-full px-3.5 py-1.5 text-sm font-medium text-[var(--hv-mute)] hover:bg-[var(--hv-pill-bg)] hover:text-[var(--hv-text)] transition-colors'
                            }
                        >
                            {link.name}
                        </Link>
                    )
                })}
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                <Link
                    href="/demo"
                    className="lg:hidden inline-flex items-center justify-center rounded-full border border-[var(--hv-pill-border)] bg-[var(--hv-pill-bg)] hover:bg-[var(--hv-card-hover)] px-3 py-1.5 text-xs font-semibold text-[var(--hv-text)] transition-colors"
                >
                    Demo
                </Link>
                <Link
                    href="/login"
                    className="inline-flex items-center justify-center rounded-full border border-[var(--hv-pill-border)] bg-[var(--hv-pill-bg)] hover:bg-[var(--hv-card-hover)] px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-[var(--hv-text)] transition-colors"
                >
                    Sign in
                </Link>
                <Link
                    href="/register"
                    className="inline-flex items-center justify-center rounded-full bg-[var(--hv-btn-bg)] hover:opacity-90 px-3.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-[var(--hv-btn-ink)] transition-opacity shadow-xs"
                >
                    Try free
                </Link>
            </div>
        </header>
    )
}
