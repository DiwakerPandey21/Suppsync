'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
    Activity,
    BarChart3,
    CheckCircle2,
    Compass,
    Dumbbell,
    FlaskConical,
    Home,
    Layers,
    Loader2,
    MessageCircle,
    Pill,
    Plus,
    Search,
    Settings,
    Target,
    User,
    Users,
    X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { createClient } from '@/utils/supabase/client'
import {
    computeCurrentStreak,
    getLocalDateString,
    syncUserStatsToProfileAndLeaderboard,
} from '@/lib/stats-helpers'
import { awardXp } from '@/components/dashboard/xp-bar'

interface ScheduleDoseRow {
    id: string
    dosage_amount: number | null
    dosage_unit: string | null
    time_of_day: string | null
    supplements:
        | { id: string; name: string }
        | { id: string; name: string }[]
        | null
}

interface UnloggedDoseItem {
    scheduleId: string
    supplementId?: string
    supplementName: string
    dosageAmount: number
    dosageUnit: string
    timeOfDay: string
}

interface CommandItem {
    id: string
    group: 'Navigate' | 'Log a Dose' | 'Add Supplement' | 'Add Lab Result'
    label: string
    subtitle?: string
    keywords: string
    icon: React.ComponentType<{ className?: string }>
    onSelect: () => void | Promise<void>
}

const NAVIGATE_ITEMS: Array<{
    id: string
    label: string
    href: string
    keywords: string
    icon: React.ComponentType<{ className?: string }>
}> = [
    { id: 'nav-dashboard', label: 'Dashboard', href: '/dashboard', keywords: 'home overview today checklist', icon: Home },
    { id: 'nav-library', label: 'Library', href: '/library', keywords: 'supplements stack inventory schedules', icon: Pill },
    { id: 'nav-goals', label: 'Goals', href: '/goals', keywords: 'targets planning fitness', icon: Target },
    { id: 'nav-workouts', label: 'Gym Split', href: '/workouts', keywords: 'workouts training ppl upper lower split exercises sets reps', icon: Dumbbell },
    { id: 'nav-labs', label: 'Labs', href: '/labs', keywords: 'biomarkers bloodwork results', icon: Activity },
    { id: 'nav-social', label: 'Social', href: '/social', keywords: 'community leaderboard squads', icon: Users },
    { id: 'nav-profile', label: 'Profile', href: '/profile', keywords: 'account identity stats', icon: User },
    { id: 'nav-settings', label: 'Settings', href: '/settings', keywords: 'preferences notifications export signout', icon: Settings },
    { id: 'nav-analytics', label: 'Analytics', href: '/analytics', keywords: 'charts adherence reports trends', icon: BarChart3 },
    { id: 'nav-chat', label: 'Stack Coach', href: '/chat', keywords: 'ai coach assistant chat', icon: MessageCircle },
    { id: 'nav-discover', label: 'Discover', href: '/discover', keywords: 'protocols explore browse', icon: Compass },
    { id: 'nav-stack-builder', label: 'Stack Builder', href: '/stack-builder', keywords: 'build customize routine', icon: Layers },
]

const GROUP_ORDER: Array<CommandItem['group']> = [
    'Navigate',
    'Log a Dose',
    'Add Supplement',
    'Add Lab Result',
]

export function CommandPalette() {
    const router = useRouter()
    const [open, setOpen] = useState(false)
    const [query, setQuery] = useState('')
    const [activeIndex, setActiveIndex] = useState(0)
    const [loadingDoses, setLoadingDoses] = useState(false)
    const [loggingScheduleId, setLoggingScheduleId] = useState<string | null>(null)
    const [unloggedDoses, setUnloggedDoses] = useState<UnloggedDoseItem[]>([])
    const inputRef = useRef<HTMLInputElement>(null)
    const itemRefs = useRef<Array<HTMLButtonElement | null>>([])

    const loadTodayDoses = useCallback(async () => {
        setLoadingDoses(true)
        try {
            if (typeof navigator !== 'undefined' && navigator.onLine === false) {
                setUnloggedDoses([])
                return
            }

            const supabase = createClient()
            const {
                data: { user },
            } = await supabase.auth.getUser()

            if (!user) {
                setUnloggedDoses([])
                return
            }

            const todayStr = getLocalDateString()

            const [{ data: schedules }, { data: todayLogs }] = await Promise.all([
                supabase
                    .from('schedules')
                    .select('id, dosage_amount, dosage_unit, time_of_day, supplements(id, name)')
                    .eq('user_id', user.id)
                    .eq('is_active', true),
                supabase
                    .from('logs')
                    .select('schedule_id, status')
                    .eq('user_id', user.id)
                    .eq('log_date', todayStr)
                    .eq('status', 'taken'),
            ])

            const takenScheduleIds = new Set(
                (Array.isArray(todayLogs) ? todayLogs : [])
                    .map((row) => row?.schedule_id)
                    .filter((id): id is string => typeof id === 'string')
            )

            const remaining: UnloggedDoseItem[] = (
                Array.isArray(schedules) ? (schedules as ScheduleDoseRow[]) : []
            )
                .filter((sched) => sched?.id && !takenScheduleIds.has(sched.id))
                .map((sched) => {
                    const supp = Array.isArray(sched.supplements)
                        ? sched.supplements[0]
                        : sched.supplements
                    const rawAmount = Number(sched.dosage_amount)
                    const dosageAmount =
                        Number.isFinite(rawAmount) && rawAmount > 0 ? rawAmount : 1
                    return {
                        scheduleId: sched.id,
                        supplementId: supp?.id,
                        supplementName: supp?.name || 'Supplement',
                        dosageAmount,
                        dosageUnit: sched.dosage_unit || '',
                        timeOfDay: sched.time_of_day || 'Anytime',
                    }
                })

            setUnloggedDoses(remaining)
        } catch {
            setUnloggedDoses([])
        } finally {
            setLoadingDoses(false)
        }
    }, [])

    const closePalette = useCallback(() => {
        setOpen(false)
        setQuery('')
        setActiveIndex(0)
    }, [])

    const openPalette = useCallback(() => {
        setOpen(true)
        setQuery('')
        setActiveIndex(0)
        void loadTodayDoses()
    }, [loadTodayDoses])

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault()
                setOpen((prev) => {
                    if (prev) {
                        setQuery('')
                        setActiveIndex(0)
                        return false
                    }
                    setQuery('')
                    setActiveIndex(0)
                    void loadTodayDoses()
                    return true
                })
            }
        }

        const handleOpenEvent = () => {
            openPalette()
        }

        window.addEventListener('keydown', handleKeyDown)
        window.addEventListener('suppsync:open-command-palette', handleOpenEvent)
        return () => {
            window.removeEventListener('keydown', handleKeyDown)
            window.removeEventListener('suppsync:open-command-palette', handleOpenEvent)
        }
    }, [loadTodayDoses, openPalette])

    useEffect(() => {
        if (!open) return
        const raf = window.requestAnimationFrame(() => {
            inputRef.current?.focus()
        })
        return () => window.cancelAnimationFrame(raf)
    }, [open])

    const handleLogDose = useCallback(
        async (dose: UnloggedDoseItem) => {
            if (loggingScheduleId) return
            setLoggingScheduleId(dose.scheduleId)
            try {
                const supabase = createClient()
                const {
                    data: { user },
                } = await supabase.auth.getUser()
                if (!user) return

                const todayStr = getLocalDateString()
                const { data: inserted } = await supabase
                    .from('logs')
                    .insert([
                        {
                            schedule_id: dose.scheduleId,
                            user_id: user.id,
                            log_date: todayStr,
                            status: 'taken',
                        },
                    ])
                    .select('id')
                    .maybeSingle()

                if (inserted?.id) {
                    if (dose.supplementId && dose.dosageAmount > 0) {
                        const { data: inv } = await supabase
                            .from('inventory')
                            .select('id, amount_remaining')
                            .eq('supplement_id', dose.supplementId)
                            .maybeSingle()
                        if (inv) {
                            await supabase
                                .from('inventory')
                                .update({
                                    amount_remaining: Math.max(
                                        0,
                                        Number(inv.amount_remaining || 0) - dose.dosageAmount
                                    ),
                                })
                                .eq('id', inv.id)
                        }
                    }

                    await awardXp(10)

                    const since = new Date()
                    since.setDate(since.getDate() - 90)
                    const sinceStr = getLocalDateString(since)
                    const { data: takenRows } = await supabase
                        .from('logs')
                        .select('log_date')
                        .eq('user_id', user.id)
                        .eq('status', 'taken')
                        .gte('log_date', sinceStr)

                    const takenDates = Array.isArray(takenRows)
                        ? takenRows
                              .map((row) => row?.log_date)
                              .filter((d): d is string => typeof d === 'string')
                        : []
                    const streak = computeCurrentStreak(takenDates, todayStr)
                    await syncUserStatsToProfileAndLeaderboard(supabase, user.id, { streak })

                    setUnloggedDoses((prev) =>
                        prev.filter((item) => item.scheduleId !== dose.scheduleId)
                    )

                    if (typeof window !== 'undefined') {
                        window.dispatchEvent(new CustomEvent('suppsync:logs-updated'))
                        window.dispatchEvent(
                            new CustomEvent('suppsync:toast', {
                                detail: { message: `${dose.supplementName} logged` },
                            })
                        )
                    }
                    closePalette()
                }
            } catch {
                // Keep palette open if logging failed
            } finally {
                setLoggingScheduleId(null)
            }
        },
        [closePalette, loggingScheduleId]
    )

    const allItems = useMemo<CommandItem[]>(() => {
        const items: CommandItem[] = []

        for (const nav of NAVIGATE_ITEMS) {
            items.push({
                id: nav.id,
                group: 'Navigate',
                label: nav.label,
                subtitle: nav.href,
                keywords: `${nav.label} ${nav.href} ${nav.keywords}`,
                icon: nav.icon,
                onSelect: () => {
                    closePalette()
                    router.push(nav.href)
                },
            })
        }

        if (unloggedDoses.length > 0) {
            for (const dose of unloggedDoses) {
                const amountText = `${dose.dosageAmount}${dose.dosageUnit}`
                items.push({
                    id: `dose-${dose.scheduleId}`,
                    group: 'Log a Dose',
                    label: `Log ${dose.supplementName} (${amountText})`,
                    subtitle: dose.timeOfDay,
                    keywords: `log dose take ${dose.supplementName} ${dose.timeOfDay} ${amountText}`,
                    icon: CheckCircle2,
                    onSelect: () => handleLogDose(dose),
                })
            }
        } else {
            items.push({
                id: 'dose-fallback-checklist',
                group: 'Log a Dose',
                label: "Go to Today's Checklist",
                subtitle: loadingDoses
                    ? 'Checking scheduled doses...'
                    : 'View or manage your daily schedule',
                keywords: 'log dose checklist dashboard today',
                icon: CheckCircle2,
                onSelect: () => {
                    closePalette()
                    router.push('/dashboard')
                },
            })
        }

        items.push({
            id: 'action-add-supplement',
            group: 'Add Supplement',
            label: 'Add Supplement',
            subtitle: 'Open Library to add a new supplement',
            keywords: 'add supplement create library new',
            icon: Plus,
            onSelect: () => {
                closePalette()
                router.push('/library?action=add-supplement')
            },
        })

        items.push({
            id: 'action-add-lab',
            group: 'Add Lab Result',
            label: 'Add Lab Result',
            subtitle: 'Open Labs to record a biomarker result',
            keywords: 'add lab result biomarker blood test',
            icon: FlaskConical,
            onSelect: () => {
                closePalette()
                router.push('/labs?action=log-lab')
            },
        })

        return items
    }, [closePalette, handleLogDose, loadingDoses, router, unloggedDoses])

    const filteredItems = useMemo(() => {
        const trimmed = query.trim().toLowerCase()
        if (!trimmed) return allItems
        return allItems.filter((item) => {
            const haystack = `${item.group} ${item.label} ${item.subtitle || ''} ${item.keywords}`.toLowerCase()
            return haystack.includes(trimmed)
        })
    }, [allItems, query])

    const safeActiveIndex =
        filteredItems.length === 0
            ? -1
            : Math.min(Math.max(0, activeIndex), filteredItems.length - 1)

    useEffect(() => {
        if (safeActiveIndex >= 0) {
            itemRefs.current[safeActiveIndex]?.scrollIntoView({ block: 'nearest' })
        }
    }, [safeActiveIndex])

    const handleDialogKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.key === 'Escape') {
            e.preventDefault()
            closePalette()
            return
        }

        if (filteredItems.length === 0) return

        if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActiveIndex((prev) => (prev + 1) % filteredItems.length)
        } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActiveIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length)
        } else if (e.key === 'Enter') {
            e.preventDefault()
            const target = filteredItems[safeActiveIndex >= 0 ? safeActiveIndex : 0]
            if (target) {
                void target.onSelect()
            }
        }
    }

    if (!open) return null

    let flatCursor = 0

    return (
        <div
            className="fixed inset-0 z-50 flex items-start justify-center bg-[var(--hv-overlay)] px-4 pt-16 sm:pt-24"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) {
                    closePalette()
                }
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Command palette"
                onKeyDown={handleDialogKeyDown}
                className="hv-glass hv-strong w-full max-w-lg rounded-[28px] text-[var(--hv-text)] overflow-hidden"
            >
                <div className="flex items-center gap-2.5 border-b border-[var(--hv-line)] px-4 py-3.5">
                    <Search className="w-4 h-4 text-[var(--hv-mute)] shrink-0" />
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={(e) => {
                            setQuery(e.target.value)
                            setActiveIndex(0)
                        }}
                        placeholder="Search pages, log a dose, or jump to an action..."
                        aria-label="Search commands"
                        className="flex-1 bg-transparent border-0 text-sm text-[var(--hv-text)] placeholder:text-[var(--hv-mute)] outline-none"
                    />
                    <button
                        type="button"
                        onClick={closePalette}
                        aria-label="Close command palette"
                        className="inline-flex items-center justify-center w-8 h-8 rounded-full text-[var(--hv-mute)] hover:text-[var(--hv-text)] hover:bg-[var(--hv-pill-bg)] transition-colors cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="max-h-[60vh] overflow-y-auto p-2.5 space-y-3">
                    {filteredItems.length === 0 ? (
                        <div className="py-8 px-4 text-center text-xs text-[var(--hv-mute)]">
                            No matching commands for &ldquo;{query}&rdquo;.
                        </div>
                    ) : (
                        GROUP_ORDER.map((group) => {
                            const groupItems = filteredItems.filter((item) => item.group === group)
                            if (groupItems.length === 0) return null

                            return (
                                <div key={group} className="space-y-1">
                                    <div className="px-3 pt-1 text-xs font-semibold text-[var(--hv-mute)] flex items-center justify-between">
                                        <span>{group}</span>
                                        {group === 'Log a Dose' && loadingDoses && (
                                            <Loader2 className="w-3 h-3 animate-spin text-[var(--hv-accent-ink)]" />
                                        )}
                                    </div>
                                    {groupItems.map((item) => {
                                        const currentIdx = flatCursor++
                                        const isActive = currentIdx === safeActiveIndex
                                        const Icon = item.icon
                                        const isBusy =
                                            loggingScheduleId !== null &&
                                            item.id === `dose-${loggingScheduleId}`

                                        return (
                                            <button
                                                key={item.id}
                                                ref={(el) => {
                                                    itemRefs.current[currentIdx] = el
                                                }}
                                                type="button"
                                                onMouseEnter={() => setActiveIndex(currentIdx)}
                                                onClick={() => {
                                                    void item.onSelect()
                                                }}
                                                disabled={isBusy}
                                                className={cn(
                                                    'w-full flex items-center justify-between gap-3 rounded-2xl px-3 py-2 text-left transition-colors cursor-pointer',
                                                    isActive
                                                        ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)]'
                                                        : 'text-[var(--hv-text)] hover:bg-[var(--hv-pill-bg)]'
                                                )}
                                            >
                                                <span className="flex items-center gap-2.5 min-w-0">
                                                    {isBusy ? (
                                                        <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                                                    ) : (
                                                        <Icon className="w-4 h-4 shrink-0" />
                                                    )}
                                                    <span className="min-w-0">
                                                        <span className="block text-sm font-medium truncate">
                                                            {item.label}
                                                        </span>
                                                        {item.subtitle && (
                                                            <span
                                                                className={cn(
                                                                    'block text-[11px] truncate',
                                                                    isActive
                                                                        ? 'opacity-80'
                                                                        : 'text-[var(--hv-mute)]'
                                                                )}
                                                            >
                                                                {item.subtitle}
                                                            </span>
                                                        )}
                                                    </span>
                                                </span>
                                                <span
                                                    className={cn(
                                                        'text-[11px] font-semibold shrink-0',
                                                        isActive
                                                            ? 'text-[var(--hv-btn-ink)]'
                                                            : 'text-[var(--hv-accent-ink)]'
                                                    )}
                                                >
                                                    {item.group === 'Log a Dose' &&
                                                    item.id !== 'dose-fallback-checklist'
                                                        ? 'Log'
                                                        : 'Go'}
                                                </span>
                                            </button>
                                        )
                                    })}
                                </div>
                            )
                        })
                    )}
                </div>

                <div className="border-t border-[var(--hv-line)] px-4 py-2.5 flex items-center justify-between text-[11px] text-[var(--hv-mute)] bg-[var(--hv-pill-bg)]">
                    <span>Use ↑↓ to navigate, Enter to select</span>
                    <span>Esc to close</span>
                </div>
            </div>
        </div>
    )
}
