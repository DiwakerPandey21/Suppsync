'use client'

import React from 'react'
import { usePathname } from 'next/navigation'
import { BottomNav } from './bottom-nav'
import { Footer } from './footer'
import { OnboardingFlow } from '@/components/onboarding/onboarding-flow'

const CHROME_EXCLUDED_EXACT = new Set([
    '/',
    '/login',
    '/register',
    '/watch',
    '/routine',
    '/privacy',
    '/terms',
    '/disclaimer',
    '/security',
    '/docs',
    '/roadmap',
    '/bugs',
    '/features',
    '/partners',
])

const CHROME_EXCLUDED_PREFIXES = ['/auth', '/u']

const PUBLIC_DISCOVERY_PREFIXES = ['/discover', '/research']

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
    return prefixes.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
}

export function AuthenticatedShell({ children }: { children: React.ReactNode }) {
    const pathname = usePathname() || '/'

    const hideChrome =
        CHROME_EXCLUDED_EXACT.has(pathname) ||
        matchesPrefix(pathname, CHROME_EXCLUDED_PREFIXES)

    const isChatPage = pathname === '/chat' || pathname.startsWith('/chat/')
    const isPublicDiscovery = matchesPrefix(pathname, PUBLIC_DISCOVERY_PREFIXES)

    if (hideChrome) {
        return <>{children}</>
    }

    return (
        <div className="min-h-screen bg-transparent text-foreground flex flex-col justify-between relative overflow-x-clip">
            {!isPublicDiscovery && <OnboardingFlow />}
            <div className="w-full flex-grow relative">
                {children}
            </div>
            {!isChatPage && <Footer />}
            <BottomNav />
        </div>
    )
}
