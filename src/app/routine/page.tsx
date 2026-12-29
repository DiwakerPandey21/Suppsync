'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, X, Pill, Sun, Moon, Clock, Dumbbell, Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { GlassCard } from '@/components/dashboard/glass-card'
import { ConfettiBurst } from '@/components/dashboard/confetti-burst'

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
        if (hour < 12) return { text: 'Morning Routine', icon: <Sun className="w-6 h-6 text-[#925C37]" /> }
        if (hour < 17) return { text: 'Afternoon Routine', icon: <Clock className="w-6 h-6 text-[#445642]" /> }
        return { text: 'Evening Routine', icon: <Moon className="w-6 h-6 text-[#2D4B3A]" /> }
    }
    if (normalized.includes('workout')) {
        return { text: `${formatTimeOfDayLabel(normalized)} Routine`, icon: <Dumbbell className="w-6 h-6 text-[#445642]" /> }
    }
    if (normalized === 'evening' || normalized === 'night') {
        return { text: 'Evening Routine', icon: <Moon className="w-6 h-6 text-[#2D4B3A]" /> }
    }
    if (normalized === 'afternoon') {
        return { text: 'Afternoon Routine', icon: <Clock className="w-6 h-6 text-[#445642]" /> }
    }
    return { text: 'Morning Routine', icon: <Sun className="w-6 h-6 text-[#925C37]" /> }
}

export default function RoutinePlayer() {
    const [supabase] = useState(() => createClient())
    const router = useRouter()
    const [doses, setDoses] = useState<ScheduledDose[]>([])
    const [currentIndex, setCurrentIndex] = useState(0)
    const [isLoading, setIsLoading] = useState(true)
    const [isFinished, setIsFinished] = useState(false)
    const [showConfetti, setShowConfetti] = useState(false)

    useEffect(() => {
        const client = createClient()
        let active = true

        async function loadTodayRoutine() {
            setIsLoading(true)
            try {
                const { data: { user } } = await client.auth.getUser()
                if (!user || !active) return

                const { data: schedules } = await client
                    .from('schedules')
                    .select(`
                        id, time_of_day, reminder_time, dosage_amount, dosage_unit,
                        supplement_id,
                        supplements (id, name, form)
                    `)
                    .eq('user_id', user.id)
                    .eq('is_active', true)

                if (schedules && active) {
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
            } finally {
                if (active) setIsLoading(false)
            }
        }

        loadTodayRoutine()
        return () => { active = false }
    }, [])

    const logDose = async (status: 'taken' | 'missed') => {
        const dose = doses[currentIndex]
        const { data: { user } } = await supabase.auth.getUser()

        if (user && dose) {
            const todayStr = new Date().toLocaleDateString('en-CA')
            const logEntries = dose.items.map(item => ({
                user_id: user.id,
                log_date: todayStr,
                status,
                schedule_id: item.scheduleId,
            }))
            await supabase.from('logs').insert(logEntries)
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
            <div className="min-h-screen flex-1 flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-[#2D4B3A]" />
            </div>
        )
    }

    if (doses.length === 0) {
        return (
            <div className="min-h-screen flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-[#FCF9F2] border border-[#2D4B3A]/16 flex items-center justify-center">
                    <Pill className="w-8 h-8 text-[#2D4B3A]" />
                </div>
                <h1 className="text-2xl font-black text-[#2D4B3A]">No stack scheduled</h1>
                <p className="text-sm text-[#4A5D4D] max-w-xs">
                    Add supplements and schedules in your library to start a guided routine.
                </p>
                <div className="flex space-x-3 pt-4">
                    <button
                        type="button"
                        onClick={() => router.push('/library')}
                        className="px-5 py-2.5 bg-[#2D4B3A] hover:bg-[#20372A] rounded-xl text-sm font-semibold text-[#F6F1E5] transition-colors cursor-pointer"
                    >
                        Go to Library
                    </button>
                    <button
                        type="button"
                        onClick={() => router.push('/dashboard')}
                        className="px-5 py-2.5 bg-[#FCF9F2] border border-[#2D4B3A]/20 hover:bg-[#E4EBE0] rounded-xl text-sm font-semibold text-[#2D4B3A] transition-colors cursor-pointer"
                    >
                        Back
                    </button>
                </div>
            </div>
        )
    }

    if (isFinished) {
        return (
            <div className="min-h-screen flex-1 flex flex-col items-center justify-center p-6 text-center">
                <ConfettiBurst trigger={showConfetti} />
                <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                    <div className="w-20 h-20 rounded-full bg-[#E4EBE0] border border-[#445642]/25 flex items-center justify-center mx-auto mb-6">
                        <Check className="w-10 h-10 text-[#445642]" />
                    </div>
                </motion.div>
                <h1 className="text-3xl font-black text-[#2D4B3A] mb-2">Routine Complete</h1>
                <p className="text-[#4A5D4D] mb-10 text-sm">You&apos;ve finished all scheduled steps for today.</p>
                <button
                    type="button"
                    onClick={() => router.push('/dashboard')}
                    className="w-full max-w-xs py-3.5 rounded-2xl bg-[#2D4B3A] hover:bg-[#20372A] font-semibold text-[#F6F1E5] transition-colors cursor-pointer"
                >
                    Back to Dashboard
                </button>
            </div>
        )
    }

    const currentDose = doses[currentIndex]
    const context = getTimeContext(currentDose.timeOfDay, currentDose.reminderTime)
    const timeFormatted = formatTimeSlot(currentDose.timeOfDay, currentDose.reminderTime)

    return (
        <div className="min-h-screen flex-1 flex flex-col">
            <div className="px-6 pt-8 pb-4 flex justify-between items-center">
                <button
                    type="button"
                    onClick={() => router.push('/dashboard')}
                    aria-label="Exit routine player"
                    className="text-[#4A5D4D] hover:text-[#2D4B3A] p-2 rounded-xl hover:bg-[#FCF9F2] transition-colors cursor-pointer"
                >
                    <X className="w-6 h-6" />
                </button>
                <span className="text-xs font-bold text-[#4A5D4D] tracking-wider uppercase">
                    Step {currentIndex + 1} of {doses.length}
                </span>
                <div className="w-10" />
            </div>

            <div className="flex-1 flex flex-col justify-center px-6 pb-10 gap-6">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={currentDose.key}
                        initial={{ opacity: 0, x: 40 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -40 }}
                        transition={{ duration: 0.2 }}
                        className="w-full"
                    >
                        <div className="text-center mb-6">
                            <div className="flex justify-center mb-3">{context.icon}</div>
                            <h2 className="text-xs font-bold text-[#4A5D4D] uppercase tracking-widest">{context.text}</h2>
                            <h1 className="text-4xl font-black text-[#2D4B3A] mt-2">{timeFormatted}</h1>
                        </div>

                        <GlassCard gradient="blue" className="mb-4">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-[#4A5D4D] mb-4">
                                Scheduled Supplements
                            </h3>
                            <div className="space-y-3">
                                {currentDose.items.map((item) => (
                                    <div
                                        key={item.scheduleId}
                                        className="flex items-center justify-between bg-[#F6F1E5] p-3.5 rounded-xl border border-[#2D4B3A]/14"
                                    >
                                        <div className="flex items-center space-x-3 min-w-0">
                                            <div className="bg-[#E4EBE0] border border-[#445642]/20 p-2 rounded-lg shrink-0">
                                                <Pill className="w-4 h-4 text-[#445642]" />
                                            </div>
                                            <div className="min-w-0">
                                                <span className="font-semibold text-[#2D4B3A] text-sm block truncate">
                                                    {item.name}
                                                </span>
                                                <span className="text-[11px] text-[#4A5D4D] block">{item.form}</span>
                                            </div>
                                        </div>
                                        <span className="text-sm font-bold text-[#445642] shrink-0 ml-2">
                                            {item.dosageAmount} {item.dosageUnit}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </GlassCard>
                    </motion.div>
                </AnimatePresence>

                <div className="grid grid-cols-2 gap-4 mt-auto pt-2">
                    <button
                        type="button"
                        onClick={() => logDose('missed')}
                        className="py-4 rounded-2xl bg-[#FCF9F2] border border-[#2D4B3A]/20 text-[#2D4B3A] font-semibold hover:bg-[#9A3422]/10 hover:text-[#7D2A1B] hover:border-[#9A3422]/35 transition-colors flex flex-col items-center cursor-pointer"
                    >
                        <X className="w-5 h-5 mb-1" />
                        Skip
                    </button>
                    <button
                        type="button"
                        onClick={() => logDose('taken')}
                        className="py-4 rounded-2xl bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] font-semibold transition-colors flex flex-col items-center cursor-pointer"
                    >
                        <Check className="w-5 h-5 mb-1" />
                        Take All
                    </button>
                </div>
            </div>
        </div>
    )
}
