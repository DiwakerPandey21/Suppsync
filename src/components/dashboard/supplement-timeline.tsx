'use client'

import { useState, useEffect, useRef } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Clock } from 'lucide-react'

type TimelineEntry = {
    time: string
    name: string
    color: string
    hour: number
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

function normalizeHexColor(hex: string | null | undefined): string {
    if (!hex || typeof hex !== 'string') return '#7B1928'
    const trimmed = hex.trim()
    return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed) ? trimmed : '#7B1928'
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
    // Exact WCAG contrast comparison against DarkWine (#3D0B13, L=0.0128) vs White (#FFFFFF, L=1.0)
    const contrastDark = (lum + 0.05) / (0.0128 + 0.05)
    const contrastLight = (1.0 + 0.05) / (lum + 0.05)
    return contrastDark >= contrastLight ? '#3D0B13' : '#FFFFFF'
}

export function SupplementTimeline() {
    const [entries, setEntries] = useState<TimelineEntry[]>([])
    const scrollRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        const supabase = createClient()
        let active = true

        async function load() {
            try {
                const { data: { user } } = await supabase.auth.getUser()
                if (!user || !active) return

                const todayStr = new Date().toLocaleDateString('en-CA')

                const { data: logs } = await supabase
                    .from('logs')
                    .select('created_at, schedules(time_of_day, supplements(name, color_hex))')
                    .eq('user_id', user.id)
                    .eq('log_date', todayStr)
                    .eq('status', 'taken')

                if (!logs || !active) return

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
                        }
                    })
                    .sort((a, b) => a.hour - b.hour)

                setEntries(mapped)

                setTimeout(() => {
                    if (scrollRef.current) {
                        const currentHour = new Date().getHours()
                        const position = Math.max(0, (currentHour - 6) * 80)
                        scrollRef.current.scrollLeft = position
                    }
                }, 300)
            } catch (err) {
                console.error('Failed to load supplement timeline:', err)
            }
        }

        load()
        return () => { active = false }
    }, [])

    if (entries.length === 0) return null

    const hours = Array.from({ length: 18 }, (_, i) => i + 6)
    const currentHour = new Date().getHours()

    return (
        <div className="w-full bg-[#FBF5EE] border border-[#7B1928]/14 shadow-[0_6px_24px_rgba(123,25,40,0.06)] rounded-2xl p-4">
            <div className="flex items-center space-x-1.5 mb-2">
                <Clock className="w-3.5 h-3.5 text-[#1B6B78]" />
                <p className="text-[11px] text-[#8B313C] font-semibold uppercase tracking-wider">Today&apos;s Log Timeline</p>
            </div>

            <div
                ref={scrollRef}
                className="overflow-x-auto scrollbar-hide"
                style={{ scrollbarWidth: 'none' }}
            >
                <div className="flex items-end space-x-0 min-w-max py-2 relative">
                    <div className="absolute bottom-8 left-0 right-0 h-px bg-[#7B1928]/15" />

                    {hours.map(hour => {
                        const entriesAtHour = entries.filter(e => e.hour === hour)
                        const isPast = hour < currentHour
                        const isCurrent = hour === currentHour
                        const label = hour === 0 ? '12a' : hour < 12 ? `${hour}a` : hour === 12 ? '12p' : `${hour - 12}p`

                        return (
                            <div key={hour} className="flex flex-col items-center w-[52px] flex-shrink-0">
                                <div className="flex flex-col items-center space-y-1 mb-2 min-h-[20px]">
                                    {entriesAtHour.map((entry, i) => (
                                        <div
                                            key={i}
                                            className="rounded-full px-1.5 py-0.5 text-[9px] font-bold whitespace-nowrap max-w-[50px] truncate"
                                            style={{
                                                backgroundColor: entry.color,
                                                color: getContrastTextColor(entry.color)
                                            }}
                                            title={`${entry.name} at ${entry.time}`}
                                        >
                                            {entry.name.slice(0, 5)}
                                        </div>
                                    ))}
                                </div>

                                <div className={`w-2 h-2 rounded-full mb-1.5 ${
                                    isCurrent ? 'bg-[#CF2D20]' :
                                    entriesAtHour.length > 0 ? 'bg-[#7B1928]' :
                                    isPast ? 'bg-[#9E5847]/65' : 'bg-[#E7BCAD]'
                                }`} />

                                <span className={`text-[10px] ${
                                    isCurrent ? 'text-[#A82117] font-bold' : 'text-[#8B313C]'
                                }`}>{label}</span>
                            </div>
                        )
                    })}
                </div>
            </div>
        </div>
    )
}
