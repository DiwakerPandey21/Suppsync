'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Trophy, Users, Clock, Plus, X, Loader2, Check, History } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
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

export function CommunityChallenges({ onChallengeChange }: { onChallengeChange?: () => void }) {
    const [supabase] = useState(() => createClient())
    const [nowMs] = useState(() => Date.now())
    const [challenges, setChallenges] = useState<Challenge[]>([])
    const [pastChallenges, setPastChallenges] = useState<Challenge[]>([])
    const [showPast, setShowPast] = useState(false)
    const [isLoading, setIsLoading] = useState(true)
    const [showCreate, setShowCreate] = useState(false)
    const [newTitle, setNewTitle] = useState('')
    const [newDesc, setNewDesc] = useState('')
    const [newDays, setNewDays] = useState(7)
    const [creating, setCreating] = useState(false)
    const [errorMsg, setErrorMsg] = useState('')

    const load = useCallback(async () => {
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const todayStr = getLocalDateString()

            const [{ data: chals }, { data: pastRows }] = await Promise.all([
                supabase
                    .from('challenges')
                    .select('*')
                    .gte('end_date', todayStr)
                    .order('created_at', { ascending: false })
                    .limit(10),
                supabase
                    .from('challenge_participants')
                    .select('progress, challenges!inner(*)')
                    .eq('user_id', user.id)
                    .lt('challenges.end_date', todayStr)
                    .limit(10),
            ])

            if (Array.isArray(chals)) {
                const withParticipants = await Promise.all(
                    (chals as ChallengeRow[]).map(async (c) => {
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
            } else {
                setChallenges([])
            }

            if (Array.isArray(pastRows)) {
                const pastList: Challenge[] = []
                for (const row of pastRows as Array<{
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
        } finally {
            setIsLoading(false)
        }
    }, [supabase])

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
            <div className="flex items-center justify-between pb-2 border-b border-[#2D4B3A]/12">
                <div className="flex items-center space-x-2">
                    <Trophy className="w-4 h-4 text-[#7D2A1B]" />
                    <h3 className="text-sm font-semibold text-[#2D4B3A]">Challenges</h3>
                </div>
                <button
                    onClick={() => {
                        setShowCreate(!showCreate)
                        setErrorMsg('')
                    }}
                    className="flex items-center space-x-1 text-xs font-semibold text-[#7D2A1B] hover:text-[#2D4B3A] cursor-pointer"
                >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create</span>
                </button>
            </div>

            {showCreate && (
                <div className="bg-[#F6F1E5] border border-[#2D4B3A]/15 rounded-2xl p-4 space-y-3 mb-4">
                    <div className="flex justify-between items-center">
                        <h4 className="text-xs font-semibold text-[#2D4B3A]">New Challenge</h4>
                        <button
                            onClick={() => setShowCreate(false)}
                            className="text-[#4A5D4D] hover:text-[#2D4B3A] cursor-pointer"
                            aria-label="Close"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    <input
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        placeholder="Challenge name..."
                        className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl px-3.5 py-2 text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/40"
                    />
                    <input
                        value={newDesc}
                        onChange={(e) => setNewDesc(e.target.value)}
                        placeholder="Description (optional)"
                        className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl px-3.5 py-2 text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/40"
                    />
                    <div className="flex items-center justify-between text-xs">
                        <span className="text-[#4A5D4D] font-medium">Duration</span>
                        <select
                            value={newDays}
                            onChange={(e) => setNewDays(parseInt(e.target.value, 10))}
                            className="bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl px-3 py-1.5 text-xs text-[#2D4B3A] [color-scheme:light] focus:outline-none"
                        >
                            <option value={3}>3 days</option>
                            <option value={7}>7 days</option>
                            <option value={14}>14 days</option>
                            <option value={30}>30 days</option>
                        </select>
                    </div>
                    {errorMsg && (
                        <p className="text-xs text-[#7D2A1B] text-center bg-[#9A3422]/10 border border-[#9A3422]/30 p-2 rounded-xl font-medium">
                            {errorMsg}
                        </p>
                    )}
                    <Button
                        onClick={create}
                        disabled={creating || !newTitle.trim()}
                        className="w-full bg-[#9A3422] hover:bg-[#7D2A1B] text-white font-semibold text-xs h-9 rounded-xl cursor-pointer"
                    >
                        {creating ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Create Challenge'}
                    </Button>
                </div>
            )}

            {isLoading ? (
                <div className="flex justify-center py-10">
                    <Loader2 className="w-6 h-6 animate-spin text-[#2D4B3A]" />
                </div>
            ) : challenges.length === 0 ? (
                <EmptyState
                    icon={<Trophy className="w-5 h-5" />}
                    title="No active challenges"
                    description="Start a consistency challenge to stay accountable with friends and squads."
                    className="px-4 py-6 shadow-none bg-[#F6F1E5]/70"
                    action={
                        <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                                setShowCreate(true)
                                setErrorMsg('')
                            }}
                            className="bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] text-xs"
                        >
                            <Plus className="w-3.5 h-3.5 mr-1" />
                            Create Challenge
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
                                        ? 'bg-[#D5DFCE]/40 border-[#2D4B3A]/25'
                                        : 'bg-[#F6F1E5] border-[#2D4B3A]/15 hover:border-[#2D4B3A]/30'
                                )}
                            >
                                <div className="flex justify-between items-start mb-3 gap-2">
                                    <div className="min-w-0">
                                        <h4 className="text-sm font-semibold text-[#2D4B3A] leading-tight">
                                            {c.title || 'Challenge'}
                                        </h4>
                                        {c.description && (
                                            <p className="text-xs text-[#4A5D4D] mt-1 line-clamp-2">{c.description}</p>
                                        )}
                                    </div>
                                    <div className="flex items-center space-x-1 bg-[#FCF9F2] border border-[#2D4B3A]/15 px-2 py-0.5 rounded-full shrink-0">
                                        <Clock className="w-3 h-3 text-[#4A5D4D]" />
                                        <span className="text-[11px] text-[#2D4B3A] font-medium">{days}d left</span>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between">
                                    <div className="flex items-center space-x-1.5">
                                        <Users className="w-3.5 h-3.5 text-[#4A5D4D]" />
                                        <span className="text-xs text-[#4A5D4D]">{c.participant_count} joined</span>
                                    </div>

                                    {c.joined ? (
                                        <div className="flex items-center space-x-1 bg-[#E4EBE0] border border-[#445642]/25 px-2.5 py-1 rounded-xl">
                                            <Check className="w-3 h-3 text-[#445642]" />
                                            <span className="text-[11px] font-semibold text-[#445642]">Joined</span>
                                        </div>
                                    ) : (
                                        <button
                                            onClick={() => join(c.id)}
                                            className="bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] text-xs font-semibold px-3 py-1.5 rounded-xl cursor-pointer"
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
                <div className="pt-2 border-t border-[#2D4B3A]/12 space-y-2.5">
                    <button
                        type="button"
                        onClick={() => setShowPast((prev) => !prev)}
                        className="flex items-center justify-between w-full text-xs font-semibold text-[#4A5D4D] hover:text-[#2D4B3A] cursor-pointer"
                    >
                        <span className="flex items-center gap-1.5">
                            <History className="w-3.5 h-3.5" />
                            <span>Past Joined Challenges ({pastChallenges.length})</span>
                        </span>
                        <span>{showPast ? 'Hide' : 'Show'}</span>
                    </button>

                    {showPast && (
                        <div className="space-y-2">
                            {pastChallenges.map((c) => (
                                <div
                                    key={c.id}
                                    className="p-3 rounded-xl border border-[#2D4B3A]/12 bg-[#EFE2D6]/60 flex items-center justify-between gap-2"
                                >
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold text-[#2D4B3A] truncate">
                                            {c.title || 'Challenge'}
                                        </p>
                                        <p className="text-[11px] text-[#4A5D4D]">
                                            Ended {c.end_date}
                                        </p>
                                    </div>
                                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FCF9F2] border border-[#2D4B3A]/18 text-[#4A5D4D] shrink-0">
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
