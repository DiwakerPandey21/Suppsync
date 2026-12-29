'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, X, Pill, Sun, Moon, Clock, Dumbbell } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { getLocalDateString } from '@/lib/stats-helpers'
import { Window } from '@/components/haven/haven-controls'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { GlassCard } from '@/components/dashboard/glass-card'
import { ConfettiBurst } from '@/components/dashboard/confetti-burst'
import { Button } from '@/components/ui/button'
import { ErrorState, LoadingSkeleton } from '@/components/ui/haven-states'

interface SupplementJoin {
    id: string
    name: string | null
    form: string | null
}

interface ScheduleRow {
    id: string
    time_of_day: string | null
    reminder_time: string | null
    dosage_amount: number | null
    dosage_unit: string | null
    supplement_id: string
    supplements: SupplementJoin | SupplementJoin[] | null
}

type DoseItem = {
    scheduleId: string
    supplementId: string
    name: string
    form: string
    dosageAmount: number
    dosageUnit: string
}

type ScheduledDose = {
    key: string
    timeOfDay: string
    reminderTime: string | null
    items: DoseItem[]
}

const TIME_ORDER: Record<string, number> = {
    morning: 1,
    'pre-workout': 2,
    'intra-workout': 3,
    'post-workout': 4,
    afternoon: 5,
    evening: 6,
    night: 7,
    anytime: 8,
}

function formatTimeOfDayLabel(timeOfDay: string): string {
    return timeOfDay
        .split('-')
        .map(part => part.charAt(0).toUpperCase() + part.slice(1))
        .join('-')
}

function formatTimeSlot(timeOfDay: string, reminderTime: string | null): string {
    if (reminderTime && /^\d{1,2}:\d{2}/.test(reminderTime)) {
        const [hourStr, minStr] = reminderTime.split(':')
        const hour = parseInt(hourStr, 10)
        const min = parseInt(minStr, 10)
        if (!Number.isNaN(hour) && !Number.isNaN(min)) {
            const period = hour >= 12 ? 'PM' : 'AM'
            const displayHour = hour % 12 === 0 ? 12 : hour % 12
            return `${displayHour}:${String(min).padStart(2, '0')} ${period}`
        }
    }
    return formatTimeOfDayLabel(timeOfDay || 'anytime')
}

function getTimeContext(timeOfDay: string, reminderTime: string | null) {
    const normalized = (timeOfDay || '').toLowerCase()
    if (reminderTime && /^\d{1,2}:\d{2}/.test(reminderTime)) {
        const hour = parseInt(reminderTime.split(':')[0], 10)
        if (hour < 12) return { text: 'Morning Routine', icon: <Sun className="w-6 h-6 text-[var(--hv-accent-warm)]" /> }
        if (hour < 17) return { text: 'Afternoon Routine', icon: <Clock className="w-6 h-6 text-[var(--hv-accent-ink)]" /> }
        return { text: 'Evening Routine', icon: <Moon className="w-6 h-6 text-[var(--hv-accent-ink)]" /> }
    }
    if (normalized.includes('workout')) {
        return { text: `${formatTimeOfDayLabel(normalized)} Routine`, icon: <Dumbbell className="w-6 h-6 text-[var(--hv-accent-ink)]" /> }
    }
    if (normalized === 'evening' || normalized === 'night') {
        return { text: 'Evening Routine', icon: <Moon className="w-6 h-6 text-[var(--hv-accent-ink)]" /> }
    }
    if (normalized === 'afternoon') {
        return { text: 'Afternoon Routine', icon: <Clock className="w-6 h-6 text-[var(--hv-accent-ink)]" /> }
    }
    return { text: 'Morning Routine', icon: <Sun className="w-6 h-6 text-[var(--hv-accent-warm)]" /> }
}

export default function RoutinePlayer() {
    const [supabase] = useState(() => createClient())
    const router = useRouter()
    const { showToast } = useHavenShell()
    const [doses, setDoses] = useState<ScheduledDose[]>([])
    const [currentIndex, setCurrentIndex] = useState(0)
    const [isLoading, setIsLoading] = useState(true)
    const [loadError, setLoadError] = useState<string | null>(null)
    const [isFinished, setIsFinished] = useState(false)
    const [showConfetti, setShowConfetti] = useState(false)

    const loadTodayRoutine = useCallback(async () => {
        setIsLoading(true)
        setLoadError(null)
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            const { data: schedules, error } = await supabase
                .from('schedules')
                .select(`
                    id, time_of_day, reminder_time, dosage_amount, dosage_unit,
                    supplement_id,
                    supplements (id, name, form)
                `)
                .eq('user_id', user.id)
                .eq('is_active', true)

            if (error) throw error

            if (schedules) {
                const groupedMap = new Map<string, ScheduledDose>()

                for (const row of schedules as ScheduleRow[]) {
                    const supp = Array.isArray(row.supplements) ? row.supplements[0] : row.supplements
                    if (!supp) continue

                    const timeOfDay = row.time_of_day || 'anytime'
                    const reminderTime = row.reminder_time || null
                    const groupKey = reminderTime ? `time:${reminderTime}` : `slot:${timeOfDay.toLowerCase()}`
                    const numericDosage = Number(row.dosage_amount ?? 0)

                    const item: DoseItem = {
                        scheduleId: row.id,
                        supplementId: supp.id || row.supplement_id,
                        name: supp.name || 'Supplement',
                        form: supp.form || 'Serving',
                        dosageAmount: Number.isFinite(numericDosage) ? numericDosage : 0,
                        dosageUnit: row.dosage_unit || '',
                    }

                    const existing = groupedMap.get(groupKey)
                    if (existing) {
                        existing.items.push(item)
                    } else {
                        groupedMap.set(groupKey, {
                            key: groupKey,
                            timeOfDay,
                            reminderTime,
                            items: [item],
                        })
                    }
                }

                const grouped = Array.from(groupedMap.values()).sort((a, b) => {
                    if (a.reminderTime && b.reminderTime) {
                        return a.reminderTime.localeCompare(b.reminderTime)
                    }
                    const orderA = TIME_ORDER[a.timeOfDay.toLowerCase()] ?? 99
                    const orderB = TIME_ORDER[b.timeOfDay.toLowerCase()] ?? 99
                    return orderA - orderB
                })

                setDoses(grouped)
            }
        } catch (err) {
            console.error('Failed to load routine:', err)
            setLoadError('Unable to load your scheduled routine.')
        } finally {
            setIsLoading(false)
        }
    }, [supabase])

    useEffect(() => {
        void loadTodayRoutine()
    }, [loadTodayRoutine])

    const logDose = async (status: 'taken' | 'missed') => {
        const dose = doses[currentIndex]
        const { data: { user } } = await supabase.auth.getUser()

        if (user && dose) {
            const todayStr = getLocalDateString()
            const logEntries = dose.items.map(item => ({
                user_id: user.id,
                log_date: todayStr,
                status,
                schedule_id: item.scheduleId,
            }))
            await supabase.from('logs').insert(logEntries)
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('suppsync:logs-updated'))
            }
            showToast(status === 'taken' ? 'Step logged' : 'Step skipped')
        }

        if (currentIndex < doses.length - 1) {
            setCurrentIndex(prev => prev + 1)
        } else {
            setIsFinished(true)
            setShowConfetti(true)
            setTimeout(() => {
                setShowConfetti(false)
            }, 4000)
        }
    }

    if (isLoading) {
        return (
            <Window strong>
                <LoadingSkeleton rows={2} />
            </Window>
        )
    }

    if (loadError) {
        return (
            <Window strong>
                <ErrorState
                    title="Unable to load routine"
                    message={loadError}
                    onRetry={() => void loadTodayRoutine()}
                />
            </Window>
        )
    }

    if (doses.length === 0) {
        return (
            <Window strong>
                <div className="flex flex-col items-center justify-center py-10 px-4 text-center space-y-4">
                    <div className="w-16 h-16 rounded-full bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] flex items-center justify-center">
                        <Pill className="w-8 h-8 text-[var(--hv-accent-ink)]" />
                    </div>
                    <h1 className="text-2xl font-semibold text-[var(--hv-text)]">No stack scheduled</h1>
                    <p className="text-sm text-[var(--hv-mute)] max-w-xs">
                        Add supplements and schedules in your library to start a guided routine.
                    </p>
                    <div className="flex space-x-3 pt-2">
                        <Button type="button" onClick={() => router.push('/library')}>
                            Go to Library
                        </Button>
                        <Button type="button" variant="outline" onClick={() => router.push('/dashboard')}>
                            Back
                        </Button>
                    </div>
                </div>
            </Window>
        )
    }

    if (isFinished) {
        return (
            <Window strong>
                <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                    <ConfettiBurst trigger={showConfetti} />
                    <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                        <div className="w-20 h-20 rounded-full bg-[var(--hv-badge-bg)] border border-[var(--hv-badge-border)] flex items-center justify-center mx-auto mb-6">
                            <Check className="w-10 h-10 text-[var(--hv-accent-ink)]" />
                        </div>
                    </motion.div>
                    <h1 className="text-3xl font-semibold text-[var(--hv-text)] mb-2">Routine Complete</h1>
                    <p className="text-[var(--hv-mute)] mb-8 text-sm">You&apos;ve finished all scheduled steps for today.</p>
                    <Button
                        type="button"
                        onClick={() => router.push('/dashboard')}
                        className="w-full max-w-xs h-11"
                    >
                        Back to Dashboard
                    </Button>
                </div>
            </Window>
        )
    }

    const currentDose = doses[currentIndex]
    const context = getTimeContext(currentDose.timeOfDay, currentDose.reminderTime)
    const timeFormatted = formatTimeSlot(currentDose.timeOfDay, currentDose.reminderTime)

    return (
        <Window strong>
            <div className="flex flex-col gap-5">
                <div className="flex justify-between items-center">
                    <button
                        type="button"
                        onClick={() => router.push('/dashboard')}
                        aria-label="Exit routine player"
                        className="text-[var(--hv-mute)] hover:text-[var(--hv-text)] p-2 rounded-full hover:bg-[var(--hv-pill-bg)] transition-colors cursor-pointer"
                    >
                        <X className="w-5 h-5" />
                    </button>
                    <span className="text-xs font-semibold text-[var(--hv-mute)] tabular-nums">
                        Step {currentIndex + 1} of {doses.length}
                    </span>
                    <div className="w-9" />
                </div>

                <AnimatePresence mode="wait">
                    <motion.div
                        key={currentDose.key}
                        initial={{ opacity: 0, x: 40 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -40 }}
                        transition={{ duration: 0.2 }}
                        className="w-full space-y-5"
                    >
                        <div className="text-center">
                            <div className="flex justify-center mb-2">{context.icon}</div>
                            <h2 className="text-xs font-semibold text-[var(--hv-mute)]">{context.text}</h2>
                            <h1 className="text-3xl font-semibold text-[var(--hv-text)] mt-1.5 tabular-nums">{timeFormatted}</h1>
                        </div>

                        <GlassCard gradient="blue" className="p-5">
                            <h3 className="text-xs font-semibold text-[var(--hv-mute)] mb-3">
                                Scheduled Supplements
                            </h3>
                            <div className="space-y-2.5">
                                {currentDose.items.map((item) => (
                                    <div
                                        key={item.scheduleId}
                                        className="flex items-center justify-between bg-[var(--hv-card)] p-3.5 rounded-2xl border border-[var(--hv-line)]"
                                    >
                                        <div className="flex items-center space-x-3 min-w-0">
                                            <div className="bg-[var(--hv-badge-bg)] border border-[var(--hv-badge-border)] p-2 rounded-full shrink-0">
                                                <Pill className="w-4 h-4 text-[var(--hv-accent-ink)]" />
                                            </div>
                                            <div className="min-w-0">
                                                <span className="font-semibold text-[var(--hv-text)] text-sm block truncate">
                                                    {item.name}
                                                </span>
                                                <span className="text-[11px] text-[var(--hv-mute)] block">{item.form}</span>
                                            </div>
                                        </div>
                                        <span className="text-sm font-bold text-[var(--hv-accent-ink)] shrink-0 ml-2 tabular-nums">
                                            {item.dosageAmount} {item.dosageUnit}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </GlassCard>
                    </motion.div>
                </AnimatePresence>

                <div className="grid grid-cols-2 gap-3 pt-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => void logDose('missed')}
                        className="py-6 rounded-2xl flex flex-col items-center h-auto"
                    >
                        <X className="w-5 h-5 mb-1" />
                        <span>Skip</span>
                    </Button>
                    <Button
                        type="button"
                        variant="mint"
                        onClick={() => void logDose('taken')}
                        className="py-6 rounded-2xl flex flex-col items-center h-auto"
                    >
                        <Check className="w-5 h-5 mb-1" />
                        <span>Take All</span>
                    </Button>
                </div>
            </div>
        </Window>
    )
}
