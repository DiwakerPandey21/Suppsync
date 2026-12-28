'use client'

import { createClient } from '@/utils/supabase/client'
import { DailyChecklist, type Log } from '@/components/dashboard/daily-checklist'
import { ProgressRing } from '@/components/dashboard/progress-ring'
import { InventoryAlerts, type InventoryAlertItem } from '@/components/dashboard/inventory-alerts'
import { ConsistencyHeatmap, type AdherenceData } from '@/components/dashboard/consistency-heatmap'
import { DailyCheckIn } from '@/components/dashboard/daily-check-in'
import { CorrelationChart, type CorrelationData } from '@/components/dashboard/correlation-chart'
import { BudgetWidget, type BudgetItem } from '@/components/dashboard/budget-widget'
import { DashboardSkeleton } from '@/components/dashboard/dashboard-skeleton'
import { ConfettiBurst } from '@/components/dashboard/confetti-burst'
import { SmartTimingOptimizer } from '@/components/dashboard/smart-timing'
import { LogWorkout } from '@/components/dashboard/log-workout'
import { VoiceLogger } from '@/components/dashboard/voice-logger'
import { StreakFreeze } from '@/components/dashboard/streak-freeze'
import { XpBar } from '@/components/dashboard/xp-bar'
import { WeeklyReport } from '@/components/dashboard/weekly-report'
import { DailyChallenge } from '@/components/dashboard/daily-challenge'
import { ExpiryAlerts } from '@/components/dashboard/expiry-alerts'
import { SupplementTimeline } from '@/components/dashboard/supplement-timeline'
import { MoodLogger } from '@/components/dashboard/mood-logger'
import { SmartRecs } from '@/components/dashboard/smart-recs'
import { HandfulScanner } from '@/components/dashboard/handful-scanner'
import { Flame, BarChart3, MessageCircle, Target, Play, ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState, useRef, useCallback } from 'react'

interface SupplementRef {
    id: string
    name: string
    color_hex: string | null
    reorder_url?: string | null
}

interface ScheduleRow {
    id: string
    dosage_amount: number
    dosage_unit: string
    time_of_day: string | null
    trigger_type: string | null
    offset_mins: number | null
    cycle_on_days: number | null
    cycle_off_days: number | null
    cycle_start_date: string | null
    supplements: SupplementRef | SupplementRef[] | null
}

interface InventoryRow {
    id: string
    amount_remaining: number
    total_capacity: number | null
    unit: string
    low_stock_threshold: number
    cost_per_bottle: number | null
    currency: string | null
    supplements: SupplementRef | SupplementRef[] | null
}

interface PastLogRow {
    log_date: string
    status: string
}

interface SubjectiveScoreRow {
    record_date: string
    energy_score: number | null
}

const getSolarTimes = () => {
    const now = new Date()

    const sunrise = new Date(now)
    sunrise.setHours(6, 30, 0, 0)

    const solarNoon = new Date(now)
    solarNoon.setHours(12, 15, 0, 0)

    const sunset = new Date(now)
    sunset.setHours(19, 45, 0, 0)

    return { sunrise, solarNoon, sunset }
}

const formatSolarTime = (baseTime: Date, offsetMins: number) => {
    const targetTime = new Date(baseTime.getTime() + offsetMins * 60000)
    return targetTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

const mapScheduleToLog = (
    sched: ScheduleRow,
    logs: { id: string; schedule_id: string; status: string }[] | null | undefined,
    todayStr: string
): Log => {
    const supplement = Array.isArray(sched.supplements) ? sched.supplements[0] : sched.supplements
    const logForSchedule = logs?.find(l => l.schedule_id === sched.id)

    let isWashout = false
    if (sched.cycle_on_days && sched.cycle_off_days && sched.cycle_start_date) {
        const startDate = new Date(sched.cycle_start_date)
        const today = new Date(todayStr)
        const daysSinceStart = Math.floor((today.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24))
        const cycleLength = sched.cycle_on_days + sched.cycle_off_days
        const dayInCycle = ((daysSinceStart % cycleLength) + cycleLength) % cycleLength
        isWashout = dayInCycle >= sched.cycle_on_days
    }

    const solarTimes = getSolarTimes()
    let timingDisplay = sched.time_of_day || 'Anytime'
    let isSolar = false

    if (sched.trigger_type && sched.trigger_type !== 'fixed') {
        isSolar = true
        let baseTime: Date
        switch (sched.trigger_type) {
            case 'sunrise':
                baseTime = solarTimes.sunrise
                break
            case 'sunset':
                baseTime = solarTimes.sunset
                break
            case 'solar_noon':
                baseTime = solarTimes.solarNoon
                break
            default:
                baseTime = solarTimes.sunrise
        }
        const offset = sched.offset_mins || 0
        const exactTime = formatSolarTime(baseTime, offset)
        const offsetText = offset > 0 ? `+${offset}m` : offset < 0 ? `${offset}m` : ''
        timingDisplay = `${sched.trigger_type} ${offsetText} (${exactTime})`
    }

    return {
        id: sched.id,
        supplement_id: supplement?.id,
        dosage_amount: sched.dosage_amount,
        name: supplement?.name || 'Unknown',
        amount: `${sched.dosage_amount}${sched.dosage_unit}`,
        taken: logForSchedule?.status === 'taken',
        color: supplement?.color_hex || '#3b82f6',
        log_id: logForSchedule?.id,
        isWashout,
        timingDisplay,
        isSolar
    }
}

export default function DashboardPage() {
    const supabase = createClient()

    const [todayLogs, setTodayLogs] = useState<Log[]>([])
    const [lowStockAlerts, setLowStockAlerts] = useState<InventoryAlertItem[]>([])
    const [heatmapData, setHeatmapData] = useState<AdherenceData[]>([])
    const [correlationData, setCorrelationData] = useState<CorrelationData[]>([])
    const [hasCheckedInToday, setHasCheckedInToday] = useState(true)
    const [userId, setUserId] = useState<string | null>(null)
    const [budgetItems, setBudgetItems] = useState<BudgetItem[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [confettiTrigger, setConfettiTrigger] = useState(false)
    const schedulesRef = useRef<ScheduleRow[]>([])

    const date = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
    const todayStr = new Date().toLocaleDateString('en-CA')

    const fireConfetti = useCallback(() => {
        setConfettiTrigger(true)
        setTimeout(() => setConfettiTrigger(false), 150)
    }, [])

    useEffect(() => {
        let active = true

        async function fetchLogs() {
            try {
                const { data: { user } } = await supabase.auth.getUser()
                if (!user || !active) return
                setUserId(user.id)

                const { data: schedules } = await supabase
                    .from('schedules')
                    .select('id, dosage_amount, dosage_unit, time_of_day, trigger_type, offset_mins, cycle_on_days, cycle_off_days, cycle_start_date, supplements(id, name, color_hex)')
                    .eq('user_id', user.id)
                    .eq('is_active', true)

                const { data: logs } = await supabase
                    .from('logs')
                    .select('id, schedule_id, status')
                    .eq('user_id', user.id)
                    .eq('log_date', todayStr)

                if (schedules && active) {
                    const typedSchedules = schedules as ScheduleRow[]
                    const mappedLogs = typedSchedules.map(sched => mapScheduleToLog(sched, logs, todayStr))
                    setTodayLogs(mappedLogs)
                    schedulesRef.current = typedSchedules
                }

                const { data: inventoryItems } = await supabase
                    .from('inventory')
                    .select('id, amount_remaining, total_capacity, unit, low_stock_threshold, cost_per_bottle, currency, supplements(id, name, reorder_url)')
                    .eq('user_id', user.id)

                if (inventoryItems && active) {
                    const typedInventory = inventoryItems as InventoryRow[]
                    const alerts: InventoryAlertItem[] = typedInventory
                        .filter(inv => inv.amount_remaining <= inv.low_stock_threshold)
                        .map(inv => {
                            const supp = Array.isArray(inv.supplements) ? inv.supplements[0] : inv.supplements
                            return {
                                id: inv.id,
                                name: supp?.name || 'Unknown Supplement',
                                amount: Number(inv.amount_remaining),
                                unit: inv.unit,
                                reorderUrl: supp?.reorder_url || null
                            }
                        })
                    setLowStockAlerts(alerts)

                    if (schedules) {
                        const typedSchedules = schedules as ScheduleRow[]
                        const budgetData: BudgetItem[] = typedInventory
                            .filter(inv => inv.cost_per_bottle && inv.total_capacity)
                            .map(inv => {
                                const supp = Array.isArray(inv.supplements) ? inv.supplements[0] : inv.supplements
                                const matchingSched = typedSchedules.find(s => {
                                    const schedSupp = Array.isArray(s.supplements) ? s.supplements[0] : s.supplements
                                    return schedSupp?.id === supp?.id
                                })
                                const dosage = matchingSched?.dosage_amount || 1
                                const servingsTotal = (inv.total_capacity || 1) / dosage
                                const costPerServing = (inv.cost_per_bottle || 0) / servingsTotal
                                const servingsRemaining = Math.floor(inv.amount_remaining / dosage)
                                return {
                                    name: supp?.name || 'Unknown',
                                    costPerServing,
                                    currency: inv.currency || 'USD',
                                    servingsRemaining
                                }
                            })
                        setBudgetItems(budgetData)
                    }
                }

                if (schedules && schedules.length > 0 && active) {
                    const twentyEightDaysAgo = new Date()
                    twentyEightDaysAgo.setDate(twentyEightDaysAgo.getDate() - 28)
                    const startDateStr = twentyEightDaysAgo.toLocaleDateString('en-CA')

                    const { data: pastLogs } = await supabase
                        .from('logs')
                        .select('log_date, status')
                        .eq('user_id', user.id)
                        .gte('log_date', startDateStr)
                        .eq('status', 'taken')

                    const totalActiveSchedules = schedules.length

                    const logsByDate = ((pastLogs || []) as PastLogRow[]).reduce<Record<string, number>>((acc, log) => {
                        acc[log.log_date] = (acc[log.log_date] || 0) + 1
                        return acc
                    }, {})

                    const adherenceArray: AdherenceData[] = []
                    const corrArray: CorrelationData[] = []

                    const { data: pastScores } = await supabase
                        .from('subjective_scores')
                        .select('record_date, energy_score')
                        .eq('user_id', user.id)
                        .gte('record_date', startDateStr)

                    const scoresByDate = ((pastScores || []) as SubjectiveScoreRow[]).reduce<Record<string, number | null>>((acc, score) => {
                        acc[score.record_date] = score.energy_score
                        return acc
                    }, {})

                    for (let i = 27; i >= 0; i--) {
                        const d = new Date()
                        d.setDate(d.getDate() - i)
                        const dateStr = d.toLocaleDateString('en-CA')

                        const takenCount = logsByDate[dateStr] || 0
                        const percentage = Math.min(100, Math.round((takenCount / totalActiveSchedules) * 100))

                        adherenceArray.push({
                            date: dateStr,
                            percentage
                        })

                        corrArray.push({
                            date: dateStr,
                            displayDate: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                            adherence: percentage,
                            energy: scoresByDate[dateStr] ?? null
                        })
                    }
                    if (active) {
                        setHeatmapData(adherenceArray)
                        setCorrelationData(corrArray)
                    }
                }

                const { data: subjectiveScore } = await supabase
                    .from('subjective_scores')
                    .select('id')
                    .eq('user_id', user.id)
                    .eq('record_date', todayStr)
                    .maybeSingle()

                if (active) {
                    setHasCheckedInToday(!!subjectiveScore)
                }
            } catch (err) {
                console.error('Failed to load dashboard data:', err)
            } finally {
                if (active) {
                    setIsLoading(false)
                }
            }
        }

        fetchLogs()
        return () => { active = false }
    }, [supabase, todayStr])

    const completed = todayLogs.filter(log => log.taken).length
    const total = todayLogs.length

    const streak = (() => {
        if (heatmapData.length === 0) return 0
        let count = 0
        const sorted = [...heatmapData].sort((a, b) => b.date.localeCompare(a.date))
        for (const day of sorted) {
            if (day.percentage > 0) {
                count++
            } else {
                break
            }
        }
        return count
    })()

    const handleLogsChange: React.Dispatch<React.SetStateAction<Log[]>> = useCallback((updater) => {
        setTodayLogs((prev) => {
            const next = typeof updater === 'function' ? updater(prev) : updater
            const prevDone = prev.filter(l => l.taken).length
            const nextDone = next.filter(l => l.taken).length
            if (next.length > 0 && nextDone === next.length && prevDone < next.length) {
                setTimeout(() => fireConfetti(), 0)
            }
            return next
        })
    }, [fireConfetti])

    const refreshLogs = async () => {
        if (!userId) return
        const { data: logs } = await supabase
            .from('logs')
            .select('id, schedule_id, status')
            .eq('user_id', userId)
            .eq('log_date', todayStr)

        if (schedulesRef.current.length > 0) {
            const mappedLogs = schedulesRef.current.map(sched => mapScheduleToLog(sched, logs, todayStr))
            handleLogsChange(mappedLogs)
        }
    }

    if (isLoading) {
        return <DashboardSkeleton />
    }

    return (
        <div className="flex min-h-screen flex-col items-center pt-6 pb-32">
            <ConfettiBurst trigger={confettiTrigger} />

            {/* Header */}
            <div className="w-full flex flex-wrap justify-between items-end gap-4 mb-8">
                <div>
                    <p className="text-slate-400 text-xs font-semibold tracking-wider uppercase">{date}</p>
                    <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight mt-1">Daily Overview</h1>
                </div>

                <div className="flex items-center space-x-2">
                    <div className="flex items-center space-x-1.5 bg-slate-900 border border-white/[0.08] px-3 py-1.5 rounded-full" title="Current Streak">
                        <Flame className="w-4 h-4 text-orange-500" />
                        <span className="font-bold text-white text-sm">{streak}</span>
                    </div>
                    <Link
                        href="/analytics"
                        aria-label="Analytics"
                        title="Analytics"
                        className="flex items-center space-x-1.5 bg-cyan-500/10 px-3 py-1.5 rounded-full border border-cyan-500/20 hover:bg-cyan-500/20 transition-colors"
                    >
                        <BarChart3 className="w-4 h-4 text-cyan-400" />
                    </Link>
                    <Link
                        href="/chat"
                        aria-label="Coach Chat"
                        title="Coach Chat"
                        className="flex items-center space-x-1.5 bg-violet-500/10 px-3 py-1.5 rounded-full border border-violet-500/20 hover:bg-violet-500/20 transition-colors"
                    >
                        <MessageCircle className="w-4 h-4 text-violet-400" />
                    </Link>
                    <Link
                        href="/goals"
                        aria-label="Goals"
                        title="Goals"
                        className="flex items-center space-x-1.5 bg-emerald-500/10 px-3 py-1.5 rounded-full border border-emerald-500/20 hover:bg-emerald-500/20 transition-colors"
                    >
                        <Target className="w-4 h-4 text-emerald-400" />
                    </Link>
                </div>
            </div>

            {/* Primary Hierarchy Grid: Daily Progress & Checklist First */}
            <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Column 1 (5/12): Core Daily Execution */}
                <div className="lg:col-span-5 space-y-6">
                    <ProgressRing completed={completed} total={total} />
                    <DailyChecklist logs={todayLogs} setLogs={handleLogsChange} dateStr={todayStr} />
                    <SupplementTimeline />
                    {!hasCheckedInToday && userId && (
                        <DailyCheckIn userId={userId} currentDate={todayStr} />
                    )}
                </div>

                {/* Column 2 (4/12): Trends, Alerts & Budget */}
                <div className="lg:col-span-4 space-y-6">
                    <InventoryAlerts alerts={lowStockAlerts} />
                    <ExpiryAlerts />
                    <ConsistencyHeatmap data={heatmapData} />
                    {correlationData.length > 0 && (
                        <CorrelationChart data={correlationData} />
                    )}
                    {budgetItems.length > 0 && (
                        <BudgetWidget items={budgetItems} />
                    )}
                    <WeeklyReport />
                    <SmartRecs />
                </div>

                {/* Column 3 (3/12): Tools, Check-ins & Progress */}
                <div className="lg:col-span-3 space-y-5">
                    <XpBar />

                    <Link href="/routine" className="block w-full">
                        <div className="bg-blue-600 hover:bg-blue-500 rounded-2xl p-4 flex items-center justify-between transition-colors">
                            <div className="flex items-center space-x-3">
                                <div className="bg-white/15 p-2.5 rounded-xl">
                                    <Play className="w-4 h-4 text-white fill-white" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-white text-sm">Routine Player</h3>
                                    <p className="text-[11px] text-blue-100 font-medium">Step-by-step guided view</p>
                                </div>
                            </div>
                            <ArrowRight className="w-4 h-4 text-white" />
                        </div>
                    </Link>

                    <HandfulScanner onLogsCompleted={refreshLogs} />
                    <SmartTimingOptimizer />
                    <LogWorkout />
                    <MoodLogger />
                    <DailyChallenge />
                    {userId && (
                        <StreakFreeze currentStreak={streak} userId={userId} />
                    )}
                </div>
            </div>

            <VoiceLogger onLogUpdate={refreshLogs} />
        </div>
    )
}
