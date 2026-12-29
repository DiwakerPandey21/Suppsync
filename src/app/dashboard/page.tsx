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
import { DEFAULT_SUPPLEMENT_COLOR } from '@/lib/library-helpers'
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
import {
    Card,
    GradientTile,
    PillTabs,
    ScenePill,
    Toggle,
    Window,
    type Item as TabItem,
} from '@/components/haven/haven-controls'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { useTheme } from '@/components/haven/theme-context'
import type { ThemeMode } from '@/lib/theme'
import { SectionCard } from '@/components/ui/section-card'
import { StatTile } from '@/components/ui/stat-tile'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/haven-states'
import { Button } from '@/components/ui/button'
import {
    Flame,
    BarChart3,
    MessageCircle,
    Target,
    CheckCircle2,
    Clock,
    TrendingUp,
    Sparkles,
    ListChecks,
    ClipboardCheck,
    X,
    Sun,
    Sunrise,
    Sunset,
    Moon,
    Heart,
    Check,
    ArrowRight,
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
    created_at?: string | null
    is_active?: boolean | null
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

const DASHBOARD_TAB_ITEMS: TabItem[] = [
    { id: 'All', label: 'All day', icon: <Heart className="w-4 h-4" /> },
    { id: 'Morning', label: 'Morning', icon: <Sun className="w-4 h-4" /> },
    { id: 'Afternoon', label: 'Afternoon', icon: <Sunrise className="w-4 h-4" /> },
    { id: 'Evening', label: 'Evening', icon: <Sunset className="w-4 h-4" /> },
    { id: 'Night', label: 'Night', icon: <Moon className="w-4 h-4" /> },
]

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
        color: supplement?.color_hex || DEFAULT_SUPPLEMENT_COLOR,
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
    const { setTabs, showToast } = useHavenShell()
    const { mode, setMode } = useTheme()

    const [todayLogs, setTodayLogs] = useState<Log[]>([])
    const selectedSlot = mode as DayDialSlot | 'All'
    const setSelectedSlot = useCallback(
        (next: DayDialSlot | 'All' | ((prev: DayDialSlot | 'All') => DayDialSlot | 'All')) => {
            const resolved = typeof next === 'function' ? next(mode as DayDialSlot | 'All') : next
            setMode(resolved as ThemeMode)
        },
        [mode, setMode]
    )
    const [lowStockAlerts, setLowStockAlerts] = useState<InventoryAlertItem[]>([])
    const [heatmapData, setHeatmapData] = useState<AdherenceData[]>([])
    const [correlationData, setCorrelationData] = useState<CorrelationData[]>([])
    const [streak, setStreak] = useState(0)
    const [hasCheckedInToday, setHasCheckedInToday] = useState(true)
    const [userId, setUserId] = useState<string | null>(null)
    const [budgetItems, setBudgetItems] = useState<BudgetItem[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [loadError, setLoadError] = useState<string | null>(null)
    const [confettiTrigger, setConfettiTrigger] = useState(false)
    const schedulesRef = useRef<ScheduleRow[]>([])
    const quickLoggingIdsRef = useRef<Set<string>>(new Set())

    const date = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
    const todayStr = getLocalDateString()

    // Register Haven PillTabs synced with global ThemeProvider + dose-slot filter
    useEffect(() => {
        setTabs(
            <PillTabs
                label="Time of day"
                items={DASHBOARD_TAB_ITEMS}
                value={selectedSlot}
                onChange={(id) => setSelectedSlot(id as DayDialSlot | 'All')}
            />,
            { includesThemeSwitcher: true }
        )
    }, [selectedSlot, setSelectedSlot, setTabs])

    useEffect(() => {
        return () => setTabs(null)
    }, [setTabs])

    const fireConfetti = useCallback(() => {
        setConfettiTrigger(true)
        setTimeout(() => setConfettiTrigger(false), 150)
    }, [])

    const loadAdherenceAndStreak = useCallback(async (uid: string, activeSchedules: readonly ScheduleRow[]) => {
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

        if (activeSchedules.length > 0) {
            const dailyAdherence = computeDailyAdherenceMap(
                typedPastLogs,
                activeSchedules,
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

    const fetchDashboardData = useCallback(async () => {
        setLoadError(null)
        try {
            const { data: { user }, error: userError } = await supabase.auth.getUser()
            if (userError) throw userError
            if (!user) return
            setUserId(user.id)

            await ensureUserProfile(supabase, user)

            const { data: schedules, error: schedError } = await supabase
                .from('schedules')
                .select('id, dosage_amount, dosage_unit, time_of_day, trigger_type, offset_mins, cycle_on_days, cycle_off_days, cycle_start_date, created_at, is_active, supplements(id, name, color_hex)')
                .eq('user_id', user.id)
                .eq('is_active', true)

            if (schedError) throw schedError

            const { data: logs, error: logsError } = await supabase
                .from('logs')
                .select('id, schedule_id, status')
                .eq('user_id', user.id)
                .eq('log_date', todayStr)

            if (logsError) throw logsError

            const typedSchedules = (schedules || []) as ScheduleRow[]
            const mappedLogs = typedSchedules.map(sched => mapScheduleToLog(sched, logs, todayStr))
            setTodayLogs(mappedLogs)
            schedulesRef.current = typedSchedules

            const { data: inventoryItems } = await supabase
                .from('inventory')
                .select('id, amount_remaining, total_capacity, unit, low_stock_threshold, cost_per_bottle, currency, supplements(id, name, reorder_url)')
                .eq('user_id', user.id)

            if (inventoryItems) {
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

            await loadAdherenceAndStreak(user.id, typedSchedules)

            const { data: subjectiveScore } = await supabase
                .from('subjective_scores')
                .select('id')
                .eq('user_id', user.id)
                .eq('record_date', todayStr)
                .maybeSingle()

            setHasCheckedInToday(!!subjectiveScore)
        } catch (err) {
            console.error('Failed to load dashboard data:', err)
            setLoadError('Unable to load your daily dashboard right now. Check your connection and try again.')
        } finally {
            setIsLoading(false)
        }
    }, [supabase, todayStr, loadAdherenceAndStreak])

    useEffect(() => {
        void fetchDashboardData()
    }, [fetchDashboardData])

    useEffect(() => {
        if (!userId) return
        const handleLogsUpdated = () => {
            void loadAdherenceAndStreak(userId, schedulesRef.current)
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

    const visibleSlotLogs = useMemo(() => {
        if (selectedSlot === 'All') return todayLogs
        return todayLogs.filter(log => getLogTimeSlot(log) === selectedSlot)
    }, [todayLogs, selectedSlot])

    const selectedSlotCount = visibleSlotLogs.length

    const nextPendingDose = useMemo(
        () => visibleSlotLogs.find(log => !log.taken && !log.isWashout) ?? null,
        [visibleSlotLogs]
    )

    const featuredDose = useMemo(() => {
        if (visibleSlotLogs.length === 0) return null
        return nextPendingDose ?? visibleSlotLogs[0]
    }, [visibleSlotLogs, nextPendingDose])

    const secondaryDose = useMemo(() => {
        const pool = visibleSlotLogs.filter(log => !log.isWashout && log.id !== featuredDose?.id)
        return pool[0] ?? null
    }, [visibleSlotLogs, featuredDose])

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
    }, [setSelectedSlot])

    const toggleDoseWithUndo = useCallback(async (
        doseId: string,
        nextTakenState?: boolean,
        suppressToast = false
    ) => {
        const target = todayLogs.find(log => log.id === doseId)
        if (!target || target.isWashout) return
        const shouldTake = nextTakenState !== undefined ? nextTakenState : !target.taken
        if (shouldTake === target.taken) return
        if (quickLoggingIdsRef.current.has(doseId)) return

        quickLoggingIdsRef.current.add(doseId)

        handleLogsChange(prev =>
            prev.map(log => (log.id === doseId ? { ...log, taken: shouldTake } : log))
        )

        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) {
                handleLogsChange(prev =>
                    prev.map(log => (log.id === doseId ? { ...log, taken: target.taken } : log))
                )
                return
            }

            if (shouldTake) {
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

                await loadAdherenceAndStreak(user.id, schedulesRef.current)
                if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('suppsync:logs-updated'))
                }
                if (!suppressToast) {
                    showToast(`${target.name} logged`, {
                        label: 'Undo',
                        onUndo: () => void toggleDoseWithUndo(doseId, false, true),
                    })
                }
            } else {
                const { error: deleteError } = target.log_id
                    ? await supabase.from('logs').delete().eq('id', target.log_id)
                    : await supabase
                        .from('logs')
                        .delete()
                        .eq('schedule_id', doseId)
                        .eq('user_id', user.id)
                        .eq('log_date', todayStr)

                if (deleteError) {
                    handleLogsChange(prev =>
                        prev.map(log => (log.id === doseId ? { ...log, taken: true } : log))
                    )
                    return
                }

                handleLogsChange(prev =>
                    prev.map(log =>
                        log.id === doseId ? { ...log, taken: false, log_id: undefined } : log
                    )
                )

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
                                amount_remaining: Number(inv.amount_remaining || 0) + target.dosage_amount,
                            })
                            .eq('id', inv.id)
                    }
                }

                await loadAdherenceAndStreak(user.id, schedulesRef.current)
                if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('suppsync:logs-updated'))
                }
                if (!suppressToast) {
                    showToast(`${target.name} removed`, {
                        label: 'Undo',
                        onUndo: () => void toggleDoseWithUndo(doseId, true, true),
                    })
                }
            }
        } catch (err) {
            console.error('Failed to toggle dose:', err)
            handleLogsChange(prev =>
                prev.map(log => (log.id === doseId ? { ...log, taken: target.taken } : log))
            )
        } finally {
            quickLoggingIdsRef.current.delete(doseId)
        }
    }, [todayLogs, handleLogsChange, supabase, todayStr, loadAdherenceAndStreak, showToast])

    const handleQuickLog = useCallback(async (doseId: string) => {
        await toggleDoseWithUndo(doseId, true)
    }, [toggleDoseWithUndo])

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
        await loadAdherenceAndStreak(userId, schedulesRef.current)
    }

    if (isLoading) {
        return <DashboardSkeleton />
    }

    if (loadError) {
        return (
            <Window>
                <ErrorState
                    title="Unable to load Daily Overview"
                    message={loadError}
                    onRetry={() => {
                        setIsLoading(true)
                        void fetchDashboardData()
                    }}
                />
            </Window>
        )
    }

    return (
        <Window>
            <ConfettiBurst trigger={confettiTrigger} />

            <div className="space-y-7">
                {/* Top Header Bar */}
                <header className="flex flex-wrap items-center justify-between gap-3 px-1">
                    <div>
                        <p className="text-[12.5px] font-medium text-[var(--hv-mute)]">{date}</p>
                        <h1 className="font-display text-[26px] font-semibold tracking-tight text-[var(--hv-text)] leading-tight">
                            Daily Overview
                        </h1>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <span
                            className="hv-chip tabular-nums"
                            title="Current Streak"
                        >
                            <Flame className="w-3.5 h-3.5 text-[var(--hv-accent-warm)]" />
                            <span>{streak}d streak</span>
                        </span>
                        <Link
                            href="/analytics"
                            aria-label="Analytics"
                            className="hv-chip hover:bg-[var(--hv-card-hover)] transition-colors"
                        >
                            <BarChart3 className="w-3.5 h-3.5 text-[var(--hv-accent-ink)]" />
                            <span className="hidden sm:inline">Analytics</span>
                        </Link>
                        <Link
                            href="/chat"
                            aria-label="Coach Chat"
                            className="hv-chip hover:bg-[var(--hv-card-hover)] transition-colors"
                        >
                            <MessageCircle className="w-3.5 h-3.5 text-[var(--hv-accent-ink)]" />
                            <span className="hidden sm:inline">Coach</span>
                        </Link>
                        <Link
                            href="/goals"
                            aria-label="Goals"
                            className="hv-chip hover:bg-[var(--hv-card-hover)] transition-colors"
                        >
                            <Target className="w-3.5 h-3.5 text-[var(--hv-accent-warm)]" />
                            <span className="hidden sm:inline">Goals</span>
                        </Link>
                    </div>
                </header>

                {/* Haven Reference Top Grid: Next Dose + Routine/Tiles/Check-in (Left) & DayDial + Stack Coach (Right) */}
                <div className="hv-grid">
                    <div className="hv-col">
                        {/* Next Dose Hero Card */}
                        <Card index={0}>
                            <div className="min-h-[212px] flex flex-col justify-between items-start gap-4">
                                <div className="w-full flex items-center justify-between gap-2">
                                    <span className="hv-chip">
                                        <span className="inline-block w-2 h-2 rounded-full bg-[var(--hv-accent-ink)]" aria-hidden="true" />
                                        <span>Next dose</span>
                                    </span>
                                    {selectedSlot !== 'All' && (
                                        <button
                                            type="button"
                                            onClick={() => setSelectedSlot('All')}
                                            className="hv-chip hover:bg-[var(--hv-card-hover)] transition-colors"
                                        >
                                            <span>{selectedSlot}</span>
                                            <X className="w-3 h-3" aria-hidden="true" />
                                        </button>
                                    )}
                                </div>

                                {total === 0 ? (
                                    <div className="w-full flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                                        <div>
                                            <h2 className="hv-title text-[26px]">Build your daily stack</h2>
                                            <p className="hv-label">Add supplements and schedules in Library to begin tracking.</p>
                                        </div>
                                        <Button asChild size="sm" className="shrink-0">
                                            <Link href="/library">Open Library</Link>
                                        </Button>
                                    </div>
                                ) : nextPendingDose ? (
                                    <div className="w-full flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                                        <div className="min-w-0">
                                            <h2 className="hv-title truncate" style={{ fontSize: 26 }}>
                                                {nextPendingDose.name}
                                            </h2>
                                            <p className="hv-label">
                                                {nextPendingDose.amount} · {nextPendingDose.timingDisplay || 'Scheduled today'}
                                            </p>
                                        </div>
                                        <Button
                                            type="button"
                                            onClick={() => void toggleDoseWithUndo(nextPendingDose.id, true)}
                                            className="shrink-0"
                                        >
                                            <Check className="w-4 h-4" aria-hidden="true" />
                                            <span>Log dose</span>
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="w-full flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                                        <div>
                                            <h2 className="hv-title" style={{ fontSize: 26 }}>
                                                All doses logged
                                            </h2>
                                            <p className="hv-label">
                                                {selectedSlot === 'All'
                                                    ? `Completed ${completed} of ${total} scheduled doses today.`
                                                    : `All ${selectedSlot.toLowerCase()} doses are logged.`}
                                            </p>
                                        </div>
                                        <Link
                                            href="/library"
                                            className="hv-chip hover:bg-[var(--hv-card-hover)] transition-colors shrink-0"
                                        >
                                            <span>Manage stack</span>
                                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                                        </Link>
                                    </div>
                                )}
                            </div>
                        </Card>

                        {/* Split Sub-Grid */}
                        <div className="hv-split">
                            <div className="hv-col">
                                <ScenePill
                                    icon={<Sun className="w-5 h-5" />}
                                    title={selectedSlot === 'All' ? 'Daily routine' : `${selectedSlot} stack`}
                                    subtitle="Routine"
                                    playLabel="Start routine"
                                    href="/routine"
                                />

                                <Card index={3}>
                                    <div className="min-h-[180px] flex flex-col justify-between gap-4">
                                        {secondaryDose ? (
                                            <>
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="hv-chip">
                                                        {getLogTimeSlot(secondaryDose)}
                                                    </span>
                                                    <span className="text-xs font-semibold text-[var(--hv-mute)] tabular-nums">
                                                        {secondaryDose.taken ? 'Taken' : 'Due'}
                                                    </span>
                                                </div>
                                                <div className="space-y-3">
                                                    <div>
                                                        <div className="hv-title truncate">{secondaryDose.name}</div>
                                                        <div className="hv-label truncate">
                                                            {secondaryDose.amount} · {secondaryDose.timingDisplay || 'Scheduled'}
                                                        </div>
                                                    </div>
                                                    <Toggle
                                                        label={`${secondaryDose.name} taken`}
                                                        checked={secondaryDose.taken}
                                                        onChange={(val) => void toggleDoseWithUndo(secondaryDose.id, val)}
                                                    />
                                                </div>
                                            </>
                                        ) : (
                                            <div className="flex flex-col justify-end h-full gap-2">
                                                <div className="hv-title">
                                                    {total === 0 ? 'No other doses' : 'Stack overview'}
                                                </div>
                                                <div className="hv-label">
                                                    {total === 0
                                                        ? 'Add schedules in Library to see quick toggles here.'
                                                        : `${completed} of ${total} doses completed today.`}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </Card>
                            </div>

                            <div className="hv-col">
                                <GradientTile on={Boolean(featuredDose?.taken)} index={4}>
                                    <div className="hv-row">
                                        <span className="hv-chip">
                                            {featuredDose ? getLogTimeSlot(featuredDose) : 'Current dose'}
                                        </span>
                                        <b style={{ fontSize: 13.5 }}>
                                            {featuredDose ? (featuredDose.taken ? 'Taken' : 'Due') : 'Ready'}
                                        </b>
                                    </div>
                                    {featuredDose ? (
                                        <div>
                                            <div className="hv-title truncate">{featuredDose.name}</div>
                                            <div className="hv-label truncate" style={{ marginBottom: 14 }}>
                                                {featuredDose.amount} · {featuredDose.timingDisplay || 'Scheduled'}
                                            </div>
                                            <Toggle
                                                label={`${featuredDose.name} taken`}
                                                checked={featuredDose.taken}
                                                onChange={(val) => void toggleDoseWithUndo(featuredDose.id, val)}
                                            />
                                        </div>
                                    ) : (
                                        <div>
                                            <div className="hv-title">No dose due</div>
                                            <div className="hv-label">Schedule a supplement in Library.</div>
                                        </div>
                                    )}
                                </GradientTile>

                                {userId && !hasCheckedInToday ? (
                                    <DailyCheckIn
                                        userId={userId}
                                        currentDate={todayStr}
                                        onSaved={() => setHasCheckedInToday(true)}
                                    />
                                ) : (
                                    <Card index={5} className="py-4">
                                        <div className="flex items-center justify-between gap-3">
                                            <div className="min-w-0">
                                                <div className="hv-title text-base">Daily check-in</div>
                                                <div className="hv-label truncate">Energy, focus &amp; sleep logged</div>
                                            </div>
                                            <span className="inline-flex items-center gap-1 rounded-full bg-[#8ef0d6] text-[#1d3a35] px-3 py-1 text-xs font-bold shrink-0">
                                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                                <span>Logged</span>
                                            </span>
                                        </div>
                                    </Card>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Right Column: DayDial + Stack Coach Card */}
                    <div className="hv-col">
                        <DayDial
                            slots={dayDialSlots}
                            activeSlot={selectedSlot}
                            onSelectSlot={handleSelectSlot}
                            onQuickLog={handleQuickLog}
                        />

                        <Card index={5}>
                            <div className="min-h-[140px] flex flex-col items-start justify-between gap-3">
                                <div className="w-full flex items-center justify-between gap-2">
                                    <span className="hv-chip">Stack coach</span>
                                    <Link
                                        href="/disclaimer"
                                        className="text-[11px] font-medium text-[var(--hv-accent-ink)] underline underline-offset-2 hover:text-[var(--hv-accent-warm)]"
                                    >
                                        Health disclaimer
                                    </Link>
                                </div>
                                <div className="w-full flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                                    <div>
                                        <div className="hv-title" style={{ fontSize: 22 }}>
                                            Ask about your timing
                                        </div>
                                        <div className="hv-label">
                                            Tracking guidance, not medical advice.
                                        </div>
                                    </div>
                                    <Button asChild size="sm" variant="outline" className="shrink-0">
                                        <Link href="/chat">Open Coach</Link>
                                    </Button>
                                </div>
                            </div>
                        </Card>
                    </div>
                </div>

                {/* Below the fold: Summary Strip + Full Checklist + Timeline + Heatmap + AI + Secondary Tools */}
                <div className="border-t border-[var(--hv-line)] pt-6 space-y-6">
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

                    {/* Full Checklist & 24h Timeline */}
                    <section aria-label="Daily checklist and 24-hour timeline" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <div className="lg:col-span-6 min-w-0">
                            <SectionCard
                                title="Today's List"
                                subtitle={
                                    selectedSlot === 'All'
                                        ? 'Tap any item to log or undo, or switch tabs above.'
                                        : `Filtered to ${selectedSlot} window (${selectedSlotCount} scheduled).`
                                }
                                icon={<ListChecks className="size-4" />}
                                action={
                                    <div className="flex flex-wrap items-center gap-2">
                                        {selectedSlot !== 'All' && (
                                            <button
                                                type="button"
                                                onClick={() => setSelectedSlot('All')}
                                                className="inline-flex items-center gap-1 rounded-full bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)] px-2.5 py-1 text-[11px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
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
                                            icon={<ListChecks className="size-5" />}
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
                                            logs={todayLogs}
                                            setLogs={handleLogsChange}
                                            dateStr={todayStr}
                                            activeSlot={selectedSlot}
                                            onSelectSlot={(slot) => setSelectedSlot(slot)}
                                        />
                                    )}

                                    <div className="pt-3 border-t border-[var(--hv-line)] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                                        <div className="flex-1 min-w-0">
                                            <HandfulScanner onLogsCompleted={refreshLogs} />
                                        </div>
                                        <Button
                                            asChild
                                            variant="outline"
                                            className="h-11 shrink-0"
                                        >
                                            <Link href="/library">Manage Stack</Link>
                                        </Button>
                                    </div>
                                    <p className="text-[11px] text-[var(--hv-mute)]">
                                        AI pill scanning helps match your stack.{' '}
                                        <Link href="/disclaimer" className="text-[var(--hv-accent-ink)] underline underline-offset-2 hover:text-[var(--hv-accent-warm)]">
                                            Health disclaimer
                                        </Link>
                                    </p>
                                </div>
                            </SectionCard>
                        </div>

                        <div className="lg:col-span-6 min-w-0 space-y-6">
                            {completed > 0 ? (
                                <SupplementTimeline />
                            ) : (
                                <EmptyState
                                    className="py-8 px-5"
                                    icon={<Clock className="size-5" />}
                                    title="Today's 24-Hour Timeline"
                                    description="Log your first dose from the Day Dial or Today's List to plot exact timestamps across Morning, Afternoon, Evening, and Night."
                                />
                            )}

                            {userId && hasCheckedInToday && (
                                <SectionCard
                                    title="Daily Check-In"
                                    subtitle="Today's Energy, Focus, and Sleep Quality scores are recorded."
                                    icon={<ClipboardCheck className="size-4" />}
                                    action={
                                        <span className="inline-flex items-center gap-1 rounded-full bg-[#8ef0d6] px-2.5 py-1 text-[11px] font-bold text-[#1d3a35]">
                                            <CheckCircle2 className="size-3" />
                                            Logged
                                        </span>
                                    }
                                >
                                    <p className="text-xs sm:text-sm text-[var(--hv-mute)] leading-relaxed">
                                        Your daily wellness check-in is complete. Scores feed directly into your Adherence vs. Wellness correlation chart.
                                    </p>
                                </SectionCard>
                            )}
                        </div>
                    </section>

                    {/* Alerts, Heatmap, Budget & AI Guidance */}
                    <section aria-label="Trends and alerts" className="space-y-6">
                        <div>
                            <h2 className="font-display text-[17.5px] font-semibold tracking-tight text-[var(--hv-text)]">Trends, Alerts &amp; Budget</h2>
                            <p className="text-xs text-[var(--hv-mute)]">28-day consistency, wellness correlations, stock alerts, and monthly stack spend.</p>
                        </div>

                        {lowStockAlerts.length > 0 && (
                            <InventoryAlerts alerts={lowStockAlerts} />
                        )}
                        <ExpiryAlerts />

                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                            <div className="lg:col-span-6 min-w-0 space-y-6">
                                {total === 0 || !hasHeatmapActivity ? (
                                    <EmptyState
                                        className="py-8 px-5"
                                        icon={<TrendingUp className="size-5" />}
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
                                    icon={<Sparkles className="size-4" />}
                                    action={
                                        <Link
                                            href="/disclaimer"
                                            className="text-[11px] font-medium text-[var(--hv-accent-ink)] underline underline-offset-2 hover:text-[var(--hv-accent-warm)]"
                                        >
                                            Disclaimer
                                        </Link>
                                    }
                                >
                                    <div className="space-y-3">
                                        <WeeklyReport />
                                        <SmartRecs />
                                    </div>
                                </SectionCard>
                            </div>
                        </div>
                    </section>

                    {/* Secondary Tools & XP */}
                    <section
                        aria-label="Secondary tools and progress"
                        className="rounded-[28px] border border-[var(--hv-line)] bg-[var(--hv-card)] p-5 sm:p-6 space-y-5"
                    >
                        <div>
                            <h2 className="font-display text-base font-semibold tracking-tight text-[var(--hv-text)]">Tools, Progress &amp; Quick Logs</h2>
                            <p className="text-xs text-[var(--hv-mute)]">Timing reviews, workout &amp; mood check-ins, XP progress, and streak protection.</p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
                            <div className="space-y-4 min-w-0">
                                <XpBar />
                                <ScenePill
                                    icon={<Sun className="w-5 h-5" />}
                                    title="Routine Player"
                                    subtitle="Step-by-step guided view"
                                    playLabel="Open routine player"
                                    href="/routine"
                                />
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
                </div>
            </div>
        </Window>
    )
}
