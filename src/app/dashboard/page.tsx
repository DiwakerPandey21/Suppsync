'use client'

import { createClient } from '@/utils/supabase/client'
import { ensureUserProfile } from '@/lib/profile-helpers'
import {
    computeCurrentStreak,
    computeDailyAdherenceMap,
    getLocalDateString,
    syncUserStatsToProfileAndLeaderboard,
} from '@/lib/stats-helpers'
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

const parseLocalDate = (dateStr: string | null | undefined): Date | null => {
    if (!dateStr || typeof dateStr !== 'string') return null
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim())
    if (match) {
        const year = Number(match[1])
        const month = Number(match[2]) - 1
        const day = Number(match[3])
        const parsed = new Date(year, month, day)
        return Number.isNaN(parsed.getTime()) ? null : parsed
    }
    const fallback = new Date(dateStr)
    return Number.isNaN(fallback.getTime()) ? null : fallback
}

const mapScheduleToLog = (
    sched: ScheduleRow,
    logs: { id: string; schedule_id: string; status: string }[] | null | undefined,
    todayStr: string
): Log => {
    const supplement = Array.isArray(sched.supplements) ? sched.supplements[0] : sched.supplements
    const logForSchedule = logs?.find(l => l.schedule_id === sched.id)

    let isWashout = false
    const onDays = Number(sched.cycle_on_days)
    const offDays = Number(sched.cycle_off_days)
    if (Number.isFinite(onDays) && onDays > 0 && Number.isFinite(offDays) && offDays >= 0 && sched.cycle_start_date) {
        const startDate = parseLocalDate(sched.cycle_start_date)
        const today = parseLocalDate(todayStr)
        if (startDate && today) {
            const daysSinceStart = Math.floor((today.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24))
            const cycleLength = onDays + offDays
            if (Number.isFinite(daysSinceStart) && cycleLength > 0) {
                const dayInCycle = ((daysSinceStart % cycleLength) + cycleLength) % cycleLength
                isWashout = dayInCycle >= onDays
            }
        }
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

    const safeDosageAmount = Number.isFinite(Number(sched.dosage_amount)) && Number(sched.dosage_amount) > 0
        ? Number(sched.dosage_amount)
        : 1

    return {
        id: sched.id,
        supplement_id: supplement?.id,
        dosage_amount: safeDosageAmount,
        name: supplement?.name || 'Unknown Supplement',
        amount: `${sched.dosage_amount ?? 1}${sched.dosage_unit || ''}`,
        taken: logForSchedule?.status === 'taken',
        color: supplement?.color_hex || '#7B1928',
        log_id: logForSchedule?.id,
        isWashout,
        timingDisplay,
        timeOfDay: sched.time_of_day,
        triggerType: sched.trigger_type,
        offsetMins: sched.offset_mins,
        isSolar
    }
}

export default function DashboardPage() {
    const supabase = createClient()

    const [todayLogs, setTodayLogs] = useState<Log[]>([])
    const [lowStockAlerts, setLowStockAlerts] = useState<InventoryAlertItem[]>([])
    const [heatmapData, setHeatmapData] = useState<AdherenceData[]>([])
    const [correlationData, setCorrelationData] = useState<CorrelationData[]>([])
    const [streak, setStreak] = useState(0)
    const [hasCheckedInToday, setHasCheckedInToday] = useState(true)
    const [userId, setUserId] = useState<string | null>(null)
    const [budgetItems, setBudgetItems] = useState<BudgetItem[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [confettiTrigger, setConfettiTrigger] = useState(false)
    const schedulesRef = useRef<ScheduleRow[]>([])

    const date = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
    const todayStr = getLocalDateString()

    const fireConfetti = useCallback(() => {
        setConfettiTrigger(true)
        setTimeout(() => setConfettiTrigger(false), 150)
    }, [])

    const loadAdherenceAndStreak = useCallback(async (uid: string, activeSchedulesCount: number) => {
        const ninetyDaysAgo = new Date()
        ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90)
        const streakStartStr = getLocalDateString(ninetyDaysAgo)

        const { data: pastLogs } = await supabase
            .from('logs')
            .select('log_date, status')
            .eq('user_id', uid)
            .gte('log_date', streakStartStr)
            .eq('status', 'taken')

        const typedPastLogs = (pastLogs || []) as PastLogRow[]
        const takenDates = typedPastLogs.map(l => l.log_date)
        const computedStreak = computeCurrentStreak(takenDates, todayStr)
        setStreak(computedStreak)

        void syncUserStatsToProfileAndLeaderboard(supabase, uid, { streak: computedStreak })

        if (activeSchedulesCount > 0) {
            const dailyAdherence = computeDailyAdherenceMap(
                typedPastLogs,
                activeSchedulesCount,
                28,
                todayStr
            )
            setHeatmapData(dailyAdherence.map(pt => ({ date: pt.date, percentage: pt.percentage })))

            const twentyEightStartStr = dailyAdherence[0]?.date ?? todayStr
            const { data: pastScores } = await supabase
                .from('subjective_scores')
                .select('record_date, energy_score')
                .eq('user_id', uid)
                .gte('record_date', twentyEightStartStr)

            const scoresByDate = ((pastScores || []) as SubjectiveScoreRow[]).reduce<Record<string, number | null>>((acc, score) => {
                acc[score.record_date] = score.energy_score
                return acc
            }, {})

            const corrArray: CorrelationData[] = dailyAdherence.map(pt => {
                const parsed = parseLocalDate(pt.date)
                const displayDate = parsed
                    ? parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                    : pt.date
                return {
                    date: pt.date,
                    displayDate,
                    adherence: pt.percentage,
                    energy: scoresByDate[pt.date] ?? null,
                }
            })
            setCorrelationData(corrArray)
        } else {
            setHeatmapData([])
            setCorrelationData([])
        }
    }, [supabase, todayStr])

    useEffect(() => {
        let active = true

        async function fetchLogs() {
            try {
                const { data: { user } } = await supabase.auth.getUser()
                if (!user || !active) return
                setUserId(user.id)

                await ensureUserProfile(supabase, user)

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
                        .filter(inv => {
                            const rem = Number(inv.amount_remaining)
                            const thresh = Number(inv.low_stock_threshold ?? 5)
                            return Number.isFinite(rem) && Number.isFinite(thresh) && rem <= thresh
                        })
                        .map(inv => {
                            const supp = Array.isArray(inv.supplements) ? inv.supplements[0] : inv.supplements
                            return {
                                id: inv.id,
                                name: supp?.name || 'Unknown Supplement',
                                amount: Number.isFinite(Number(inv.amount_remaining)) ? Number(inv.amount_remaining) : 0,
                                unit: inv.unit || 'units',
                                reorderUrl: supp?.reorder_url || null
                            }
                        })
                    setLowStockAlerts(alerts)

                    if (schedules) {
                        const typedSchedules = schedules as ScheduleRow[]
                        const budgetData: BudgetItem[] = typedInventory
                            .map(inv => {
                                const costBottle = Number(inv.cost_per_bottle)
                                const totalCap = Number(inv.total_capacity)
                                if (!Number.isFinite(costBottle) || costBottle <= 0) return null
                                if (!Number.isFinite(totalCap) || totalCap <= 0) return null

                                const supp = Array.isArray(inv.supplements) ? inv.supplements[0] : inv.supplements
                                const matchingSched = typedSchedules.find(s => {
                                    const schedSupp = Array.isArray(s.supplements) ? s.supplements[0] : s.supplements
                                    return supp?.id && schedSupp?.id === supp.id
                                })
                                const rawDosage = Number(matchingSched?.dosage_amount)
                                const dosage = Number.isFinite(rawDosage) && rawDosage > 0 ? rawDosage : 1
                                const servingsTotal = totalCap / dosage
                                if (!Number.isFinite(servingsTotal) || servingsTotal <= 0) return null

                                const costPerServing = costBottle / servingsTotal
                                const remainingRaw = Number(inv.amount_remaining)
                                const servingsRemaining = Number.isFinite(remainingRaw) && remainingRaw > 0
                                    ? Math.floor(remainingRaw / dosage)
                                    : 0

                                if (!Number.isFinite(costPerServing)) return null

                                return {
                                    name: supp?.name || 'Unknown Supplement',
                                    costPerServing,
                                    currency: inv.currency || 'USD',
                                    servingsRemaining
                                }
                            })
                            .filter((item): item is BudgetItem => item !== null)
                        setBudgetItems(budgetData)
                    }
                }

                if (active) {
                    await loadAdherenceAndStreak(user.id, schedules?.length ?? 0)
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

        void fetchLogs()
        return () => { active = false }
    }, [supabase, todayStr, loadAdherenceAndStreak])

    useEffect(() => {
        if (!userId) return
        const handleLogsUpdated = () => {
            void loadAdherenceAndStreak(userId, schedulesRef.current.length)
        }
        window.addEventListener('suppsync:logs-updated', handleLogsUpdated)
        return () => window.removeEventListener('suppsync:logs-updated', handleLogsUpdated)
    }, [userId, loadAdherenceAndStreak])

    const completed = todayLogs.filter(log => log.taken).length
    const total = todayLogs.length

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
        await loadAdherenceAndStreak(userId, schedulesRef.current.length)
    }

    if (isLoading) {
        return <DashboardSkeleton />
    }

    return (
        <div className="flex min-h-screen flex-col items-center pt-6 pb-32 w-full">
            <ConfettiBurst trigger={confettiTrigger} />

            {/* Header */}
            <div className="w-full flex flex-wrap justify-between items-end gap-4 mb-8">
                <div>
                    <p className="text-[#8B313C] text-xs font-semibold tracking-wider uppercase">{date}</p>
                    <h1 className="text-3xl sm:text-4xl font-black text-[#7B1928] tracking-tight mt-1">Daily Overview</h1>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <VoiceLogger onLogUpdate={refreshLogs} inline />
                    <div className="flex items-center space-x-1.5 bg-[#FBF5EE] border border-[#7B1928]/16 px-3 py-1.5 rounded-full shadow-xs" title="Current Streak">
                        <Flame className="w-4 h-4 text-[#CF2D20]" />
                        <span className="font-bold text-[#7B1928] text-sm">{streak}</span>
                    </div>
                    <Link
                        href="/analytics"
                        aria-label="Analytics"
                        title="Analytics"
                        className="flex items-center space-x-1.5 bg-[#E5F9FC] px-3 py-1.5 rounded-full border border-[#1B6B78]/25 hover:bg-[#1B6B78]/15 transition-colors"
                    >
                        <BarChart3 className="w-4 h-4 text-[#1B6B78]" />
                    </Link>
                    <Link
                        href="/chat"
                        aria-label="Coach Chat"
                        title="Coach Chat"
                        className="flex items-center space-x-1.5 bg-[#F3DDD4] px-3 py-1.5 rounded-full border border-[#7B1928]/20 hover:bg-[#E7BCAD]/70 transition-colors"
                    >
                        <MessageCircle className="w-4 h-4 text-[#7B1928]" />
                    </Link>
                    <Link
                        href="/goals"
                        aria-label="Goals"
                        title="Goals"
                        className="flex items-center space-x-1.5 bg-[#E5F9FC] px-3 py-1.5 rounded-full border border-[#7B1928]/20 hover:bg-[#E7BCAD]/45 transition-colors"
                    >
                        <Target className="w-4 h-4 text-[#A82117]" />
                    </Link>
                </div>
            </div>

            {/* Primary Hierarchy Grid: Daily Progress & Checklist First */}
            <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Column 1 (5/12): Core Daily Execution */}
                <div className="lg:col-span-5 space-y-6 min-w-0">
                    <ProgressRing completed={completed} total={total} />
                    <DailyChecklist logs={todayLogs} setLogs={handleLogsChange} dateStr={todayStr} />
                    <SupplementTimeline />
                    {!hasCheckedInToday && userId && (
                        <DailyCheckIn userId={userId} currentDate={todayStr} />
                    )}
                </div>

                {/* Column 2 (4/12): Trends, Alerts & Budget */}
                <div className="lg:col-span-4 space-y-6 min-w-0">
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
                <div className="lg:col-span-3 space-y-5 min-w-0">
                    <XpBar />

                    <Link href="/routine" className="block w-full">
                        <div className="bg-gradient-to-r from-[#7B1928] to-[#54101B] hover:from-[#54101B] hover:to-[#3D0B13] border border-[#7B1928] rounded-2xl p-4 flex items-center justify-between transition-colors shadow-[0_6px_20px_rgba(123,25,40,0.18)]">
                            <div className="flex items-center space-x-3">
                                <div className="bg-[#F8ECE1]/15 p-2.5 rounded-xl">
                                    <Play className="w-4 h-4 text-[#F8ECE1] fill-[#F8ECE1]" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-[#F8ECE1] text-sm">Routine Player</h3>
                                    <p className="text-[11px] text-[#E5F9FC] font-medium">Step-by-step guided view</p>
                                </div>
                            </div>
                            <ArrowRight className="w-4 h-4 text-[#F8ECE1]" />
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
        </div>
    )
}
