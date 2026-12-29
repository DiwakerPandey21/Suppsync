'use client'

import { createClient } from '@/utils/supabase/client'
import { useCallback, useEffect, useState } from 'react'
import { Check, Dumbbell } from 'lucide-react'
import { getLocalDateString } from '@/lib/stats-helpers'
import { DEFAULT_SUPPLEMENT_COLOR } from '@/lib/library-helpers'
import { Window } from '@/components/haven/haven-controls'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { ErrorState, LoadingSkeleton } from '@/components/ui/haven-states'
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
    const { showToast } = useHavenShell()
    const [logs, setLogs] = useState<WatchLog[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    const todayStr = getLocalDateString()

    const fetchWatchData = useCallback(async () => {
        setIsLoading(true)
        setError(null)
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) {
                setError('Please sign in first.')
                return
            }

            const { data: schedules } = await supabase
                .from('schedules')
                .select('id, dosage_amount, dosage_unit, supplements(id, name, color_hex)')
                .eq('user_id', user.id)
                .eq('is_active', true)

            const { data: todayLogs } = await supabase
                .from('logs')
                .select('id, schedule_id, status')
                .eq('user_id', user.id)
                .eq('log_date', todayStr)

            if (schedules) {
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
                        color: supplement?.color_hex || DEFAULT_SUPPLEMENT_COLOR,
                        log_id: logForSchedule?.id
                    }
                })

                mappedLogs.sort((a, b) => (a.taken === b.taken) ? 0 : a.taken ? 1 : -1)
                setLogs(mappedLogs)
            }
        } catch (err) {
            console.error('Watch fetch error:', err)
            setError('Unable to load schedule.')
        } finally {
            setIsLoading(false)
        }
    }, [supabase, todayStr])

    useEffect(() => {
        void fetchWatchData()
    }, [fetchWatchData])

    const toggleLog = async (id: string, currentlyTaken: boolean, currentLogId?: string) => {
        const target = logs.find(l => l.id === id)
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

            if (target?.supplement_id && target.dosage_amount) {
                const { data: inv } = await supabase
                    .from('inventory')
                    .select('id, amount_remaining')
                    .eq('supplement_id', target.supplement_id)
                    .maybeSingle()
                if (inv) {
                    await supabase
                        .from('inventory')
                        .update({ amount_remaining: (inv.amount_remaining ?? 0) + target.dosage_amount })
                        .eq('id', inv.id)
                }
            }
            showToast(`${target?.name || 'Dose'} removed`)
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

                if (target?.supplement_id && target.dosage_amount) {
                    const { data: inv } = await supabase
                        .from('inventory')
                        .select('id, amount_remaining')
                        .eq('supplement_id', target.supplement_id)
                        .maybeSingle()
                    if (inv) {
                        await supabase
                            .from('inventory')
                            .update({ amount_remaining: Math.max(0, (inv.amount_remaining ?? 0) - target.dosage_amount) })
                            .eq('id', inv.id)
                    }
                }
                showToast(`${target?.name || 'Dose'} logged`)
            }
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('suppsync:logs-updated'))
        }

        if (typeof navigator !== 'undefined' && navigator.vibrate) {
            navigator.vibrate(50)
        }
    }

    if (isLoading) {
        return (
            <Window strong>
                <LoadingSkeleton rows={2} />
            </Window>
        )
    }

    if (error) {
        return (
            <Window strong>
                <ErrorState
                    title="Watch view unavailable"
                    message={error}
                    onRetry={() => void fetchWatchData()}
                />
            </Window>
        )
    }

    const completedCount = logs.filter(l => l.taken).length
    const isAllDone = logs.length > 0 && completedCount === logs.length

    return (
        <Window strong>
            <div className="flex flex-col w-full space-y-4">
                <div className="flex items-center justify-between px-1">
                    <div>
                        <h1 className="text-2xl font-semibold text-[var(--hv-text)] tracking-tight leading-none">Today</h1>
                        <p className="text-xs font-semibold text-[var(--hv-accent-ink)] mt-1 tabular-nums">
                            {completedCount} / {logs.length} Done
                        </p>
                    </div>
                    <span className="inline-flex size-9 items-center justify-center rounded-full bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] text-[var(--hv-accent-ink)]">
                        <Dumbbell className="w-4 h-4" />
                    </span>
                </div>

                <div className="space-y-2">
                    {logs.length === 0 ? (
                        <div className="bg-[var(--hv-card)] rounded-2xl p-4 text-center border border-[var(--hv-line)]">
                            <p className="text-sm text-[var(--hv-mute)]">No supplements scheduled today.</p>
                        </div>
                    ) : (
                        logs.map((log) => (
                            <button
                                type="button"
                                key={log.id}
                                onClick={() => void toggleLog(log.id, log.taken, log.log_id)}
                                className={cn(
                                    'flex items-center justify-between p-3.5 rounded-2xl transition-colors w-full cursor-pointer text-left border',
                                    log.taken
                                        ? 'bg-[var(--hv-badge-bg)] border-[var(--hv-badge-border)]'
                                        : 'bg-[var(--hv-card)] border-[var(--hv-line)] border-l-4 hover:bg-[var(--hv-card-hover)]'
                                )}
                                style={{
                                    borderLeftColor: !log.taken ? log.color : undefined,
                                }}
                            >
                                <div className="flex-1 pr-3 min-w-0">
                                    <h3 className={cn(
                                        'font-semibold text-base leading-tight w-full truncate',
                                        log.taken ? 'text-[var(--hv-mute)] line-through' : 'text-[var(--hv-text)]'
                                    )}>
                                        {log.name}
                                    </h3>
                                    <p className="text-xs font-medium mt-0.5 text-[var(--hv-mute)]">
                                        {log.dosage}
                                    </p>
                                </div>

                                <div className={cn(
                                    'flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-colors border',
                                    log.taken
                                        ? 'bg-[#3cc4b4] border-[#7ee8d0] text-[#1d3a35]'
                                        : 'bg-[var(--hv-pill-bg)] border-[var(--hv-pill-border)]'
                                )}>
                                    {log.taken && <Check className="w-4 h-4 stroke-[3px]" />}
                                </div>
                            </button>
                        ))
                    )}
                </div>

                {isAllDone && (
                    <div className="pt-2 text-center">
                        <div className="w-11 h-11 bg-[var(--hv-badge-bg)] border border-[var(--hv-badge-border)] rounded-full flex items-center justify-center mx-auto mb-2">
                            <Check className="w-5 h-5 text-[var(--hv-accent-ink)]" />
                        </div>
                        <p className="text-sm font-semibold text-[var(--hv-accent-ink)]">All Done</p>
                    </div>
                )}
            </div>
        </Window>
    )
}
