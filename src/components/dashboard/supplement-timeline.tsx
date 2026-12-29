'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import { getLocalDateString } from '@/lib/stats-helpers'
import { DEFAULT_SUPPLEMENT_COLOR } from '@/lib/library-helpers'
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
    if (!hex || typeof hex !== 'string') return DEFAULT_SUPPLEMENT_COLOR
    const trimmed = hex.trim()
    return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed) ? trimmed : DEFAULT_SUPPLEMENT_COLOR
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
    // Exact WCAG contrast comparison against Haven ink (#1b1d19, L=0.012) vs White (#FFFFFF, L=1.0)
    const contrastDark = (lum + 0.05) / (0.012 + 0.05)
    const contrastLight = (1.0 + 0.05) / (lum + 0.05)
    return contrastDark >= contrastLight ? '#1b1d19' : '#FFFFFF'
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
        <div className="w-full bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-[28px] p-5 text-[var(--hv-text)]">
            <div className="flex items-center justify-between gap-2 mb-3.5">
                <div className="flex items-center space-x-2">
                    <Clock className="w-4 h-4 text-[var(--hv-accent-ink)]" />
                    <p className="text-[12.5px] text-[var(--hv-mute)] font-semibold">Today&apos;s Log Timeline</p>
                </div>
                <span className="text-[11px] font-semibold text-[var(--hv-text)] bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] px-2.5 py-0.5 rounded-full tabular-nums">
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
                            className={`rounded-2xl border p-3 transition-colors ${
                                hasCurrentHour
                                    ? 'bg-[var(--hv-card-hover)] border-[var(--hv-badge-border)]'
                                    : 'bg-[var(--hv-pill-bg)] border-[var(--hv-line)]'
                            }`}
                        >
                            <div className="flex items-center justify-between gap-2 mb-2">
                                <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-semibold text-[var(--hv-text)]">{period.label}</span>
                                    <span className="text-[11px] font-medium text-[var(--hv-mute)]">{period.range}</span>
                                </div>
                                {periodEntries.length > 0 && (
                                    <span className="text-[10px] font-bold text-[#1d3a35] bg-[#8ef0d6] px-1.5 py-0.5 rounded-full tabular-nums">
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
                                                        ? 'bg-[var(--hv-accent-warm)] ring-2 ring-[var(--hv-ring)]/40'
                                                        : countAtHour > 0
                                                            ? 'bg-[var(--hv-accent-ink)]'
                                                            : 'bg-[var(--hv-track)]'
                                                }`}
                                            />
                                            <span
                                                className={`text-[10px] leading-none tabular-nums ${
                                                    isCurrent
                                                        ? 'text-[var(--hv-accent-warm)] font-bold'
                                                        : countAtHour > 0
                                                            ? 'text-[var(--hv-text)] font-semibold'
                                                            : 'text-[var(--hv-mute)]'
                                                }`}
                                            >
                                                {formatHourLabel(hour)}
                                            </span>
                                        </div>
                                    )
                                })}
                            </div>

                            {periodEntries.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-[var(--hv-line)]">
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
                                <p className="text-[10px] text-[var(--hv-mute)] pt-1.5 border-t border-[var(--hv-line)]">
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
