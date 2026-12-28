'use client'

import React from 'react'
import Link from 'next/link'
import { LogoFull } from '@/components/ui/logo'

const PUBLIC_NAV_LINKS = [
    { name: 'Features', href: '/features' },
    { name: 'Docs', href: '/docs' },
    { name: 'Roadmap', href: '/roadmap' },
    { name: 'Security', href: '/security' },
] as const

export function PublicHeader() {
    return (
        <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-md">
            <div className="w-full max-w-[var(--content-max-width)] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
                <Link
                    href="/"
                    className="inline-flex items-center rounded-xl shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
                >
                    <LogoFull
                        className="flex-row items-center justify-start gap-2 [&_svg]:w-8 [&_svg]:h-8 [&_svg]:mb-0"
                        textClassName="text-xl"
                    />
                </Link>

                <nav aria-label="Public navigation" className="hidden md:flex items-center gap-6">
                    {PUBLIC_NAV_LINKS.map((link) => (
                        <Link
                            key={link.href}
                            href={link.href}
                            className="text-sm font-medium text-[#8B313C] hover:text-[#7B1928] transition-colors"
                        >
                            {link.name}
                        </Link>
                    ))}
                </nav>

                <div className="flex items-center gap-2.5 shrink-0">
                    <Link
                        href="/login"
                        className="inline-flex items-center justify-center rounded-xl border border-input bg-[#FBF5EE] hover:bg-[#E5F9FC] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#7B1928] transition-colors"
                    >
                        Sign in
                    </Link>
                    <Link
                        href="/register"
                        className="inline-flex items-center justify-center rounded-xl bg-[#7B1928] hover:bg-[#54101B] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#F8ECE1] transition-colors shadow-xs"
                    >
                        Get started
                    </Link>
                </div>
            </div>
        </header>
    )
}
