'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Dumbbell, LogOut, Search, Settings, User } from 'lucide-react'
import { LogoFull } from '@/components/ui/logo'
import { createClient } from '@/utils/supabase/client'
import { resolveProfileIdentity } from '@/lib/profile-helpers'

interface MobileIdentity {
    displayName: string
    username: string
}

export function MobileTopBar() {
    const [menuOpen, setMenuOpen] = useState(false)
    const [identity, setIdentity] = useState<MobileIdentity | null>(null)
    const menuContainerRef = useRef<HTMLDivElement>(null)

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
                // Best-effort mobile identity resolution
            }
        }

        void loadIdentity()
        return () => {
            active = false
        }
    }, [])

    useEffect(() => {
        if (!menuOpen) return

        const handlePointerDown = (event: MouseEvent | TouchEvent) => {
            if (
                menuContainerRef.current &&
                !menuContainerRef.current.contains(event.target as Node)
            ) {
                setMenuOpen(false)
            }
        }

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setMenuOpen(false)
            }
        }

        document.addEventListener('mousedown', handlePointerDown)
        document.addEventListener('touchstart', handlePointerDown)
        document.addEventListener('keydown', handleKeyDown)
        return () => {
            document.removeEventListener('mousedown', handlePointerDown)
            document.removeEventListener('touchstart', handlePointerDown)
            document.removeEventListener('keydown', handleKeyDown)
        }
    }, [menuOpen])

    const openCommandPalette = () => {
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('suppsync:open-command-palette'))
        }
    }

    const displayName = identity?.displayName || 'SuppSync Member'
    const username = identity?.username || 'member'
    const initial = displayName.charAt(0).toUpperCase() || 'S'

    return (
        <header className="sticky top-0 z-30 h-14 px-4 border-b border-border bg-card/95 backdrop-blur-md flex items-center justify-between lg:hidden">
            <Link
                href="/dashboard"
                className="inline-flex items-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
            >
                <LogoFull
                    className="flex-row items-center justify-start gap-2 [&_svg]:w-7 [&_svg]:h-7 [&_svg]:mb-0"
                    textClassName="text-lg"
                />
            </Link>

            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={openCommandPalette}
                    aria-label="Open command palette"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-input bg-[#F6F1E5]/75 hover:bg-[#E4EBE0] text-[#2D4B3A] transition-colors cursor-pointer"
                >
                    <Search className="w-4 h-4" />
                </button>

                <div ref={menuContainerRef} className="relative">
                    <button
                        type="button"
                        onClick={() => setMenuOpen((prev) => !prev)}
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        aria-label="Open account menu"
                        className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#2D4B3A] text-[#F6F1E5] text-xs font-bold border border-[#2D4B3A] hover:bg-[#20372A] transition-colors cursor-pointer"
                    >
                        {initial}
                    </button>

                    {menuOpen && (
                        <div
                            role="menu"
                            aria-label="Account menu"
                            className="absolute right-0 mt-2 w-52 rounded-2xl border border-border bg-card shadow-[var(--shadow-elevated)] p-1.5 z-50"
                        >
                            <div className="px-3 py-2 border-b border-border mb-1">
                                <p className="text-xs font-bold text-[#2D4B3A] truncate">
                                    {displayName}
                                </p>
                                <p className="text-[11px] text-[#4A5D4D] truncate">
                                    @{username}
                                </p>
                            </div>

                            <Link
                                href="/workouts"
                                role="menuitem"
                                onClick={() => setMenuOpen(false)}
                                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#2D4B3A] hover:bg-[#E4EBE0] transition-colors"
                            >
                                <Dumbbell className="w-3.5 h-3.5 shrink-0" />
                                <span>Gym Split</span>
                            </Link>

                            <Link
                                href="/profile"
                                role="menuitem"
                                onClick={() => setMenuOpen(false)}
                                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#2D4B3A] hover:bg-[#E4EBE0] transition-colors"
                            >
                                <User className="w-3.5 h-3.5 shrink-0" />
                                <span>Profile</span>
                            </Link>

                            <Link
                                href="/settings"
                                role="menuitem"
                                onClick={() => setMenuOpen(false)}
                                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#2D4B3A] hover:bg-[#E4EBE0] transition-colors"
                            >
                                <Settings className="w-3.5 h-3.5 shrink-0" />
                                <span>Settings</span>
                            </Link>

                            <form action="/auth/signout" method="post" className="mt-1 pt-1 border-t border-border">
                                <button
                                    type="submit"
                                    role="menuitem"
                                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#7D2A1B] hover:bg-[#EFE2D6] transition-colors cursor-pointer"
                                >
                                    <LogOut className="w-3.5 h-3.5 shrink-0" />
                                    <span>Sign out</span>
                                </button>
                            </form>
                        </div>
                    )}
                </div>
            </div>
        </header>
    )
}
