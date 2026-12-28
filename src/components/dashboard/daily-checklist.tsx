'use client'

import { useState, useMemo } from 'react'
import { cn } from '@/lib/utils'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, PauseCircle, Search, X, Clock, ChevronRight, CheckCircle2 } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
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
    isSolar?: boolean
}

interface DailyChecklistProps {
    logs: Log[]
    setLogs: React.Dispatch<React.SetStateAction<Log[]>>
    dateStr: string
}

const getTimingGroup = (display: string = '') => {
    const d = display.toLowerCase()
    if (d.includes('morning') || d.includes('breakfast') || d.includes('am')) return 'Morning'
    if (d.includes('afternoon') || d.includes('lunch') || d.includes('noon') || (d.includes('pm') && !d.includes('evening') && !d.includes('night'))) return 'Afternoon'
    if (d.includes('evening') || d.includes('dinner')) return 'Evening'
    if (d.includes('night') || d.includes('bed') || d.includes('sleep')) return 'Night'
    return 'Morning'
}

export function DailyChecklist({ logs, setLogs, dateStr }: DailyChecklistProps) {
    const supabase = createClient()
    const [isDrawerOpen, setIsDrawerOpen] = useState(false)
    const [searchQuery, setSearchQuery] = useState('')
    const [drawerFilter, setDrawerFilter] = useState<'All' | 'Morning' | 'Afternoon' | 'Evening' | 'Night'>('All')
    const [dashboardFilter, setDashboardFilter] = useState<'All' | 'Morning' | 'Afternoon' | 'Evening' | 'Night'>('All')

    const toggleLog = async (id: string, currentlyTaken: boolean, currentLogId?: string) => {
        setLogs(currentLogs =>
            currentLogs.map(log =>
                log.id === id ? { ...log, taken: !log.taken } : log
            )
        )

        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return

        if (currentlyTaken && currentLogId) {
            await supabase.from('logs').delete().eq('id', currentLogId)
            setLogs(currentLogs =>
                currentLogs.map(log =>
                    log.id === id ? { ...log, log_id: undefined } : log
                )
            )

            const logItem = logs.find(l => l.id === id)
            if (logItem?.supplement_id && logItem.dosage_amount) {
                const { data: inv } = await supabase
                    .from('inventory')
                    .select('id, amount_remaining')
                    .eq('supplement_id', logItem.supplement_id)
                    .maybeSingle()
                if (inv) {
                    await supabase
                        .from('inventory')
                        .update({ amount_remaining: inv.amount_remaining + logItem.dosage_amount })
                        .eq('id', inv.id)
                }
            }
        } else if (!currentlyTaken) {
            const { data } = await supabase
                .from('logs')
                .insert([{
                    schedule_id: id,
                    user_id: user.id,
                    log_date: dateStr,
                    status: 'taken'
                }])
                .select('id')
                .maybeSingle()

            if (data?.id) {
                awardXp(10)
                setLogs(currentLogs =>
                    currentLogs.map(log =>
                        log.id === id ? { ...log, log_id: data.id } : log
                    )
                )

                const logItem = logs.find(l => l.id === id)
                if (logItem?.supplement_id && logItem.dosage_amount) {
                    const { data: inv } = await supabase
                        .from('inventory')
                        .select('id, amount_remaining')
                        .eq('supplement_id', logItem.supplement_id)
                        .maybeSingle()
                    if (inv) {
                        await supabase
                            .from('inventory')
                            .update({ amount_remaining: Math.max(0, inv.amount_remaining - logItem.dosage_amount) })
                            .eq('id', inv.id)
                    }
                }
            }
        }
    }

    const totalCount = logs.length
    const takenCount = logs.filter(l => l.taken).length

    const nextItem = useMemo(() => {
        return logs.find(l => !l.taken && !l.isWashout)
    }, [logs])

    const counts = useMemo(() => {
        const c = { Morning: 0, Afternoon: 0, Evening: 0, Night: 0, All: logs.length }
        logs.forEach(l => {
            const grp = getTimingGroup(l.timingDisplay) as keyof typeof c
            if (grp in c) c[grp]++
        })
        return c
    }, [logs])

    const dashboardVisibleLogs = useMemo(() => {
        if (dashboardFilter === 'All') return logs
        return logs.filter(l => getTimingGroup(l.timingDisplay) === dashboardFilter)
    }, [logs, dashboardFilter])

    const displayLogs = dashboardVisibleLogs.slice(0, 5)
    const extraCount = Math.max(0, dashboardVisibleLogs.length - 5)

    const drawerVisibleLogs = useMemo(() => {
        return logs.filter(l => {
            const matchesSearch = l.name.toLowerCase().includes(searchQuery.toLowerCase())
            const matchesFilter = drawerFilter === 'All' || getTimingGroup(l.timingDisplay) === drawerFilter
            return matchesSearch && matchesFilter
        })
    }, [logs, searchQuery, drawerFilter])

    return (
        <div className="space-y-4 w-full">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-lg font-bold tracking-tight text-white">Today&apos;s Stack</h2>
                    <p className="text-xs text-slate-400">Active Schedule</p>
                </div>

                <div className="flex items-center space-x-2.5 bg-slate-900/70 border border-white/[0.08] py-1.5 px-3 rounded-2xl">
                    <div className="relative w-8 h-8 flex items-center justify-center">
                        <svg className="w-full h-full transform -rotate-90">
                            <circle cx="16" cy="16" r="13" className="stroke-slate-800" strokeWidth="2.5" fill="transparent" />
                            <circle
                                cx="16"
                                cy="16"
                                r="13"
                                className="stroke-blue-500 transition-all duration-500"
                                strokeWidth="2.5"
                                fill="transparent"
                                strokeDasharray={`${2 * Math.PI * 13}`}
                                strokeDashoffset={`${2 * Math.PI * 13 * (1 - (takenCount / (totalCount || 1)))}`}
                            />
                        </svg>
                        <span className="absolute text-[9px] font-bold text-white">
                            {totalCount > 0 ? Math.round((takenCount / totalCount) * 100) : 0}%
                        </span>
                    </div>
                    <span className="text-xs font-semibold text-slate-300">{takenCount}/{totalCount} Done</span>
                </div>
            </div>

            {totalCount === 0 ? (
                <div className="bg-slate-900/60 border border-white/[0.08] rounded-2xl p-5 text-center space-y-2">
                    <p className="text-sm font-medium text-slate-300">No supplements scheduled for today</p>
                    <p className="text-xs text-slate-500">Add supplements and schedules from your Library to start tracking.</p>
                </div>
            ) : nextItem ? (
                <div className="bg-blue-500/10 border border-blue-500/20 rounded-2xl p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-blue-400 uppercase tracking-wider flex items-center">
                            <Clock className="w-3 h-3 mr-1 shrink-0" /> Up Next
                        </p>
                        <h3 className="font-bold text-white text-base tracking-tight mt-0.5 truncate">{nextItem.name}</h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                            {nextItem.amount} • {nextItem.timingDisplay || 'Morning'}
                        </p>
                    </div>
                    <button
                        onClick={() => toggleLog(nextItem.id, nextItem.taken, nextItem.log_id)}
                        className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors shrink-0 cursor-pointer"
                    >
                        Log Taken
                    </button>
                </div>
            ) : (
                <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 text-center flex items-center justify-center space-x-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-semibold text-emerald-400">All scheduled supplements logged for today</span>
                </div>
            )}

            {totalCount > 0 && (
                <>
                    <div className="flex space-x-1.5 overflow-x-auto pb-1 scrollbar-none">
                        {(['All', 'Morning', 'Afternoon', 'Evening', 'Night'] as const).map(tab => (
                            <button
                                key={tab}
                                onClick={() => setDashboardFilter(tab)}
                                className={cn(
                                    "px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors whitespace-nowrap cursor-pointer",
                                    dashboardFilter === tab
                                        ? "bg-white text-slate-950 border-white"
                                        : "bg-slate-900/60 border-white/[0.06] text-slate-400 hover:text-white"
                                )}
                            >
                                {tab} ({counts[tab]})
                            </button>
                        ))}
                    </div>

                    <div className="space-y-2">
                        {displayLogs.length === 0 ? (
                            <div className="text-center py-6 text-xs text-slate-500 border border-white/[0.06] bg-slate-900/40 rounded-2xl">
                                No supplements scheduled for this time slot.
                            </div>
                        ) : (
                            displayLogs.map((log) => (
                                <div
                                    key={log.id}
                                    onClick={() => !log.isWashout && toggleLog(log.id, log.taken, log.log_id)}
                                    className={cn(
                                        "flex items-center justify-between p-4 rounded-2xl border transition-all relative overflow-hidden",
                                        log.isWashout
                                            ? "bg-amber-500/[0.03] border-amber-500/20 cursor-default"
                                            : log.taken
                                                ? "bg-slate-900/40 border-white/[0.05] opacity-60 cursor-pointer"
                                                : "bg-slate-900/70 border-white/[0.08] hover:border-white/[0.15] cursor-pointer"
                                    )}
                                >
                                    <div
                                        className="absolute left-0 top-0 bottom-0 w-1"
                                        style={{
                                            backgroundColor: log.color,
                                            opacity: log.isWashout ? 0.3 : log.taken ? 0.4 : 1
                                        }}
                                    />

                                    <div className="flex items-center space-x-3 pl-2 min-w-0">
                                        <div className="min-w-0">
                                            <p className={cn(
                                                "font-semibold text-sm tracking-tight truncate",
                                                log.isWashout ? "text-amber-400/80" : log.taken ? "text-slate-400 line-through" : "text-white"
                                            )}>
                                                {log.name}
                                            </p>
                                            <div className="flex items-center space-x-1.5 mt-0.5">
                                                <p className="text-[11px] text-slate-400 font-medium">
                                                    {log.amount} • {log.timingDisplay || 'Morning'}
                                                </p>
                                                {log.isSolar && (
                                                    <span className="text-[10px] font-semibold text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded uppercase">Solar</span>
                                                )}
                                                {log.isWashout && (
                                                    <span className="text-[10px] font-semibold text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded uppercase">Washout</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {log.isWashout ? (
                                        <PauseCircle className="w-5 h-5 text-amber-500/60 shrink-0" />
                                    ) : (
                                        <div className={cn(
                                            "w-5 h-5 rounded-full border flex items-center justify-center transition-colors shrink-0",
                                            log.taken
                                                ? "bg-blue-500 border-blue-500"
                                                : "border-white/20 bg-white/[0.02]"
                                        )}>
                                            {log.taken && <Check className="w-3 h-3 text-white stroke-[3px]" />}
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </div>

                    <div className="flex items-center justify-between pt-1">
                        {extraCount > 0 ? (
                            <span className="text-xs font-medium text-slate-400">
                                +{extraCount} more in stack
                            </span>
                        ) : (
                            <span className="text-xs font-medium text-slate-500">
                                Full stack shown
                            </span>
                        )}

                        <button
                            onClick={() => setIsDrawerOpen(true)}
                            className="flex items-center space-x-1 text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors cursor-pointer"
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
                            className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50"
                        />
                        <motion.div
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={{ type: 'spring', damping: 28, stiffness: 260 }}
                            className="fixed bottom-0 left-0 right-0 max-h-[85vh] bg-[#070b14] border-t border-white/[0.08] rounded-t-3xl z-50 flex flex-col shadow-2xl max-w-lg mx-auto overflow-hidden"
                        >
                            <div className="w-12 h-1 bg-white/20 rounded-full mx-auto my-3 flex-shrink-0" />

                            <div className="px-6 pb-4 border-b border-white/[0.06] flex-shrink-0 space-y-4">
                                <div className="flex justify-between items-center">
                                    <div>
                                        <h3 className="text-lg font-bold text-white">Supplement Stack</h3>
                                        <p className="text-xs text-slate-400 mt-0.5">Tap any item to log or undo</p>
                                    </div>
                                    <button
                                        onClick={() => setIsDrawerOpen(false)}
                                        className="w-8 h-8 rounded-full bg-white/[0.05] border border-white/[0.08] flex items-center justify-center hover:bg-white/10 transition-colors"
                                    >
                                        <X className="w-4 h-4 text-white" />
                                    </button>
                                </div>

                                <div className="space-y-1.5">
                                    <div className="flex justify-between text-xs font-medium text-slate-400">
                                        <span>Daily Progress</span>
                                        <span>{totalCount > 0 ? Math.round((takenCount / totalCount) * 100) : 0}% ({takenCount}/{totalCount})</span>
                                    </div>
                                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-blue-500 transition-all duration-500"
                                            style={{ width: `${(takenCount / (totalCount || 1)) * 100}%` }}
                                        />
                                    </div>
                                </div>

                                <div className="relative">
                                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                                    <input
                                        type="text"
                                        placeholder="Search supplement by name..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="w-full bg-slate-900 border border-white/[0.08] rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500/50"
                                    />
                                    {searchQuery && (
                                        <button
                                            onClick={() => setSearchQuery('')}
                                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>

                                <div className="flex space-x-1.5 overflow-x-auto pb-1 scrollbar-none">
                                    {(['All', 'Morning', 'Afternoon', 'Evening', 'Night'] as const).map(tab => (
                                        <button
                                            key={tab}
                                            onClick={() => setDrawerFilter(tab)}
                                            className={cn(
                                                "px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors whitespace-nowrap",
                                                drawerFilter === tab
                                                    ? "bg-white text-slate-950 border-white"
                                                    : "bg-slate-900 border-white/[0.06] text-slate-400"
                                            )}
                                        >
                                            {tab} ({counts[tab]})
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-2.5 min-h-0 scrollbar-none pb-12">
                                {drawerVisibleLogs.length === 0 ? (
                                    <div className="text-center py-12 text-xs text-slate-500">
                                        No supplements match your filter.
                                    </div>
                                ) : (
                                    drawerVisibleLogs.map((log) => (
                                        <div
                                            key={log.id}
                                            onClick={() => !log.isWashout && toggleLog(log.id, log.taken, log.log_id)}
                                            className={cn(
                                                "flex items-center justify-between p-4 rounded-2xl border transition-all relative overflow-hidden",
                                                log.isWashout
                                                    ? "bg-amber-500/[0.03] border-amber-500/20 cursor-default"
                                                    : log.taken
                                                        ? "bg-slate-900/40 border-white/[0.05] opacity-60 cursor-pointer"
                                                        : "bg-slate-900/70 border-white/[0.08] hover:border-white/[0.15] cursor-pointer"
                                            )}
                                        >
                                            <div
                                                className="absolute left-0 top-0 bottom-0 w-1"
                                                style={{
                                                    backgroundColor: log.color,
                                                    opacity: log.isWashout ? 0.3 : log.taken ? 0.4 : 1
                                                }}
                                            />

                                            <div className="flex items-center space-x-3 pl-2 min-w-0">
                                                <div className="min-w-0">
                                                    <p className={cn(
                                                        "font-semibold text-sm tracking-tight truncate",
                                                        log.isWashout ? "text-amber-400/80" : log.taken ? "text-slate-400 line-through" : "text-white"
                                                    )}>
                                                        {log.name}
                                                    </p>
                                                    <div className="flex items-center space-x-1.5 mt-0.5">
                                                        <p className="text-[11px] text-slate-400 font-medium">
                                                            {log.amount} • {log.timingDisplay || 'Morning'}
                                                        </p>
                                                        {log.isSolar && (
                                                            <span className="text-[10px] font-semibold text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded uppercase">Solar</span>
                                                        )}
                                                        {log.isWashout && (
                                                            <span className="text-[10px] font-semibold text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded uppercase">Washout</span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            {log.isWashout ? (
                                                <PauseCircle className="w-5 h-5 text-amber-500/60 shrink-0" />
                                            ) : (
                                                <div className={cn(
                                                    "w-5 h-5 rounded-full border flex items-center justify-center transition-colors shrink-0",
                                                    log.taken
                                                        ? "bg-blue-500 border-blue-500"
                                                        : "border-white/20 bg-white/[0.02]"
                                                )}>
                                                    {log.taken && <Check className="w-3 h-3 text-white stroke-[3px]" />}
                                                </div>
                                            )}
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
