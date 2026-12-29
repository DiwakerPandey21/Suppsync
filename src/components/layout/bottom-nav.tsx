'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Pill, Target, Activity, Users } from 'lucide-react'
import { cn } from '@/lib/utils'

const TABS = [
    { name: 'Home', href: '/dashboard', icon: Home },
    { name: 'Library', href: '/library', icon: Pill },
    { name: 'Goals', href: '/goals', icon: Target },
    { name: 'Labs', href: '/labs', icon: Activity },
    { name: 'Social', href: '/social', icon: Users },
]

export function BottomNav() {
    const pathname = usePathname() || '/'

    return (
        <nav
            aria-label="Primary navigation"
            className="fixed bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-md pointer-events-auto lg:hidden"
        >
            <div className="rounded-2xl border border-[#2D4B3A]/18 bg-[#FCF9F2]/95 backdrop-blur-xl shadow-[0_12px_36px_rgba(45, 75, 58,0.14)] px-1.5 py-1.5">
                <div className="grid grid-cols-5 items-center gap-0.5">
                    {TABS.map((tab) => {
                        const isActive =
                            pathname === tab.href || pathname.startsWith(`${tab.href}/`)
                        const Icon = tab.icon
                        return (
                            <Link
                                key={tab.href}
                                href={tab.href}
                                aria-current={isActive ? 'page' : undefined}
                                className={cn(
                                    'flex flex-col items-center justify-center rounded-xl py-1.5 px-1 transition-colors duration-150 min-w-0',
                                    isActive
                                        ? 'bg-[#2D4B3A] text-[#F6F1E5] shadow-xs'
                                        : 'text-[#4A5D4D] hover:text-[#2D4B3A] hover:bg-[#E4EBE0]'
                                )}
                            >
                                <Icon className="w-4 h-4 shrink-0" />
                                <span
                                    className={cn(
                                        'text-[10px] font-medium leading-tight mt-1 truncate max-w-full',
                                        isActive ? 'text-[#F6F1E5]' : 'text-[#4A5D4D]'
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
