'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import { getLocalDateString } from '@/lib/stats-helpers'
import { Clock } from 'lucide-react'

type TimelineEntry = {
    time: string
    name: string
    color: string
    hour: number
    timestamp: number
}

interface TimelineLogRow {
    created_at: string
    schedules: {
        time_of_day: string | null
        supplements: { name: string; color_hex: string | null } | { name: string; color_hex: string | null }[] | null
    } | {
        time_of_day: string | null
        supplements: { name: string; color_hex: string | null } | { name: string; color_hex: string | null }[] | null
    }[] | null
}

const TIMELINE_PERIODS = [
    {
        id: 'morning',
        label: 'Morning',
        range: '6a–12p',
        hours: [6, 7, 8, 9, 10, 11],
    },
    {
        id: 'afternoon',
        label: 'Afternoon',
        range: '12p–5p',
        hours: [12, 13, 14, 15, 16],
    },
    {
        id: 'evening',
        label: 'Evening',
        range: '5p–9p',
        hours: [17, 18, 19, 20],
    },
    {
        id: 'night',
        label: 'Night',
        range: '9p–6a',
        hours: [21, 22, 23, 0, 1, 2, 3, 4, 5],
    },
] as const

function formatHourLabel(hour: number): string {
    if (hour === 0) return '12a'
    if (hour < 12) return `${hour}a`
    if (hour === 12) return '12p'
    return `${hour - 12}p`
}

function normalizeHexColor(hex: string | null | undefined): string {
    if (!hex || typeof hex !== 'string') return '#2D4B3A'
    const trimmed = hex.trim()
    return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed) ? trimmed : '#2D4B3A'
}

function getContrastTextColor(hex: string): string {
    const validHex = normalizeHexColor(hex)
    const clean = validHex.slice(1)
    const full = clean.length === 3
        ? clean.split('').map(c => c + c).join('')
        : clean
    const r = parseInt(full.slice(0, 2), 16) / 255
    const g = parseInt(full.slice(2, 4), 16) / 255
    const b = parseInt(full.slice(4, 6), 16) / 255
    const toLin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))
    const lum = 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b)
    // Exact WCAG contrast comparison against DarkWine (#1A2E23, L=0.0128) vs White (#FFFFFF, L=1.0)
    const contrastDark = (lum + 0.05) / (0.0128 + 0.05)
    const contrastLight = (1.0 + 0.05) / (lum + 0.05)
    return contrastDark >= contrastLight ? '#1A2E23' : '#FFFFFF'
}

export function SupplementTimeline() {
    const [entries, setEntries] = useState<TimelineEntry[]>([])

    const loadTimeline = useCallback(async () => {
        const supabase = createClient()
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            const todayStr = getLocalDateString()

            const { data: logs } = await supabase
                .from('logs')
                .select('created_at, schedules(time_of_day, supplements(name, color_hex))')
                .eq('user_id', user.id)
                .eq('log_date', todayStr)
                .eq('status', 'taken')

            if (!Array.isArray(logs)) return

            const mapped: TimelineEntry[] = (logs as TimelineLogRow[])
                .map((log) => {
                    const sched = Array.isArray(log.schedules) ? log.schedules[0] : log.schedules
                    const supp = sched ? (Array.isArray(sched.supplements) ? sched.supplements[0] : sched.supplements) : null

                    const logTime = new Date(log.created_at)
                    const validTime = !Number.isNaN(logTime.getTime())
                    const hour = validTime ? logTime.getHours() : 8
                    const timeStr = validTime
                        ? logTime.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
                        : '8:00 AM'

                    return {
                        time: timeStr,
                        name: supp?.name || 'Supplement',
                        color: normalizeHexColor(supp?.color_hex),
                        hour,
                        timestamp: validTime ? logTime.getTime() : 0,
                    }
                })
                .sort((a, b) => a.timestamp - b.timestamp)

            setEntries(mapped)
        } catch (err) {
            console.error('Failed to load supplement timeline:', err)
        }
    }, [])

    useEffect(() => {
        let active = true

        const runLoad = () => {
            if (!active) return
            void loadTimeline()
        }

        runLoad()
        window.addEventListener('suppsync:logs-updated', runLoad)
        return () => {
            active = false
            window.removeEventListener('suppsync:logs-updated', runLoad)
        }
    }, [loadTimeline])

    if (entries.length === 0) return null

    const currentHour = new Date().getHours()

    return (
        <div className="w-full bg-[#FCF9F2] border border-[#2D4B3A]/14 shadow-[0_6px_24px_rgba(45, 75, 58,0.06)] rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center space-x-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#445642]" />
                    <p className="text-[11px] text-[#4A5D4D] font-semibold uppercase tracking-wider">Today&apos;s Log Timeline</p>
                </div>
                <span className="text-[11px] font-semibold text-[#2D4B3A] bg-[#EFE2D6] border border-[#2D4B3A]/15 px-2 py-0.5 rounded-full">
                    {entries.length} logged (24h)
                </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {TIMELINE_PERIODS.map((period) => {
                    const periodHourSet = new Set<number>(period.hours)
                    const periodEntries = entries.filter((e) => periodHourSet.has(e.hour))
                    const hasCurrentHour = periodHourSet.has(currentHour)

                    return (
                        <div
                            key={period.id}
                            className={`rounded-xl border p-3 transition-colors ${
                                hasCurrentHour
                                    ? 'bg-[#F6F1E5] border-[#2D4B3A]/25'
                                    : 'bg-[#F6F1E5]/70 border-[#2D4B3A]/12'
                            }`}
                        >
                            <div className="flex items-center justify-between gap-2 mb-2">
                                <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-bold text-[#2D4B3A]">{period.label}</span>
                                    <span className="text-[10px] font-medium text-[#4A5D4D]">{period.range}</span>
                                </div>
                                {periodEntries.length > 0 && (
                                    <span className="text-[10px] font-bold text-[#445642] bg-[#E4EBE0] border border-[#445642]/25 px-1.5 py-0.5 rounded-full">
                                        {periodEntries.length}
                                    </span>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 mb-2">
                                {period.hours.map((hour) => {
                                    const countAtHour = periodEntries.filter((e) => e.hour === hour).length
                                    const isCurrent = hour === currentHour
                                    return (
                                        <div
                                            key={hour}
                                            className="flex flex-col items-center min-w-[24px]"
                                            title={`${formatHourLabel(hour)}: ${countAtHour} logged`}
                                        >
                                            <div
                                                className={`w-2 h-2 rounded-full mb-1 ${
                                                    isCurrent
                                                        ? 'bg-[#9A3422] ring-2 ring-[#9A3422]/25'
                                                        : countAtHour > 0
                                                            ? 'bg-[#2D4B3A]'
                                                            : 'bg-[#D5DFCE]'
                                                }`}
                                            />
                                            <span
                                                className={`text-[10px] leading-none ${
                                                    isCurrent
                                                        ? 'text-[#7D2A1B] font-bold'
                                                        : countAtHour > 0
                                                            ? 'text-[#2D4B3A] font-semibold'
                                                            : 'text-[#4A5D4D]'
                                                }`}
                                            >
                                                {formatHourLabel(hour)}
                                            </span>
                                        </div>
                                    )
                                })}
                            </div>

                            {periodEntries.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#2D4B3A]/10">
                                    {periodEntries.map((entry, idx) => (
                                        <span
                                            key={`${entry.name}-${entry.timestamp}-${idx}`}
                                            className="rounded-full px-2 py-0.5 text-[10px] font-bold max-w-full truncate"
                                            style={{
                                                backgroundColor: entry.color,
                                                color: getContrastTextColor(entry.color),
                                            }}
                                            title={`${entry.name} at ${entry.time}`}
                                        >
                                            {entry.name} · {entry.time}
                                        </span>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-[10px] text-[#4A5D4D] pt-1 border-t border-[#2D4B3A]/10">
                                    No doses logged
                                </p>
                            )}
                        </div>
                    )
                })}
            </div>
        </div>
    )
}
