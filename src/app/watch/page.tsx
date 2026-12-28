'use client'

import { createClient } from '@/utils/supabase/client'
import { useEffect, useState } from 'react'
import { Check, Loader2, Dumbbell } from 'lucide-react'
import { cn } from '@/lib/utils'

type WatchLog = {
    id: string
    name: string
    dosage: string
    taken: boolean
    color: string
    log_id?: string
    supplement_id?: string
    dosage_amount?: number
}

interface WatchScheduleRow {
    id: string
    dosage_amount: number | null
    dosage_unit: string | null
    supplements:
        | { id: string; name: string | null; color_hex: string | null }
        | { id: string; name: string | null; color_hex: string | null }[]
        | null
}

export default function WatchDashboard() {
    const [supabase] = useState(() => createClient())
    const [logs, setLogs] = useState<WatchLog[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    const todayStr = new Date().toLocaleDateString('en-CA')

    useEffect(() => {
        const client = createClient()
        let active = true

        async function fetchWatchData() {
            try {
                const { data: { user } } = await client.auth.getUser()
                if (!user) {
                    if (active) setError('Please log in on your phone first.')
                    return
                }

                const { data: schedules } = await client
                    .from('schedules')
                    .select('id, dosage_amount, dosage_unit, supplements(id, name, color_hex)')
                    .eq('user_id', user.id)
                    .eq('is_active', true)

                const { data: todayLogs } = await client
                    .from('logs')
                    .select('id, schedule_id, status')
                    .eq('user_id', user.id)
                    .eq('log_date', todayStr)

                if (schedules && active) {
                    const mappedLogs: WatchLog[] = (schedules as WatchScheduleRow[]).map(sched => {
                        const supplement = Array.isArray(sched.supplements) ? sched.supplements[0] : sched.supplements
                        const logForSchedule = todayLogs?.find(l => l.schedule_id === sched.id)
                        const rawAmount = Number(sched.dosage_amount ?? 0)
                        const safeAmount = Number.isFinite(rawAmount) ? rawAmount : 0
                        const unit = sched.dosage_unit || ''
                        const dosageLabel = safeAmount > 0 ? `${safeAmount}${unit ? ` ${unit}` : ''}` : (unit || '1 serving')

                        return {
                            id: sched.id,
                            supplement_id: supplement?.id,
                            dosage_amount: safeAmount,
                            name: supplement?.name || 'Supplement',
                            dosage: dosageLabel,
                            taken: logForSchedule?.status === 'taken',
                            color: supplement?.color_hex || '#7B1928',
                            log_id: logForSchedule?.id
                        }
                    })

                    mappedLogs.sort((a, b) => (a.taken === b.taken) ? 0 : a.taken ? 1 : -1)
                    setLogs(mappedLogs)
                }
            } catch (err) {
                console.error('Watch fetch error:', err)
                if (active) setError('Unable to load schedule.')
            } finally {
                if (active) setIsLoading(false)
            }
        }

        fetchWatchData()
        return () => { active = false }
    }, [todayStr])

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
            setLogs(currentLogs => currentLogs.map(log => log.id === id ? { ...log, log_id: undefined } : log))

            const item = logs.find(l => l.id === id)
            if (item?.supplement_id && item.dosage_amount) {
                const { data: inv } = await supabase
                    .from('inventory')
                    .select('id, amount_remaining')
                    .eq('supplement_id', item.supplement_id)
                    .maybeSingle()
                if (inv) {
                    await supabase
                        .from('inventory')
                        .update({ amount_remaining: (inv.amount_remaining ?? 0) + item.dosage_amount })
                        .eq('id', inv.id)
                }
            }
        } else if (!currentlyTaken) {
            const { data } = await supabase
                .from('logs')
                .insert([{
                    schedule_id: id,
                    user_id: user.id,
                    log_date: todayStr,
                    status: 'taken'
                }])
                .select('id')
                .maybeSingle()

            if (data?.id) {
                setLogs(currentLogs => currentLogs.map(log => log.id === id ? { ...log, log_id: data.id } : log))

                const item = logs.find(l => l.id === id)
                if (item?.supplement_id && item.dosage_amount) {
                    const { data: inv } = await supabase
                        .from('inventory')
                        .select('id, amount_remaining')
                        .eq('supplement_id', item.supplement_id)
                        .maybeSingle()
                    if (inv) {
                        await supabase
                            .from('inventory')
                            .update({ amount_remaining: Math.max(0, (inv.amount_remaining ?? 0) - item.dosage_amount) })
                            .eq('id', inv.id)
                    }
                }
            }
        }

        if (typeof navigator !== 'undefined' && navigator.vibrate) {
            navigator.vibrate(50)
        }
    }

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center flex-1 min-h-[260px]">
                <Loader2 className="w-8 h-8 text-[#7B1928] animate-spin" />
            </div>
        )
    }

    if (error) {
        return (
            <div className="flex flex-col items-center justify-center flex-1 min-h-[260px] text-center p-4">
                <Dumbbell className="w-8 h-8 text-[#8B313C] mb-2" />
                <p className="text-sm font-medium text-[#7B1928]">{error}</p>
            </div>
        )
    }

    const completedCount = logs.filter(l => l.taken).length
    const isAllDone = logs.length > 0 && completedCount === logs.length

    return (
        <div className="flex flex-col w-full pb-8">
            <div className="mb-4 mt-2 px-1">
                <h1 className="text-2xl font-black text-[#7B1928] tracking-tight leading-none">Today</h1>
                <p className="text-xs font-bold text-[#1B6B78] mt-1 uppercase tracking-wider">
                    {completedCount} / {logs.length} Done
                </p>
            </div>

            <div className="space-y-2">
                {logs.length === 0 ? (
                    <div className="bg-[#F8ECE1] rounded-xl p-4 text-center border border-[#7B1928]/16">
                        <p className="text-sm text-[#8B313C]">No supplements scheduled today.</p>
                    </div>
                ) : (
                    logs.map((log) => (
                        <button
                            type="button"
                            key={log.id}
                            onClick={() => toggleLog(log.id, log.taken, log.log_id)}
                            className={cn(
                                'flex items-center justify-between p-3.5 rounded-2xl transition-colors w-full cursor-pointer text-left border',
                                log.taken
                                    ? 'bg-[#F3DDD4]/75 border-[#7B1928]/15'
                                    : 'bg-[#F8ECE1] border-[#7B1928]/18 border-l-4 hover:bg-[#E5F9FC]/60'
                            )}
                            style={{
                                borderLeftColor: !log.taken ? log.color : undefined,
                            }}
                        >
                            <div className="flex-1 pr-3 min-w-0">
                                <h3 className={cn(
                                    'font-bold text-base leading-tight w-full truncate',
                                    log.taken ? 'text-[#8B313C] line-through' : 'text-[#7B1928]'
                                )}>
                                    {log.name}
                                </h3>
                                <p className="text-xs font-medium mt-0.5 text-[#8B313C]">
                                    {log.dosage}
                                </p>
                            </div>

                            <div className={cn(
                                'flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-colors border',
                                log.taken
                                    ? 'bg-[#1B6B78] border-[#1B6B78] text-[#FFFFFF]'
                                    : 'bg-[#FBF5EE] border-[#7B1928]/25'
                            )}>
                                {log.taken && <Check className="w-5 h-5 text-[#FFFFFF]" />}
                            </div>
                        </button>
                    ))
                )}
            </div>

            {isAllDone && (
                <div className="mt-6 text-center">
                    <div className="w-12 h-12 bg-[#E5F9FC] border border-[#1B6B78]/25 rounded-full flex items-center justify-center mx-auto mb-2">
                        <Check className="w-6 h-6 text-[#1B6B78]" />
                    </div>
                    <p className="text-sm font-bold text-[#1B6B78]">All Done</p>
                </div>
            )}
        </div>
    )
}
