'use client'

import { useState, useMemo } from 'react'
import { cn } from '@/lib/utils'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, PauseCircle, Search, X, Clock, ChevronRight, CheckCircle2, AlertCircle } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import { classifyTimeSlot, TIME_SLOT_ORDER, type TimeSlot } from '@/lib/schedule-helpers'
import type { DayDialSlot } from '@/components/day-dial/day-dial'
import {
    computeCurrentStreak,
    getLocalDateString,
    syncUserStatsToProfileAndLeaderboard,
} from '@/lib/stats-helpers'
import { awardXp } from './xp-bar'

export type Log = {
    id: string
    supplement_id?: string
    name: string
    amount: string
    dosage_amount?: number
    taken: boolean
    color: string
    log_id?: string
    isWashout?: boolean
    timingDisplay?: string
    timeOfDay?: string | null
    triggerType?: string | null
    offsetMins?: number | null
    isSolar?: boolean
}

interface DailyChecklistProps {
    logs: Log[]
    setLogs: React.Dispatch<React.SetStateAction<Log[]>>
    dateStr: string
    activeSlot?: DayDialSlot | 'All'
    onSelectSlot?: (slot: DayDialSlot | 'All') => void
}

const getTimingGroup = (log: Log): TimeSlot =>
    classifyTimeSlot({
        time_of_day: log.timeOfDay ?? log.timingDisplay,
        trigger_type: log.triggerType ?? (log.isSolar ? log.timingDisplay?.split(' ')[0] : null),
        offset_mins: log.offsetMins ?? null,
    })

export function DailyChecklist({ logs, setLogs, dateStr, activeSlot, onSelectSlot }: DailyChecklistProps) {
    const supabase = createClient()
    const [isDrawerOpen, setIsDrawerOpen] = useState(false)
    const [searchQuery, setSearchQuery] = useState('')
    const [drawerFilter, setDrawerFilter] = useState<DayDialSlot | 'All'>('All')
    const [internalFilter, setInternalFilter] = useState<DayDialSlot | 'All'>('All')
    const [toggleError, setToggleError] = useState<string | null>(null)
    const safeLogs = useMemo(() => (Array.isArray(logs) ? logs : []), [logs])
    const dashboardFilter = activeSlot !== undefined ? activeSlot : internalFilter

    const handleSelectDashboardTab = (tab: DayDialSlot | 'All') => {
        setInternalFilter(tab)
        onSelectSlot?.(tab)
    }

    const syncStreakAfterToggle = async (userId: string) => {
        try {
            const since = new Date()
            since.setDate(since.getDate() - 90)
            const sinceStr = getLocalDateString(since)

            const { data: takenRows } = await supabase
                .from('logs')
                .select('log_date')
                .eq('user_id', userId)
                .eq('status', 'taken')
                .gte('log_date', sinceStr)

            const takenDates = Array.isArray(takenRows)
                ? takenRows.map((row) => row?.log_date).filter((d): d is string => typeof d === 'string')
                : []

            const streak = computeCurrentStreak(takenDates, dateStr)
            await syncUserStatsToProfileAndLeaderboard(supabase, userId, { streak })
        } catch (err) {
            console.error('Failed to sync streak:', err)
        }
    }

    const notifyLogsUpdated = () => {
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('suppsync:logs-updated'))
        }
    }

    const toggleLog = async (id: string, currentlyTaken: boolean, currentLogId?: string) => {
        setToggleError(null)

        const revertOptimistic = () => {
            setLogs(currentLogs =>
                (Array.isArray(currentLogs) ? currentLogs : []).map(log =>
                    log.id === id ? { ...log, taken: currentlyTaken, log_id: currentLogId } : log
                )
            )
        }

        setLogs(currentLogs =>
            (Array.isArray(currentLogs) ? currentLogs : []).map(log =>
                log.id === id ? { ...log, taken: !currentlyTaken } : log
            )
        )

        try {
            const { data: { user }, error: authError } = await supabase.auth.getUser()
            if (authError || !user) {
                revertOptimistic()
                setToggleError('Unable to verify your session. Please sign in and try again.')
                return
            }

            if (currentlyTaken) {
                const { error: deleteError } = currentLogId
                    ? await supabase.from('logs').delete().eq('id', currentLogId)
                    : await supabase
                        .from('logs')
                        .delete()
                        .eq('schedule_id', id)
                        .eq('user_id', user.id)
                        .eq('log_date', dateStr)

                if (deleteError) {
                    revertOptimistic()
                    setToggleError(deleteError.message || 'Could not undo supplement log. Please try again.')
                    return
                }

                setLogs(currentLogs =>
                    (Array.isArray(currentLogs) ? currentLogs : []).map(log =>
                        log.id === id ? { ...log, taken: false, log_id: undefined } : log
                    )
                )

                const logItem = safeLogs.find(l => l.id === id)
                if (logItem?.supplement_id && logItem.dosage_amount) {
                    const { data: inv } = await supabase
                        .from('inventory')
                        .select('id, amount_remaining')
                        .eq('supplement_id', logItem.supplement_id)
                        .maybeSingle()
                    if (inv) {
                        await supabase
                            .from('inventory')
                            .update({ amount_remaining: Number(inv.amount_remaining || 0) + logItem.dosage_amount })
                            .eq('id', inv.id)
                    }
                }

                await syncStreakAfterToggle(user.id)
                notifyLogsUpdated()
            } else {
                const { data, error: insertError } = await supabase
                    .from('logs')
                    .insert([{
                        schedule_id: id,
                        user_id: user.id,
                        log_date: dateStr,
                        status: 'taken'
                    }])
                    .select('id')
                    .maybeSingle()

                if (insertError || !data?.id) {
                    revertOptimistic()
                    setToggleError(insertError?.message || 'Could not log supplement. Please try again.')
                    return
                }

                setLogs(currentLogs =>
                    (Array.isArray(currentLogs) ? currentLogs : []).map(log =>
                        log.id === id ? { ...log, taken: true, log_id: data.id } : log
                    )
                )

                const logItem = safeLogs.find(l => l.id === id)
                if (logItem?.supplement_id && logItem.dosage_amount) {
                    const { data: inv } = await supabase
                        .from('inventory')
                        .select('id, amount_remaining')
                        .eq('supplement_id', logItem.supplement_id)
                        .maybeSingle()
                    if (inv) {
                        await supabase
                            .from('inventory')
                            .update({ amount_remaining: Math.max(0, Number(inv.amount_remaining || 0) - logItem.dosage_amount) })
                            .eq('id', inv.id)
                    }
                }

                await awardXp(10)
                await syncStreakAfterToggle(user.id)
                notifyLogsUpdated()
            }
        } catch (err) {
            console.error('Failed to toggle supplement log:', err)
            revertOptimistic()
            setToggleError(err instanceof Error ? err.message : 'Failed to update supplement log. Please try again.')
        }
    }

    const totalCount = safeLogs.length
    const takenCount = safeLogs.filter(l => l.taken).length

    const nextItem = useMemo(() => {
        return safeLogs.find(l => !l.taken && !l.isWashout)
    }, [safeLogs])

    const counts = useMemo(() => {
        const c = { Morning: 0, Afternoon: 0, Evening: 0, Night: 0, All: safeLogs.length }
        safeLogs.forEach(l => {
            const grp = getTimingGroup(l) as keyof typeof c
            if (grp in c) c[grp]++
        })
        return c
    }, [safeLogs])

    const dashboardVisibleLogs = useMemo(() => {
        const filtered = dashboardFilter === 'All'
            ? safeLogs
            : safeLogs.filter(l => getTimingGroup(l) === dashboardFilter)
        return [...filtered].sort(
            (a, b) => TIME_SLOT_ORDER.indexOf(getTimingGroup(a)) - TIME_SLOT_ORDER.indexOf(getTimingGroup(b))
        )
    }, [safeLogs, dashboardFilter])

    const displayLogs = dashboardVisibleLogs.slice(0, 5)
    const extraCount = Math.max(0, dashboardVisibleLogs.length - 5)

    const groupedDisplayLogs = useMemo(() => {
        const groups: Record<TimeSlot, Log[]> = {
            Morning: [],
            Afternoon: [],
            Evening: [],
            Night: [],
        }
        for (const log of displayLogs) {
            groups[getTimingGroup(log)].push(log)
        }
        return TIME_SLOT_ORDER
            .map((slot) => ({ slot, items: groups[slot] }))
            .filter((group) => group.items.length > 0)
    }, [displayLogs])

    const drawerVisibleLogs = useMemo(() => {
        const q = searchQuery.toLowerCase()
        const filtered = safeLogs.filter(l => {
            const matchesSearch = (l.name || '').toLowerCase().includes(q)
            const matchesFilter = drawerFilter === 'All' || getTimingGroup(l) === drawerFilter
            return matchesSearch && matchesFilter
        })
        return [...filtered].sort(
            (a, b) => TIME_SLOT_ORDER.indexOf(getTimingGroup(a)) - TIME_SLOT_ORDER.indexOf(getTimingGroup(b))
        )
    }, [safeLogs, searchQuery, drawerFilter])

    const groupedDrawerLogs = useMemo(() => {
        const groups: Record<TimeSlot, Log[]> = {
            Morning: [],
            Afternoon: [],
            Evening: [],
            Night: [],
        }
        for (const log of drawerVisibleLogs) {
            groups[getTimingGroup(log)].push(log)
        }
        return TIME_SLOT_ORDER
            .map((slot) => ({ slot, items: groups[slot] }))
            .filter((group) => group.items.length > 0)
    }, [drawerVisibleLogs])

    const renderChecklistRow = (log: Log) => {
        if (log.isWashout) {
            return (
                <div
                    key={log.id}
                    className="flex items-center justify-between p-4 rounded-2xl border transition-all relative overflow-hidden bg-[#D5DFCE]/35 border-[#825130]/40 cursor-default"
                >
                    <div
                        className="absolute left-0 top-0 bottom-0 w-1.5"
                        style={{
                            backgroundColor: log.color || '#2D4B3A',
                            opacity: 0.45,
                        }}
                    />

                    <div className="flex items-center space-x-3 pl-2.5 min-w-0">
                        <div className="min-w-0">
                            <p className="font-semibold text-sm tracking-tight truncate text-[#1A2E23]">
                                {log.name || 'Supplement'}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                <p className="text-[11px] text-[#4A5D4D] font-medium">
                                    {log.amount} • {log.timingDisplay || 'Morning'}
                                </p>
                                {log.isSolar && (
                                    <span className="text-[10px] font-semibold text-[#445642] bg-[#E4EBE0] border border-[#445642]/20 px-1.5 py-0.5 rounded uppercase">
                                        Solar
                                    </span>
                                )}
                                <span className="text-[10px] font-semibold text-[#1A2E23] bg-[#D5DFCE] border border-[#825130]/35 px-1.5 py-0.5 rounded uppercase">
                                    Washout
                                </span>
                            </div>
                        </div>
                    </div>

                    <PauseCircle className="w-5 h-5 text-[#4A5D4D] shrink-0" />
                </div>
            )
        }

        return (
            <button
                key={log.id}
                type="button"
                onClick={() => toggleLog(log.id, log.taken, log.log_id)}
                aria-pressed={log.taken}
                className={cn(
                    "w-full text-left flex items-center justify-between p-4 rounded-2xl border transition-all relative overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3422]",
                    log.taken
                        ? "bg-[#EFE2D6]/65 border-[#2D4B3A]/12"
                        : "bg-[#FCF9F2] border-[#2D4B3A]/14 hover:border-[#2D4B3A]/30"
                )}
            >
                <span
                    aria-hidden="true"
                    className="absolute left-0 top-0 bottom-0 w-1.5"
                    style={{
                        backgroundColor: log.color || '#2D4B3A',
                        opacity: log.taken ? 0.45 : 1,
                    }}
                />

                <span className="flex items-center space-x-3 pl-2.5 min-w-0">
                    <span className="min-w-0 block">
                        <span className={cn(
                            "block font-semibold text-sm tracking-tight truncate",
                            log.taken ? "text-[#4A5D4D] line-through" : "text-[#2D4B3A]"
                        )}>
                            {log.name || 'Supplement'}
                        </span>
                        <span className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span className="text-[11px] text-[#4A5D4D] font-medium">
                                {log.amount} • {log.timingDisplay || 'Morning'}
                            </span>
                            {log.isSolar && (
                                <span className="text-[10px] font-semibold text-[#445642] bg-[#E4EBE0] border border-[#445642]/20 px-1.5 py-0.5 rounded uppercase">
                                    Solar
                                </span>
                            )}
                        </span>
                    </span>
                </span>

                <span
                    aria-hidden="true"
                    className={cn(
                        "w-5 h-5 rounded-full border flex items-center justify-center transition-colors shrink-0",
                        log.taken
                            ? "bg-[#2D4B3A] border-[#2D4B3A]"
                            : "border-[rgba(45, 75, 58,0.55)] bg-white"
                    )}
                >
                    {log.taken && <Check className="w-3 h-3 text-[#F6F1E5] stroke-[3px]" />}
                </span>
            </button>
        )
    }

    return (
        <div className="space-y-4 w-full">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-lg font-bold tracking-tight text-[#2D4B3A]">Today&apos;s Stack</h2>
                    <p className="text-xs text-[#4A5D4D]">Active Schedule</p>
                </div>

                <div className="flex items-center space-x-2.5 bg-[#FCF9F2] border border-[#2D4B3A]/14 py-1.5 px-3 rounded-2xl shadow-xs">
                    <div className="relative w-8 h-8 flex items-center justify-center">
                        <svg className="w-full h-full transform -rotate-90">
                            <circle cx="16" cy="16" r="13" className="stroke-[#D5DFCE]/70" strokeWidth="2.5" fill="transparent" />
                            <circle
                                cx="16"
                                cy="16"
                                r="13"
                                className="stroke-[#2D4B3A] transition-all duration-500"
                                strokeWidth="2.5"
                                fill="transparent"
                                strokeDasharray={`${2 * Math.PI * 13}`}
                                strokeDashoffset={`${2 * Math.PI * 13 * (1 - (takenCount / (totalCount || 1)))}`}
                            />
                        </svg>
                        <span className="absolute text-[9px] font-bold text-[#2D4B3A]">
                            {totalCount > 0 ? Math.round((takenCount / totalCount) * 100) : 0}%
                        </span>
                    </div>
                    <span className="text-xs font-semibold text-[#2D4B3A]">{takenCount}/{totalCount} Done</span>
                </div>
            </div>

            {toggleError && (
                <div
                    role="alert"
                    className="p-3 rounded-xl bg-[#9A3422]/10 border border-[#9A3422]/30 text-xs font-medium text-[#7D2A1B] flex items-center justify-between gap-2"
                >
                    <div className="flex items-center gap-2 min-w-0">
                        <AlertCircle className="w-4 h-4 shrink-0 text-[#7D2A1B]" aria-hidden="true" />
                        <span>{toggleError}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setToggleError(null)}
                        aria-label="Dismiss error"
                        className="text-[#2D4B3A] hover:text-[#1A2E23] shrink-0 cursor-pointer"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            {totalCount === 0 ? (
                <div className="bg-[#FCF9F2] border border-[#2D4B3A]/14 rounded-2xl p-5 text-center space-y-2">
                    <p className="text-sm font-semibold text-[#2D4B3A]">No supplements scheduled for today</p>
                    <p className="text-xs text-[#4A5D4D]">Add supplements and schedules from your Library to start tracking.</p>
                </div>
            ) : nextItem ? (
                <div className="bg-[#E4EBE0] border border-[#445642]/25 rounded-2xl p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-[#445642] uppercase tracking-wider flex items-center">
                            <Clock className="w-3 h-3 mr-1 shrink-0" /> Up Next
                        </p>
                        <h3 className="font-bold text-[#2D4B3A] text-base tracking-tight mt-0.5 truncate">{nextItem.name || 'Supplement'}</h3>
                        <p className="text-xs text-[#4A5D4D] mt-0.5">
                            {nextItem.amount} • {nextItem.timingDisplay || 'Morning'}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => toggleLog(nextItem.id, nextItem.taken, nextItem.log_id)}
                        className="bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors shrink-0 cursor-pointer"
                    >
                        Log Taken
                    </button>
                </div>
            ) : (
                <div className="bg-[#E4EBE0] border border-[#445642]/25 rounded-2xl p-4 text-center flex items-center justify-center space-x-2">
                    <CheckCircle2 className="w-4 h-4 text-[#445642]" />
                    <span className="text-xs font-semibold text-[#445642]">All scheduled supplements logged for today</span>
                </div>
            )}

            {totalCount > 0 && (
                <>
                    <div className="flex space-x-1.5 overflow-x-auto pb-1 scrollbar-none">
                        {(['All', 'Morning', 'Afternoon', 'Evening', 'Night'] as const).map(tab => (
                            <button
                                key={tab}
                                type="button"
                                onClick={() => handleSelectDashboardTab(tab)}
                                className={cn(
                                    "px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors whitespace-nowrap cursor-pointer",
                                    dashboardFilter === tab
                                        ? "bg-[#2D4B3A] text-[#F6F1E5] border-[#2D4B3A]"
                                        : "bg-[#FCF9F2] border-[#2D4B3A]/15 text-[#2D4B3A] hover:bg-[#E4EBE0]"
                                )}
                            >
                                {tab} ({counts[tab]})
                            </button>
                        ))}
                    </div>

                    <div className="space-y-3">
                        {displayLogs.length === 0 ? (
                            <div className="text-center py-6 text-xs text-[#4A5D4D] border border-[#2D4B3A]/14 bg-[#FCF9F2] rounded-2xl">
                                No supplements scheduled for this time slot.
                            </div>
                        ) : (
                            groupedDisplayLogs.map(({ slot, items }) => (
                                <div key={slot} className="space-y-2">
                                    <div className="flex items-center justify-between px-1">
                                        <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#4A5D4D]">
                                            {slot}
                                        </h3>
                                        <span className="text-[11px] font-semibold text-[#4A5D4D]">
                                            {items.length}
                                        </span>
                                    </div>
                                    <div className="space-y-2">
                                        {items.map((log) => renderChecklistRow(log))}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    <div className="flex items-center justify-between pt-1">
                        {extraCount > 0 ? (
                            <span className="text-xs font-medium text-[#4A5D4D]">
                                +{extraCount} more in stack
                            </span>
                        ) : (
                            <span className="text-xs font-medium text-[#4A5D4D]">
                                Full stack shown
                            </span>
                        )}

                        <button
                            type="button"
                            onClick={() => setIsDrawerOpen(true)}
                            className="flex items-center space-x-1 text-xs font-semibold text-[#2D4B3A] hover:text-[#7D2A1B] transition-colors cursor-pointer"
                        >
                            <span>View Full Stack</span>
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>
                </>
            )}

            <AnimatePresence>
                {isDrawerOpen && (
                    <>
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setIsDrawerOpen(false)}
                            className="fixed inset-0 bg-[#1A2E23]/45 backdrop-blur-sm z-50"
                        />
                        <motion.div
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={{ type: 'spring', damping: 28, stiffness: 260 }}
                            className="fixed bottom-0 left-0 right-0 max-h-[85vh] bg-[#F6F1E5] border-t border-[#2D4B3A]/20 rounded-t-3xl z-50 flex flex-col shadow-2xl max-w-lg mx-auto overflow-hidden"
                        >
                            <div className="w-12 h-1 bg-[#2D4B3A]/25 rounded-full mx-auto my-3 flex-shrink-0" />

                            <div className="px-6 pb-4 border-b border-[#2D4B3A]/14 flex-shrink-0 space-y-4">
                                <div className="flex justify-between items-center">
                                    <div>
                                        <h3 className="text-lg font-bold text-[#2D4B3A]">Supplement Stack</h3>
                                        <p className="text-xs text-[#4A5D4D] mt-0.5">Tap any item to log or undo</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setIsDrawerOpen(false)}
                                        aria-label="Close stack drawer"
                                        className="w-8 h-8 rounded-full bg-[#FCF9F2] border border-[#2D4B3A]/25 flex items-center justify-center hover:bg-[#E4EBE0] transition-colors cursor-pointer"
                                    >
                                        <X className="w-4 h-4 text-[#2D4B3A]" />
                                    </button>
                                </div>

                                <div className="space-y-1.5">
                                    <div className="flex justify-between text-xs font-medium text-[#4A5D4D]">
                                        <span>Daily Progress</span>
                                        <span>{totalCount > 0 ? Math.round((takenCount / totalCount) * 100) : 0}% ({takenCount}/{totalCount})</span>
                                    </div>
                                    <div className="w-full h-1.5 bg-[#D5DFCE]/55 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-[#2D4B3A] transition-all duration-500"
                                            style={{ width: `${(takenCount / (totalCount || 1)) * 100}%` }}
                                        />
                                    </div>
                                </div>

                                <div className="relative">
                                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4A5D4D]" />
                                    <label htmlFor="checklist-drawer-search" className="sr-only">
                                        Search supplement by name
                                    </label>
                                    <input
                                        id="checklist-drawer-search"
                                        type="text"
                                        aria-label="Search supplement by name"
                                        placeholder="Search supplement by name..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl pl-10 pr-9 py-2.5 text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:border-[#9A3422]"
                                    />
                                    {searchQuery && (
                                        <button
                                            type="button"
                                            onClick={() => setSearchQuery('')}
                                            aria-label="Clear search"
                                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#4A5D4D] hover:text-[#2D4B3A]"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>

                                <div className="flex space-x-1.5 overflow-x-auto pb-1 scrollbar-none">
                                    {(['All', 'Morning', 'Afternoon', 'Evening', 'Night'] as const).map(tab => (
                                        <button
                                            key={tab}
                                            type="button"
                                            onClick={() => setDrawerFilter(tab)}
                                            className={cn(
                                                "px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors whitespace-nowrap cursor-pointer",
                                                drawerFilter === tab
                                                    ? "bg-[#2D4B3A] text-[#F6F1E5] border-[#2D4B3A]"
                                                    : "bg-[#FCF9F2] border-[#2D4B3A]/15 text-[#2D4B3A] hover:bg-[#E4EBE0]"
                                            )}
                                        >
                                            {tab} ({counts[tab]})
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3 min-h-0 scrollbar-none pb-12">
                                {toggleError && (
                                    <div
                                        role="alert"
                                        className="p-3 rounded-xl bg-[#9A3422]/10 border border-[#9A3422]/30 text-xs font-medium text-[#7D2A1B] flex items-center justify-between gap-2"
                                    >
                                        <div className="flex items-center gap-2 min-w-0">
                                            <AlertCircle className="w-4 h-4 shrink-0 text-[#7D2A1B]" aria-hidden="true" />
                                            <span>{toggleError}</span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setToggleError(null)}
                                            aria-label="Dismiss error"
                                            className="text-[#2D4B3A] hover:text-[#1A2E23] shrink-0 cursor-pointer"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                )}

                                {drawerVisibleLogs.length === 0 ? (
                                    <div className="text-center py-12 text-xs text-[#4A5D4D]">
                                        No supplements match your filter.
                                    </div>
                                ) : (
                                    groupedDrawerLogs.map(({ slot, items }) => (
                                        <div key={slot} className="space-y-2">
                                            <div className="flex items-center justify-between px-1">
                                                <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#4A5D4D]">
                                                    {slot}
                                                </h4>
                                                <span className="text-[11px] font-semibold text-[#4A5D4D]">
                                                    {items.length}
                                                </span>
                                            </div>
                                            <div className="space-y-2.5">
                                                {items.map((log) => renderChecklistRow(log))}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </div>
    )
}
