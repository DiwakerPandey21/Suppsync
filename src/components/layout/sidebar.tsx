'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
    Activity,
    Dumbbell,
    Home,
    LogOut,
    Pill,
    Search,
    Settings,
    Target,
    User,
    Users,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { LogoFull } from '@/components/ui/logo'
import { createClient } from '@/utils/supabase/client'
import { resolveProfileIdentity } from '@/lib/profile-helpers'

const NAV_ITEMS = [
    { name: 'Home', href: '/dashboard', icon: Home },
    { name: 'Library', href: '/library', icon: Pill },
    { name: 'Goals', href: '/goals', icon: Target },
    { name: 'Gym Split', href: '/workouts', icon: Dumbbell },
    { name: 'Labs', href: '/labs', icon: Activity },
    { name: 'Social', href: '/social', icon: Users },
    { name: 'Profile', href: '/profile', icon: User },
    { name: 'Settings', href: '/settings', icon: Settings },
] as const

interface SidebarIdentity {
    displayName: string
    username: string
}

export function Sidebar() {
    const pathname = usePathname() || '/'
    const [identity, setIdentity] = useState<SidebarIdentity | null>(null)

    useEffect(() => {
        let active = true
        const supabase = createClient()

        async function loadIdentity() {
            try {
                const {
                    data: { user },
                } = await supabase.auth.getUser()
                if (!user || !active) return

                const { data: profile } = await supabase
                    .from('profiles')
                    .select('display_name, username, bio, created_at')
                    .eq('id', user.id)
                    .maybeSingle()

                if (!active) return
                const resolved = resolveProfileIdentity(profile, user)
                setIdentity({
                    displayName: resolved.displayName,
                    username: resolved.username,
                })
            } catch {
                // Best-effort sidebar identity resolution
            }
        }

        void loadIdentity()
        return () => {
            active = false
        }
    }, [])

    const openCommandPalette = () => {
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('suppsync:open-command-palette'))
        }
    }

    const displayName = identity?.displayName || 'SuppSync Member'
    const username = identity?.username || 'member'
    const initial = displayName.charAt(0).toUpperCase() || 'S'

    return (
        <aside className="hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-dvh lg:w-[var(--sidebar-width)] lg:shrink-0 bg-card/95 border-r border-border backdrop-blur-md z-30">
            <div className="p-4 border-b border-border space-y-3">
                <Link
                    href="/dashboard"
                    className="inline-flex items-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
                >
                    <LogoFull
                        className="flex-row items-center justify-start gap-2.5 [&_svg]:w-8 [&_svg]:h-8 [&_svg]:mb-0"
                        textClassName="text-xl"
                    />
                </Link>

                <button
                    type="button"
                    onClick={openCommandPalette}
                    className="w-full flex items-center justify-between gap-2 rounded-xl border border-input bg-[#F6F1E5]/70 hover:bg-[#E4EBE0] px-3 py-2 text-xs font-medium text-[#2D4B3A] transition-colors cursor-pointer"
                >
                    <span className="flex items-center gap-2 min-w-0 truncate">
                        <Search className="w-3.5 h-3.5 text-[#4A5D4D] shrink-0" />
                        <span className="truncate">Quick Actions</span>
                    </span>
                    <kbd className="shrink-0 rounded-md border border-[#2D4B3A]/25 bg-[#FCF9F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#4A5D4D]">
                        Ctrl+K
                    </kbd>
                </button>
            </div>

            <nav aria-label="Sidebar navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
                {NAV_ITEMS.map((item) => {
                    const isActive =
                        pathname === item.href || pathname.startsWith(`${item.href}/`)
                    const Icon = item.icon

                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            aria-current={isActive ? 'page' : undefined}
                            className={cn(
                                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                                isActive
                                    ? 'bg-[#2D4B3A] text-[#F6F1E5] shadow-xs'
                                    : 'text-[#4A5D4D] hover:text-[#2D4B3A] hover:bg-[#E4EBE0]'
                            )}
                        >
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="truncate">{item.name}</span>
                        </Link>
                    )
                })}
            </nav>

            <div className="p-3 border-t border-border space-y-2.5">
                <Link
                    href="/profile"
                    className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 hover:bg-[#E4EBE0] transition-colors"
                >
                    <span className="w-8 h-8 rounded-full bg-[#2D4B3A] text-[#F6F1E5] flex items-center justify-center text-xs font-bold shrink-0">
                        {initial}
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#2D4B3A] truncate">
                            {displayName}
                        </p>
                        <p className="text-[11px] text-[#4A5D4D] truncate">
                            @{username}
                        </p>
                    </div>
                </Link>

                <form action="/auth/signout" method="post">
                    <button
                        type="submit"
                        className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#7D2A1B] hover:bg-[#EFE2D6] transition-colors cursor-pointer"
                    >
                        <LogOut className="w-3.5 h-3.5 shrink-0" />
                        <span>Sign out</span>
                    </button>
                </form>
            </div>
        </aside>
    )
}
