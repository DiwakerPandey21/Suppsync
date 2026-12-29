'use client'

import React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LogoGraphic } from '@/components/ui/logo'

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
                className="inline-flex items-center gap-2 rounded-full px-1.5 py-1 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e3fbb0]"
            >
                <LogoGraphic className="w-7 h-7 sm:w-8 sm:h-8 shrink-0" />
                <span className="text-lg sm:text-xl font-bold tracking-tight">
                    <span className="text-white">Supp</span>
                    <span className="text-[#7ee8d0]">Sync</span>
                </span>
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
                                    ? 'rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-[#1b1d19] transition-colors'
                                    : 'rounded-full px-3.5 py-1.5 text-sm font-medium text-white/85 hover:bg-white/12 hover:text-white transition-colors'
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
                    className="lg:hidden inline-flex items-center justify-center rounded-full border border-white/22 bg-white/10 hover:bg-white/18 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
                >
                    Demo
                </Link>
                <Link
                    href="/login"
                    className="inline-flex items-center justify-center rounded-full border border-white/22 bg-white/10 hover:bg-white/18 px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-white transition-colors"
                >
                    Sign in
                </Link>
                <Link
                    href="/register"
                    className="inline-flex items-center justify-center rounded-full bg-white hover:bg-[#e3fbb0] px-3.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-[#1b1d19] transition-colors shadow-xs"
                >
                    Try free
                </Link>
            </div>
        </header>
    )
}
