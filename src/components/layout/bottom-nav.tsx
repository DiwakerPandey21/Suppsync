'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Pill, Target, Activity, Users, User } from 'lucide-react'
import { cn } from '@/lib/utils'

const TABS = [
    { name: 'Home', href: '/dashboard', icon: Home },
    { name: 'Library', href: '/library', icon: Pill },
    { name: 'Goals', href: '/goals', icon: Target },
    { name: 'Labs', href: '/labs', icon: Activity },
    { name: 'Social', href: '/social', icon: Users },
    { name: 'Profile', href: '/profile', icon: User },
]

export function BottomNav() {
    const pathname = usePathname() || '/'

    return (
        <nav
            aria-label="Primary navigation"
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-md pointer-events-auto"
        >
            <div className="rounded-2xl border border-white/10 bg-[#0f172a]/90 backdrop-blur-xl shadow-[0_16px_40px_rgba(0,0,0,0.65)] px-1.5 py-1.5">
                <div className="grid grid-cols-6 items-center gap-0.5">
                    {TABS.map((tab) => {
                        const isActive =
                            pathname === tab.href || pathname.startsWith(`${tab.href}/`)
                        const Icon = tab.icon
                        return (
                            <Link
                                key={tab.href}
                                href={tab.href}
                                className={cn(
                                    'flex flex-col items-center justify-center rounded-xl py-1.5 px-1 transition-colors duration-150 min-w-0',
                                    isActive
                                        ? 'bg-blue-500/15 text-blue-400'
                                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                                )}
                            >
                                <Icon className="w-4 h-4 shrink-0" />
                                <span
                                    className={cn(
                                        'text-[10px] font-medium leading-tight mt-1 truncate max-w-full',
                                        isActive ? 'text-blue-300' : 'text-slate-400'
                                    )}
                                >
                                    {tab.name}
                                </span>
                            </Link>
                        )
                    })}
                </div>
            </div>
        </nav>
    )
}
