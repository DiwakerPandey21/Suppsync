'use client'

import React from 'react'
import { usePathname } from 'next/navigation'
import { BottomNav } from './bottom-nav'
import { CommandPalette } from './command-palette'
import { Footer } from './footer'
import { MobileTopBar } from './mobile-top-bar'
import { PublicHeader } from './public-header'
import { Sidebar } from './sidebar'
import { OnboardingFlow } from '@/components/onboarding/onboarding-flow'

const PUBLIC_INFO_EXACT = new Set([
    '/privacy',
    '/terms',
    '/disclaimer',
    '/docs',
    '/roadmap',
    '/security',
    '/features',
    '/bugs',
    '/partners',
])

const STANDALONE_EXACT = new Set([
    '/',
    '/demo',
    '/login',
    '/register',
    '/watch',
    '/routine',
])

const STANDALONE_PREFIXES = ['/auth', '/u']

const PUBLIC_DISCOVERY_PREFIXES = ['/discover', '/research']

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
    return prefixes.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
}

export function AuthenticatedShell({ children }: { children: React.ReactNode }) {
    const pathname = usePathname() || '/'

    const isPublicInfo = PUBLIC_INFO_EXACT.has(pathname)
    const isStandalone =
        STANDALONE_EXACT.has(pathname) ||
        matchesPrefix(pathname, STANDALONE_PREFIXES)
    const isPublicDiscovery = matchesPrefix(pathname, PUBLIC_DISCOVERY_PREFIXES)

    if (isStandalone) {
        return <>{children}</>
    }

    if (isPublicInfo) {
        return (
            <div className="min-h-screen bg-transparent text-foreground flex flex-col justify-between relative overflow-x-clip">
                <PublicHeader />
                <main className="flex-1">{children}</main>
                <Footer />
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-transparent text-foreground flex flex-col lg:flex-row relative overflow-x-clip">
            {!isPublicDiscovery && <OnboardingFlow />}
            <Sidebar />
            <div className="flex-1 min-w-0 flex flex-col min-h-screen">
                <MobileTopBar />
                <div className="flex-1 min-w-0 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-10">
                    {children}
                </div>
            </div>
            <BottomNav />
            <CommandPalette />
        </div>
    )
}
