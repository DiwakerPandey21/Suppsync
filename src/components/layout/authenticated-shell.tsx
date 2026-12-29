'use client'

import React from 'react'
import { usePathname } from 'next/navigation'
import { CommandPalette } from './command-palette'
import { Footer } from './footer'
import { PublicHeader } from './public-header'
import { OnboardingFlow } from '@/components/onboarding/onboarding-flow'
import { HavenShell } from '@/components/haven/haven-shell'
import { HavenShellProvider, useHavenShell } from '@/components/haven/haven-shell-context'
import { AppNavRail } from '@/components/haven/app-nav-rail'

const SIGNED_IN_PREFIXES = [
    '/dashboard',
    '/library',
    '/goals',
    '/workouts',
    '/labs',
    '/social',
    '/profile',
    '/settings',
    '/analytics',
    '/chat',
    '/insights',
    '/stack-builder',
    '/routine',
    '/watch',
] as const

const PUBLIC_INFO_EXACT = new Set([
    '/privacy',
    '/terms',
    '/disclaimer',
    '/docs',
    '/features',
    '/partners',
    '/roadmap',
    '/security',
    '/bugs',
])

const PUBLIC_INFO_PREFIXES = ['/discover', '/research', '/u'] as const

function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
    return prefixes.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
}

function SignedInHavenFrame({ children }: { children: React.ReactNode }) {
    const { tabs, tabsIncludesThemeSwitcher, toast, dismissToast } = useHavenShell()

    return (
        <HavenShell
            tabs={tabs}
            includesThemeTabs={tabsIncludesThemeSwitcher}
            rail={<AppNavRail />}
            toast={toast}
            onDismissToast={dismissToast}
        >
            <OnboardingFlow />
            <div className="w-full min-w-0">{children}</div>
            <CommandPalette />
        </HavenShell>
    )
}

function PublicHavenFrame({ children }: { children: React.ReactNode }) {
    const { toast, dismissToast } = useHavenShell()

    return (
        <HavenShell
            toast={toast}
            onDismissToast={dismissToast}
        >
            <div className="w-full min-w-0 flex flex-col gap-5">
                <PublicHeader />
                <div className="w-full min-w-0">{children}</div>
                <Footer />
            </div>
        </HavenShell>
    )
}

export function AuthenticatedShell({ children }: { children: React.ReactNode }) {
    const pathname = usePathname() || '/'

    if (matchesPrefix(pathname, SIGNED_IN_PREFIXES)) {
        return (
            <HavenShellProvider>
                <SignedInHavenFrame>{children}</SignedInHavenFrame>
            </HavenShellProvider>
        )
    }

    if (
        PUBLIC_INFO_EXACT.has(pathname) ||
        matchesPrefix(pathname, PUBLIC_INFO_PREFIXES)
    ) {
        return (
            <HavenShellProvider>
                <PublicHavenFrame>{children}</PublicHavenFrame>
            </HavenShellProvider>
        )
    }

    // Standalone / entry / fallback routes (/, /demo, /login, /register, /auth/*, 404, error)
    return <HavenShellProvider>{children}</HavenShellProvider>
}
