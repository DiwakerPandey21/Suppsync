'use client'

import { createClient } from '@/utils/supabase/client'
import { ensureUserProfile } from '@/lib/profile-helpers'
import { classifyTimeSlot } from '@/lib/schedule-helpers'
import {
    computeCurrentStreak,
    computeDailyAdherenceMap,
    getLocalDateString,
    syncUserStatsToProfileAndLeaderboard,
} from '@/lib/stats-helpers'
import { DayDial, type DayDialSlot, type DayDialSlotSummary } from '@/components/day-dial/day-dial'
import { DailyChecklist, type Log } from '@/components/dashboard/daily-checklist'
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
import { XpBar, awardXp } from '@/components/dashboard/xp-bar'
import { WeeklyReport } from '@/components/dashboard/weekly-report'
import { DailyChallenge } from '@/components/dashboard/daily-challenge'
import { ExpiryAlerts } from '@/components/dashboard/expiry-alerts'
import { SupplementTimeline } from '@/components/dashboard/supplement-timeline'
import { MoodLogger } from '@/components/dashboard/mood-logger'
import { SmartRecs } from '@/components/dashboard/smart-recs'
import { HandfulScanner } from '@/components/dashboard/handful-scanner'
import { PageContainer } from '@/components/ui/page-container'
import { PageHeader } from '@/components/ui/page-header'
import { SectionCard } from '@/components/ui/section-card'
import { StatTile } from '@/components/ui/stat-tile'
import { EmptyState } from '@/components/ui/empty-state'
import { Button } from '@/components/ui/button'
import {
    Flame,
    BarChart3,
    MessageCircle,
    Target,
    Play,
    ArrowRight,
    CheckCircle2,
    Clock,
    TrendingUp,
    Sparkles,
    ListChecks,
    ClipboardCheck,
    X,
} from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState, useRef, useCallback, useMemo } from 'react'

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

const DIAL_SLOTS: readonly DayDialSlot[] = ['Morning', 'Afternoon', 'Evening', 'Night']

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

const getLogTimeSlot = (log: Log): DayDialSlot =>
    classifyTimeSlot({
        time_of_day: log.timeOfDay ?? log.timingDisplay,
        trigger_type: log.triggerType ?? (log.isSolar ? log.timingDisplay?.split(' ')[0] : null),
        offset_mins: log.offsetMins ?? null,
    })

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
    const [selectedSlot, setSelectedSlot] = useState<DayDialSlot | 'All'>('All')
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
    const quickLoggingIdsRef = useRef<Set<string>>(new Set())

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
    const remainingCount = todayLogs.filter(log => !log.taken && !log.isWashout).length
    const progressPct = total > 0 ? Math.round((completed / total) * 100) : 0

    const avgAdherence28d = useMemo(() => {
        if (heatmapData.length === 0) return 0
        const sum = heatmapData.reduce((acc, pt) => acc + (Number.isFinite(pt.percentage) ? pt.percentage : 0), 0)
        return Math.round(sum / heatmapData.length)
    }, [heatmapData])

    const hasHeatmapActivity = useMemo(
        () => heatmapData.some(pt => Number.isFinite(pt.percentage) && pt.percentage > 0),
        [heatmapData]
    )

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

    const checklistLogs = useMemo(() => {
        if (selectedSlot === 'All') return todayLogs
        return todayLogs.filter(log => getLogTimeSlot(log) === selectedSlot)
    }, [todayLogs, selectedSlot])

    const handleChecklistLogsChange: React.Dispatch<React.SetStateAction<Log[]>> = useCallback((updater) => {
        if (selectedSlot === 'All') {
            handleLogsChange(updater)
            return
        }
        handleLogsChange((prev) => {
            const subset = prev.filter(log => getLogTimeSlot(log) === selectedSlot)
            const nextSubset = typeof updater === 'function' ? updater(subset) : updater
            const byId = new Map(nextSubset.map(item => [item.id, item]))
            return prev.map(item => byId.get(item.id) ?? item)
        })
    }, [selectedSlot, handleLogsChange])

    const dayDialSlots: DayDialSlotSummary[] = useMemo(() => {
        return DIAL_SLOTS.map((slot) => {
            const slotLogs = todayLogs.filter(log => getLogTimeSlot(log) === slot && !log.isWashout)
            return {
                slot,
                total: slotLogs.length,
                taken: slotLogs.filter(log => log.taken).length,
                nextDoses: slotLogs.map(log => ({
                    id: log.id,
                    name: log.name,
                    dosage: log.amount,
                    taken: log.taken,
                })),
            }
        })
    }, [todayLogs])

    const handleSelectSlot = useCallback((slot: DayDialSlot) => {
        setSelectedSlot(prev => (prev === slot ? 'All' : slot))
    }, [])

    const handleQuickLog = useCallback(async (doseId: string) => {
        const target = todayLogs.find(log => log.id === doseId)
        if (!target || target.taken || target.isWashout) return
        if (quickLoggingIdsRef.current.has(doseId)) return

        quickLoggingIdsRef.current.add(doseId)

        handleLogsChange(prev =>
            prev.map(log => (log.id === doseId ? { ...log, taken: true } : log))
        )

        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) {
                handleLogsChange(prev =>
                    prev.map(log => (log.id === doseId ? { ...log, taken: false } : log))
                )
                return
            }

            const { data: existingLog } = await supabase
                .from('logs')
                .select('id, status')
                .eq('schedule_id', doseId)
                .eq('log_date', todayStr)
                .maybeSingle()

            let resolvedLogId: string | undefined

            if (existingLog?.id) {
                if (existingLog.status !== 'taken') {
                    await supabase
                        .from('logs')
                        .update({ status: 'taken' })
                        .eq('id', existingLog.id)
                }
                resolvedLogId = existingLog.id
            } else {
                const { data: inserted, error: insertError } = await supabase
                    .from('logs')
                    .insert([{
                        schedule_id: doseId,
                        user_id: user.id,
                        log_date: todayStr,
                        status: 'taken',
                    }])
                    .select('id')
                    .maybeSingle()

                if (insertError || !inserted?.id) {
                    handleLogsChange(prev =>
                        prev.map(log => (log.id === doseId ? { ...log, taken: false } : log))
                    )
                    return
                }
                resolvedLogId = inserted.id

                if (target.supplement_id && target.dosage_amount) {
                    const { data: inv } = await supabase
                        .from('inventory')
                        .select('id, amount_remaining')
                        .eq('supplement_id', target.supplement_id)
                        .maybeSingle()

                    if (inv) {
                        await supabase
                            .from('inventory')
                            .update({
                                amount_remaining: Math.max(
                                    0,
                                    Number(inv.amount_remaining || 0) - target.dosage_amount
                                ),
                            })
                            .eq('id', inv.id)
                    }
                }

                await awardXp(10)
            }

            handleLogsChange(prev =>
                prev.map(log =>
                    log.id === doseId ? { ...log, taken: true, log_id: resolvedLogId } : log
                )
            )

            await loadAdherenceAndStreak(user.id, schedulesRef.current.length)

            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('suppsync:logs-updated'))
            }
        } catch (err) {
            console.error('Failed to quick-log dose from DayDial:', err)
            handleLogsChange(prev =>
                prev.map(log => (log.id === doseId ? { ...log, taken: false } : log))
            )
        } finally {
            quickLoggingIdsRef.current.delete(doseId)
        }
    }, [todayLogs, handleLogsChange, supabase, todayStr, loadAdherenceAndStreak])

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
        <PageContainer className="space-y-8 pb-32 lg:pb-12">
            <ConfettiBurst trigger={confettiTrigger} />

            {/* Header */}
            <PageHeader
                eyebrow={date}
                title="Daily Overview"
                subtitle="Track today's protocol across morning, afternoon, evening, and night windows."
                badges={
                    <div
                        className="inline-flex items-center space-x-1.5 bg-[#FBF5EE] border border-[#7B1928]/16 px-3 py-1 rounded-full shadow-xs"
                        title="Current Streak"
                    >
                        <Flame className="w-4 h-4 text-[#CF2D20]" />
                        <span className="font-bold text-[#7B1928] text-sm tabular-nums">{streak}d streak</span>
                    </div>
                }
                actions={
                    <>
                        <VoiceLogger onLogUpdate={refreshLogs} inline />
                        <Link
                            href="/analytics"
                            aria-label="Analytics"
                            title="Analytics"
                            className="inline-flex items-center gap-1.5 bg-[#E5F9FC] px-3 py-1.5 rounded-full border border-[#1B6B78]/25 hover:bg-[#1B6B78]/15 transition-colors text-xs font-semibold text-[#1B6B78]"
                        >
                            <BarChart3 className="w-4 h-4 text-[#1B6B78]" />
                            <span className="hidden sm:inline">Analytics</span>
                        </Link>
                        <Link
                            href="/chat"
                            aria-label="Coach Chat"
                            title="Coach Chat"
                            className="inline-flex items-center gap-1.5 bg-[#F3DDD4] px-3 py-1.5 rounded-full border border-[#7B1928]/20 hover:bg-[#E7BCAD]/70 transition-colors text-xs font-semibold text-[#7B1928]"
                        >
                            <MessageCircle className="w-4 h-4 text-[#7B1928]" />
                            <span className="hidden sm:inline">Coach</span>
                        </Link>
                        <Link
                            href="/goals"
                            aria-label="Goals"
                            title="Goals"
                            className="inline-flex items-center gap-1.5 bg-[#E5F9FC] px-3 py-1.5 rounded-full border border-[#7B1928]/20 hover:bg-[#E7BCAD]/45 transition-colors text-xs font-semibold text-[#7B1928]"
                        >
                            <Target className="w-4 h-4 text-[#A82117]" />
                            <span className="hidden sm:inline">Goals</span>
                        </Link>
                    </>
                }
            />

            {/* Summary Strip */}
            <section aria-label="Today's summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <StatTile
                    label="Today's Progress"
                    value={`${progressPct}%`}
                    sublabel={`${completed} of ${total} doses logged`}
                    icon={<CheckCircle2 className="size-4" />}
                    tone={total > 0 && completed === total ? 'teal' : 'default'}
                />
                <StatTile
                    label="Remaining Today"
                    value={remainingCount}
                    sublabel={remainingCount === 0 && total > 0 ? 'All active doses complete' : 'Active doses left'}
                    icon={<Clock className="size-4" />}
                    tone="default"
                />
                <StatTile
                    label="Current Streak"
                    value={`${streak}d`}
                    sublabel="Consecutive active days"
                    icon={<Flame className="size-4" />}
                    tone={streak > 0 ? 'ember' : 'default'}
                />
                <StatTile
                    label="28-Day Average"
                    value={`${avgAdherence28d}%`}
                    sublabel={total > 0 ? 'Daily stack adherence' : 'No active schedule yet'}
                    icon={<TrendingUp className="size-4" />}
                    tone="teal"
                />
            </section>

            {/* Tier 1: Primary Hero — DayDial + Today's List */}
            <section aria-label="Today's protocol hero" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-6 min-w-0 space-y-4">
                    <DayDial
                        slots={dayDialSlots}
                        activeSlot={selectedSlot}
                        onSelectSlot={handleSelectSlot}
                        onQuickLog={handleQuickLog}
                    />
                </div>

                <div className="lg:col-span-6 min-w-0">
                    <SectionCard
                        title="Today's List"
                        subtitle={
                            selectedSlot === 'All'
                                ? 'Tap any item to log or undo, or select a slot in the Day Dial to filter.'
                                : `Filtered to ${selectedSlot} window (${checklistLogs.length} scheduled).`
                        }
                        icon={<ListChecks className="size-4" />}
                        action={
                            <div className="flex flex-wrap items-center gap-2">
                                {selectedSlot !== 'All' && (
                                    <button
                                        type="button"
                                        onClick={() => setSelectedSlot('All')}
                                        className="inline-flex items-center gap-1 rounded-full bg-[#7B1928] text-[#F8ECE1] px-2.5 py-1 text-[11px] font-semibold hover:bg-[#54101B] transition-colors cursor-pointer"
                                    >
                                        <span>{selectedSlot}</span>
                                        <X className="size-3" aria-hidden="true" />
                                    </button>
                                )}
                                <VoiceLogger onLogUpdate={refreshLogs} inline />
                            </div>
                        }
                    >
                        <div className="space-y-4">
                            {total === 0 ? (
                                <EmptyState
                                    className="border-dashed py-8"
                                    icon={<ListChecks className="size-5 text-[#7B1928]" />}
                                    title="No active supplements scheduled"
                                    description="Add supplements and set Morning, Afternoon, Evening, or Night schedules in your Library to populate Today's List."
                                    action={
                                        <Button asChild size="sm">
                                            <Link href="/library">Open Library</Link>
                                        </Button>
                                    }
                                />
                            ) : (
                                <DailyChecklist
                                    logs={checklistLogs}
                                    setLogs={handleChecklistLogsChange}
                                    dateStr={todayStr}
                                />
                            )}

                            <div className="pt-2 border-t border-[#7B1928]/12 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                                <div className="flex-1 min-w-0">
                                    <HandfulScanner onLogsCompleted={refreshLogs} />
                                </div>
                                <Button
                                    asChild
                                    variant="outline"
                                    className="h-11 rounded-xl shrink-0"
                                >
                                    <Link href="/library">Manage Stack</Link>
                                </Button>
                            </div>
                        </div>
                    </SectionCard>
                </div>
            </section>

            {/* Tier 2: Check-in & Full-Day Timeline */}
            <section aria-label="Daily check-in and timeline" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 min-w-0">
                    {!hasCheckedInToday && userId ? (
                        <DailyCheckIn userId={userId} currentDate={todayStr} />
                    ) : (
                        <SectionCard
                            title="Daily Check-In"
                            subtitle="Today's Energy, Focus, and Sleep scores are recorded."
                            icon={<ClipboardCheck className="size-4 text-[#1B6B78]" />}
                            action={
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#E5F9FC] border border-[#1B6B78]/25 px-2.5 py-1 text-[11px] font-bold text-[#1B6B78]">
                                    <CheckCircle2 className="size-3" />
                                    Logged
                                </span>
                            }
                        >
                            <p className="text-xs sm:text-sm text-[#8B313C] leading-relaxed">
                                Your daily wellness check-in is complete. Scores feed directly into your Adherence vs. Wellness correlation chart.
                            </p>
                        </SectionCard>
                    )}
                </div>

                <div className="lg:col-span-7 min-w-0">
                    {completed > 0 ? (
                        <SupplementTimeline />
                    ) : (
                        <EmptyState
                            className="rounded-3xl py-8 px-5"
                            icon={<Clock className="size-5 text-[#1B6B78]" />}
                            title="Today's 24-Hour Timeline"
                            description="Log your first dose from the Day Dial or Today's List to plot exact timestamps across Morning, Afternoon, Evening, and Night."
                        />
                    )}
                </div>
            </section>

            {/* Tier 3: Trends, Alerts & Budget */}
            <section aria-label="Trends and alerts" className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h2 className="text-lg font-bold tracking-tight text-[#7B1928]">Trends, Alerts &amp; Budget</h2>
                        <p className="text-xs text-[#8B313C]">28-day consistency, wellness correlations, stock alerts, and monthly stack spend.</p>
                    </div>
                </div>

                {(lowStockAlerts.length > 0) && (
                    <InventoryAlerts alerts={lowStockAlerts} />
                )}
                <ExpiryAlerts />

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className="lg:col-span-6 min-w-0 space-y-6">
                        {total === 0 || !hasHeatmapActivity ? (
                            <EmptyState
                                className="rounded-3xl py-8 px-5"
                                icon={<TrendingUp className="size-5 text-[#7B1928]" />}
                                title="28-Day Consistency Heatmap"
                                description={
                                    total === 0
                                        ? 'Create active supplement schedules in Library and log daily doses to fill your 28-day consistency calendar.'
                                        : 'Log at least one dose today from the Day Dial or Today\'s List to begin filling your 28-day consistency heatmap.'
                                }
                                action={
                                    total === 0 ? (
                                        <Button asChild variant="outline" size="sm">
                                            <Link href="/library">Set Up Schedules</Link>
                                        </Button>
                                    ) : undefined
                                }
                            />
                        ) : (
                            <ConsistencyHeatmap data={heatmapData} />
                        )}

                        <BudgetWidget items={budgetItems} />
                    </div>

                    <div className="lg:col-span-6 min-w-0 space-y-6">
                        <CorrelationChart data={correlationData} />

                        <SectionCard
                            title="AI Weekly & Daily Guidance"
                            subtitle={
                                hasHeatmapActivity
                                    ? 'Generate an on-demand 7-day adherence summary or today\'s stack tips.'
                                    : 'Log doses and Daily Check-Ins for personalized summaries — you can still preview general stack tips anytime.'
                            }
                            icon={<Sparkles className="size-4 text-[#A82117]" />}
                        >
                            <div className="space-y-3">
                                <WeeklyReport />
                                <SmartRecs />
                            </div>
                        </SectionCard>
                    </div>
                </div>
            </section>

            {/* Tier 4: Secondary Tools, Gamification & Check-ins */}
            <section
                aria-label="Secondary tools and progress"
                className="rounded-[var(--radius-card)] border border-[#7B1928]/14 bg-[#F3DDD4]/40 p-5 sm:p-6 space-y-5"
            >
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h2 className="text-base font-bold tracking-tight text-[#7B1928]">Tools, Progress &amp; Quick Logs</h2>
                        <p className="text-xs text-[#8B313C]">Secondary routines, XP progress, workout &amp; mood check-ins, and streak protection.</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
                    <div className="space-y-4 min-w-0">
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
                    </div>

                    <div className="space-y-4 min-w-0">
                        <SmartTimingOptimizer />
                        <LogWorkout />
                    </div>

                    <div className="space-y-4 min-w-0 md:col-span-2 lg:col-span-1">
                        <MoodLogger />
                        <DailyChallenge />
                        {userId && (
                            <StreakFreeze currentStreak={streak} userId={userId} />
                        )}
                    </div>
                </div>
            </section>
        </PageContainer>
    )
}
