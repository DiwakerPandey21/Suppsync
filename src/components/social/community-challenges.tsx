'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Trophy, Users, Clock, Plus, X, Loader2, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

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

export function CommunityChallenges() {
    const [supabase] = useState(() => createClient())
    const [nowMs] = useState(() => Date.now())
    const [challenges, setChallenges] = useState<Challenge[]>([])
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

            const { data: chals } = await supabase
                .from('challenges')
                .select('*')
                .gte('end_date', new Date().toLocaleDateString('en-CA'))
                .order('created_at', { ascending: false })
                .limit(10)

            if (!chals) return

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
            const end = new Date()
            end.setDate(end.getDate() + newDays)

            const { error } = await supabase.from('challenges').insert({
                creator_id: user.id,
                title: newTitle.trim(),
                description: newDesc.trim(),
                goal_type: 'consistency',
                goal_value: newDays,
                start_date: start.toLocaleDateString('en-CA'),
                end_date: end.toLocaleDateString('en-CA'),
            })

            if (error) {
                setErrorMsg(error.message)
                return
            }

            setNewTitle('')
            setNewDesc('')
            setShowCreate(false)
            await load()
        } finally {
            setCreating(false)
        }
    }

    const join = async (chalId: string) => {
        const {
            data: { user },
        } = await supabase.auth.getUser()
        if (!user) return
        await supabase.from('challenge_participants').insert({ challenge_id: chalId, user_id: user.id })
        setChallenges((prev) =>
            prev.map((c) =>
                c.id === chalId ? { ...c, joined: true, participant_count: c.participant_count + 1 } : c
            )
        )
    }

    const daysLeft = (endDate: string) => {
        const diff = new Date(endDate).getTime() - nowMs
        return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                <div className="flex items-center space-x-2">
                    <Trophy className="w-4 h-4 text-amber-400" />
                    <h3 className="text-sm font-semibold text-white">Challenges</h3>
                </div>
                <button
                    onClick={() => {
                        setShowCreate(!showCreate)
                        setErrorMsg('')
                    }}
                    className="flex items-center space-x-1 text-xs font-medium text-amber-400 hover:text-amber-300 cursor-pointer"
                >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create</span>
                </button>
            </div>

            {showCreate && (
                <div className="bg-slate-900/70 border border-white/[0.08] rounded-2xl p-4 space-y-3 mb-4">
                    <div className="flex justify-between items-center">
                        <h4 className="text-xs font-semibold text-white">New Challenge</h4>
                        <button onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-white">
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    <input
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        placeholder="Challenge name..."
                        className="w-full bg-slate-950 border border-white/[0.08] rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500/50"
                    />
                    <input
                        value={newDesc}
                        onChange={(e) => setNewDesc(e.target.value)}
                        placeholder="Description (optional)"
                        className="w-full bg-slate-950 border border-white/[0.08] rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500/50"
                    />
                    <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">Duration</span>
                        <select
                            value={newDays}
                            onChange={(e) => setNewDays(parseInt(e.target.value, 10))}
                            className="bg-slate-950 border border-white/[0.08] rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none"
                        >
                            <option value={3}>3 days</option>
                            <option value={7}>7 days</option>
                            <option value={14}>14 days</option>
                            <option value={30}>30 days</option>
                        </select>
                    </div>
                    {errorMsg && (
                        <p className="text-xs text-red-400 text-center bg-red-950/30 p-2 rounded-xl">{errorMsg}</p>
                    )}
                    <Button
                        onClick={create}
                        disabled={creating || !newTitle.trim()}
                        className="w-full bg-amber-500 hover:bg-amber-600 text-white font-semibold text-xs h-9 rounded-xl"
                    >
                        {creating ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Create Challenge'}
                    </Button>
                </div>
            )}

            {isLoading ? (
                <div className="flex justify-center py-10">
                    <Loader2 className="w-6 h-6 animate-spin text-slate-500" />
                </div>
            ) : challenges.length === 0 ? (
                <div className="text-center py-8 border border-white/[0.06] bg-slate-900/40 rounded-2xl">
                    <Trophy className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                    <p className="text-xs text-slate-400">No active challenges right now.</p>
                </div>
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
                                        ? 'bg-amber-500/[0.05] border-amber-500/25'
                                        : 'bg-slate-900/60 border-white/[0.06] hover:border-white/15'
                                )}
                            >
                                <div className="flex justify-between items-start mb-3 gap-2">
                                    <div>
                                        <h4 className="text-sm font-semibold text-white leading-tight">{c.title}</h4>
                                        {c.description && (
                                            <p className="text-xs text-slate-400 mt-1 line-clamp-2">{c.description}</p>
                                        )}
                                    </div>
                                    <div className="flex items-center space-x-1 bg-slate-950/60 border border-white/[0.08] px-2 py-0.5 rounded-full shrink-0">
                                        <Clock className="w-3 h-3 text-slate-400" />
                                        <span className="text-[11px] text-slate-400">{days}d left</span>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between">
                                    <div className="flex items-center space-x-1.5">
                                        <Users className="w-3.5 h-3.5 text-slate-400" />
                                        <span className="text-xs text-slate-400">
                                            {c.participant_count} joined
                                        </span>
                                    </div>

                                    {c.joined ? (
                                        <div className="flex items-center space-x-1 bg-amber-500/10 border border-amber-500/25 px-2.5 py-1 rounded-xl">
                                            <Check className="w-3 h-3 text-amber-400" />
                                            <span className="text-[11px] font-medium text-amber-400">Joined</span>
                                        </div>
                                    ) : (
                                        <button
                                            onClick={() => join(c.id)}
                                            className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium px-3 py-1.5 rounded-xl cursor-pointer"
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
        </div>
    )
}
