'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Trophy, Users, Clock, Plus, X, Loader2, Check, History } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState, LoadingSkeleton } from '@/components/ui/haven-states'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { cn } from '@/lib/utils'
import { getLocalDateString } from '@/lib/stats-helpers'

type ChallengeRow = {
    id: string
    title: string
    description: string | null
    goal_type: string
    goal_value: number
    start_date: string
    end_date: string
}

type Challenge = ChallengeRow & {
    participant_count: number
    joined: boolean
    my_progress: number
}

export function CommunityChallenges({
    onChallengeChange,
    onCountChange,
}: {
    onChallengeChange?: () => void
    onCountChange?: (count: number) => void
}) {
    const [supabase] = useState(() => createClient())
    const { showToast } = useHavenShell()
    const [nowMs] = useState(() => Date.now())
    const [challenges, setChallenges] = useState<Challenge[]>([])
    const [pastChallenges, setPastChallenges] = useState<Challenge[]>([])
    const [showPast, setShowPast] = useState(false)
    const [isLoading, setIsLoading] = useState(true)
    const [loadError, setLoadError] = useState<string | null>(null)
    const [showCreate, setShowCreate] = useState(false)
    const [newTitle, setNewTitle] = useState('')
    const [newDesc, setNewDesc] = useState('')
    const [newDays, setNewDays] = useState(7)
    const [creating, setCreating] = useState(false)
    const [errorMsg, setErrorMsg] = useState('')

    const load = useCallback(async () => {
        setLoadError(null)
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const todayStr = getLocalDateString()

            const [chalsRes, pastRes] = await Promise.all([
                supabase
                    .from('challenges')
                    .select('*')
                    .gte('end_date', todayStr)
                    .order('created_at', { ascending: false })
                    .limit(20),
                supabase
                    .from('challenge_participants')
                    .select('progress, challenges!inner(*)')
                    .eq('user_id', user.id)
                    .lt('challenges.end_date', todayStr)
                    .limit(10),
            ])

            if (chalsRes.error) {
                setLoadError('Unable to load community challenges.')
                setChallenges([])
                onCountChange?.(0)
            } else if (Array.isArray(chalsRes.data)) {
                const withParticipants = await Promise.all(
                    (chalsRes.data as ChallengeRow[]).map(async (c) => {
                        const [{ count }, { data: myPart }] = await Promise.all([
                            supabase
                                .from('challenge_participants')
                                .select('*', { count: 'exact', head: true })
                                .eq('challenge_id', c.id),
                            supabase
                                .from('challenge_participants')
                                .select('progress')
                                .eq('challenge_id', c.id)
                                .eq('user_id', user.id)
                                .maybeSingle(),
                        ])

                        return {
                            ...c,
                            participant_count: count || 0,
                            joined: !!myPart,
                            my_progress: myPart?.progress || 0,
                        }
                    })
                )
                setChallenges(withParticipants)
                onCountChange?.(withParticipants.length)
            } else {
                setChallenges([])
                onCountChange?.(0)
            }

            if (Array.isArray(pastRes.data)) {
                const pastList: Challenge[] = []
                for (const row of pastRes.data as Array<{
                    progress?: number | null
                    challenges: ChallengeRow | ChallengeRow[] | null
                }>) {
                    const ch = Array.isArray(row.challenges) ? row.challenges[0] : row.challenges
                    if (!ch) continue
                    pastList.push({
                        ...ch,
                        participant_count: 0,
                        joined: true,
                        my_progress: Number(row.progress) || 0,
                    })
                }
                setPastChallenges(pastList)
            } else {
                setPastChallenges([])
            }
        } catch (err) {
            console.error('Failed to load challenges:', err)
            setLoadError('Failed to load challenges.')
        } finally {
            setIsLoading(false)
        }
    }, [supabase, onCountChange])

    useEffect(() => {
        load()
    }, [load])

    const create = async () => {
        if (!newTitle.trim()) return
        setCreating(true)
        setErrorMsg('')
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const start = new Date()
            const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + newDays)

            const { error } = await supabase.from('challenges').insert({
                creator_id: user.id,
                title: newTitle.trim(),
                description: newDesc.trim(),
                goal_type: 'consistency',
                goal_value: newDays,
                start_date: getLocalDateString(start),
                end_date: getLocalDateString(end),
            })

            if (error) {
                setErrorMsg(error.message)
                return
            }

            setNewTitle('')
            setNewDesc('')
            setShowCreate(false)
            showToast('Challenge created')
            await load()
            onChallengeChange?.()
        } finally {
            setCreating(false)
        }
    }

    const join = async (chalId: string) => {
        const {
            data: { user },
        } = await supabase.auth.getUser()
        if (!user) return
        const { error } = await supabase
            .from('challenge_participants')
            .insert({ challenge_id: chalId, user_id: user.id })
        if (error) {
            setErrorMsg(error.message)
            return
        }
        setChallenges((prev) =>
            prev.map((c) =>
                c.id === chalId ? { ...c, joined: true, participant_count: c.participant_count + 1 } : c
            )
        )
        showToast('Joined challenge')
        onChallengeChange?.()
    }

    const daysLeft = (endDate: string) => {
        const parsed = new Date(endDate).getTime()
        if (!Number.isFinite(parsed)) return 0
        const diff = parsed - nowMs
        return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--hv-line)]">
                <div className="flex items-center space-x-2">
                    <Trophy className="w-4 h-4 text-[var(--hv-accent-warm)]" aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-[var(--hv-text)]">
                        Challenges ({challenges.length})
                    </h3>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        setShowCreate(!showCreate)
                        setErrorMsg('')
                    }}
                    className="inline-flex items-center space-x-1 text-xs font-semibold text-[var(--hv-accent-ink)] hover:text-[var(--hv-accent-warm)] cursor-pointer"
                >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Create</span>
                </button>
            </div>

            {showCreate && (
                <div className="bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-2xl p-4 space-y-3">
                    <div className="flex justify-between items-center">
                        <h4 className="text-xs font-semibold text-[var(--hv-text)]">New Challenge</h4>
                        <button
                            type="button"
                            onClick={() => setShowCreate(false)}
                            className="text-[var(--hv-mute)] hover:text-[var(--hv-text)] cursor-pointer"
                            aria-label="Close"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    <Input
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        placeholder="Challenge name..."
                        className="h-9 text-xs"
                    />
                    <Input
                        value={newDesc}
                        onChange={(e) => setNewDesc(e.target.value)}
                        placeholder="Description (optional)"
                        className="h-9 text-xs"
                    />
                    <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--hv-mute)] font-medium">Duration</span>
                        <select
                            value={newDays}
                            onChange={(e) => setNewDays(parseInt(e.target.value, 10))}
                            className="bg-[var(--hv-input-bg)] border border-[var(--hv-input-border)] rounded-full px-3 py-1.5 text-xs text-[var(--hv-text)] focus:outline-none focus:border-[var(--hv-ring)]"
                        >
                            <option value={3} className="bg-[var(--popover)] text-[var(--popover-foreground)]">3 days</option>
                            <option value={7} className="bg-[var(--popover)] text-[var(--popover-foreground)]">7 days</option>
                            <option value={14} className="bg-[var(--popover)] text-[var(--popover-foreground)]">14 days</option>
                            <option value={30} className="bg-[var(--popover)] text-[var(--popover-foreground)]">30 days</option>
                        </select>
                    </div>
                    {errorMsg && (
                        <p
                            role="alert"
                            className="text-xs text-[var(--hv-destructive-text)] text-center bg-[var(--hv-destructive-bg)] border border-[var(--hv-destructive-border)] p-2 rounded-xl font-medium"
                        >
                            {errorMsg}
                        </p>
                    )}
                    <Button
                        type="button"
                        onClick={create}
                        disabled={creating || !newTitle.trim()}
                        className="w-full text-xs h-9"
                    >
                        {creating ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Create challenge'}
                    </Button>
                </div>
            )}

            {isLoading ? (
                <LoadingSkeleton rows={2} />
            ) : loadError ? (
                <ErrorState message={loadError} onRetry={load} />
            ) : challenges.length === 0 ? (
                <EmptyState
                    icon={<Trophy className="w-5 h-5" />}
                    title="No active challenges"
                    description="Start a consistency challenge to stay accountable with friends and squads."
                    className="px-4 py-6"
                    action={
                        <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                                setShowCreate(true)
                                setErrorMsg('')
                            }}
                            className="text-xs"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Create challenge</span>
                        </Button>
                    }
                />
            ) : (
                <div className="grid grid-cols-1 gap-3">
                    {challenges.map((c) => {
                        const days = daysLeft(c.end_date)
                        return (
                            <div
                                key={c.id}
                                className={cn(
                                    'p-4 rounded-2xl border transition-colors relative overflow-hidden',
                                    c.joined
                                        ? 'bg-[var(--hv-badge-bg)] border-[var(--hv-badge-border)]'
                                        : 'bg-[var(--hv-card)] border-[var(--hv-line)] hover:border-[var(--hv-border-strong)]'
                                )}
                            >
                                <div className="flex justify-between items-start mb-3 gap-2">
                                    <div className="min-w-0">
                                        <h4 className="text-sm font-semibold text-[var(--hv-text)] leading-tight">
                                            {c.title || 'Challenge'}
                                        </h4>
                                        {c.description && (
                                            <p className="text-xs text-[var(--hv-mute)] mt-1 line-clamp-2">
                                                {c.description}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex items-center space-x-1 bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] px-2.5 py-0.5 rounded-full shrink-0">
                                        <Clock className="w-3 h-3 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                                        <span className="text-[11px] text-[var(--hv-text)] font-medium tabular-nums">
                                            {days}d left
                                        </span>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between">
                                    <div className="flex items-center space-x-1.5">
                                        <Users className="w-3.5 h-3.5 text-[var(--hv-mute)]" aria-hidden="true" />
                                        <span className="text-xs text-[var(--hv-mute)] tabular-nums">
                                            {c.participant_count} joined
                                        </span>
                                    </div>

                                    {c.joined ? (
                                        <div className="flex items-center space-x-1 bg-[var(--hv-badge-bg)] border border-[var(--hv-badge-border)] px-2.5 py-1 rounded-full">
                                            <Check className="w-3 h-3 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                                            <span className="text-[11px] font-semibold text-[var(--hv-accent-ink)]">
                                                Joined
                                            </span>
                                        </div>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => join(c.id)}
                                            className="bg-[var(--hv-btn-bg)] hover:opacity-90 text-[var(--hv-btn-ink)] text-xs font-semibold px-3.5 py-1.5 rounded-full cursor-pointer transition-opacity"
                                        >
                                            Join
                                        </button>
                                    )}
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}

            {!isLoading && pastChallenges.length > 0 && (
                <div className="pt-3 border-t border-[var(--hv-line)] space-y-2.5">
                    <button
                        type="button"
                        onClick={() => setShowPast((prev) => !prev)}
                        className="flex items-center justify-between w-full text-xs font-semibold text-[var(--hv-mute)] hover:text-[var(--hv-text)] cursor-pointer"
                    >
                        <span className="flex items-center gap-1.5">
                            <History className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Past joined challenges ({pastChallenges.length})</span>
                        </span>
                        <span>{showPast ? 'Hide' : 'Show'}</span>
                    </button>

                    {showPast && (
                        <div className="space-y-2">
                            {pastChallenges.map((c) => (
                                <div
                                    key={c.id}
                                    className="p-3 rounded-2xl border border-[var(--hv-line)] bg-[var(--hv-card)] flex items-center justify-between gap-2"
                                >
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold text-[var(--hv-text)] truncate">
                                            {c.title || 'Challenge'}
                                        </p>
                                        <p className="text-[11px] text-[var(--hv-mute)]">
                                            Ended {c.end_date}
                                        </p>
                                    </div>
                                    <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] text-[var(--hv-mute)] shrink-0">
                                        Ended
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
