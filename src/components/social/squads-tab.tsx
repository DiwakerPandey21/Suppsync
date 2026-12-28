'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Users, Plus, KeyRound, Loader2, Trophy, X, ClipboardCheck, ClipboardCopy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type Squad = {
    id: string
    name: string
    description: string
    invite_code: string
    member_count?: number
}

type LeaderboardRank = {
    user_id: string
    username: string
    xp: number
}

function generateInviteCode(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()
    }
    return Math.floor(100000 + (Date.now() % 900000)).toString()
}

export function SquadsTab() {
    const [supabase] = useState(() => createClient())
    const [view, setView] = useState<'list' | 'create' | 'join' | 'squad'>('list')
    const [squads, setSquads] = useState<Squad[]>([])
    const [activeSquad, setActiveSquad] = useState<Squad | null>(null)
    const [leaderboard, setLeaderboard] = useState<LeaderboardRank[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [copied, setCopied] = useState(false)

    const [newSquadName, setNewSquadName] = useState('')
    const [newSquadDesc, setNewSquadDesc] = useState('')
    const [joinCode, setJoinCode] = useState('')
    const [isSaving, setIsSaving] = useState(false)
    const [errorMsg, setErrorMsg] = useState('')

    const loadMySquads = useCallback(async () => {
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const { data: members } = await supabase
                .from('squad_members')
                .select('squad_id')
                .eq('user_id', user.id)
            if (members && members.length > 0) {
                const squadIds = members.map((m) => m.squad_id)
                const { data: mySquads } = await supabase.from('squads').select('*').in('id', squadIds)
                setSquads((mySquads as Squad[]) || [])
            } else {
                setSquads([])
            }
        } catch (err) {
            console.error('Failed to load squads:', err)
        } finally {
            setIsLoading(false)
        }
    }, [supabase])

    useEffect(() => {
        loadMySquads()
    }, [loadMySquads])

    const createSquad = async () => {
        if (!newSquadName.trim()) return
        setIsSaving(true)
        setErrorMsg('')
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const inviteCode = generateInviteCode()

            const { data, error } = await supabase
                .from('squads')
                .insert({
                    name: newSquadName.trim(),
                    description: newSquadDesc.trim(),
                    invite_code: inviteCode,
                    created_by: user.id,
                })
                .select()
                .maybeSingle()

            if (error) {
                setErrorMsg(error.message)
                return
            }

            if (data) {
                await supabase.from('squad_members').insert({
                    squad_id: data.id,
                    user_id: user.id,
                })
                setNewSquadName('')
                setNewSquadDesc('')
                setView('list')
                await loadMySquads()
            }
        } finally {
            setIsSaving(false)
        }
    }

    const joinSquad = async () => {
        if (!joinCode.trim()) return
        setIsSaving(true)
        setErrorMsg('')
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const { data: squad, error: fetchErr } = await supabase
                .from('squads')
                .select('id')
                .eq('invite_code', joinCode.trim().toUpperCase())
                .maybeSingle()

            if (fetchErr || !squad) {
                setErrorMsg('Invalid invite code.')
                return
            }

            const { error: joinErr } = await supabase
                .from('squad_members')
                .insert({ squad_id: squad.id, user_id: user.id })

            if (joinErr) {
                setErrorMsg('You may already be in this squad.')
            } else {
                setJoinCode('')
                setView('list')
                await loadMySquads()
            }
        } finally {
            setIsSaving(false)
        }
    }

    const openSquad = async (squad: Squad) => {
        setActiveSquad(squad)
        setView('squad')
        setIsLoading(true)
        try {
            const { data: members } = await supabase
                .from('squad_members')
                .select('user_id')
                .eq('squad_id', squad.id)
            if (members && members.length > 0) {
                const userIds = members.map((m) => m.user_id)
                const { data: profiles } = await supabase
                    .from('profiles')
                    .select('id, username, xp')
                    .in('id', userIds)
                    .order('xp', { ascending: false })

                if (profiles) {
                    setLeaderboard(
                        profiles.map((p) => ({
                            user_id: p.id,
                            username: p.username || 'Member',
                            xp: p.xp || 0,
                        }))
                    )
                }
            } else {
                setLeaderboard([])
            }
        } finally {
            setIsLoading(false)
        }
    }

    const copyInviteCode = (code: string) => {
        navigator.clipboard.writeText(code)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                <div className="flex items-center space-x-2">
                    <Users className="w-4 h-4 text-blue-400" />
                    <h3 className="text-sm font-semibold text-white">Squads</h3>
                </div>
                {view === 'list' && (
                    <div className="flex space-x-2.5">
                        <button
                            onClick={() => {
                                setView('create')
                                setErrorMsg('')
                            }}
                            className="flex items-center space-x-1 text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Create</span>
                        </button>
                        <button
                            onClick={() => {
                                setView('join')
                                setErrorMsg('')
                            }}
                            className="flex items-center space-x-1 text-xs font-medium text-purple-400 hover:text-purple-300 cursor-pointer"
                        >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>Join</span>
                        </button>
                    </div>
                )}
            </div>

            {view === 'squad' && activeSquad && (
                <div className="space-y-4">
                    <div className="flex justify-between items-center">
                        <button
                            onClick={() => setView('list')}
                            className="text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
                        >
                            &larr; Back to list
                        </button>
                    </div>

                    <div className="bg-blue-500/10 border border-white/[0.08] rounded-2xl p-4">
                        <div className="flex justify-between items-start gap-2">
                            <div>
                                <h4 className="text-sm font-bold text-white">{activeSquad.name}</h4>
                                <p className="text-xs text-slate-400 mt-1">{activeSquad.description}</p>
                            </div>
                            <button
                                onClick={() => copyInviteCode(activeSquad.invite_code)}
                                className="bg-slate-900 border border-white/[0.08] p-2 rounded-xl text-center flex flex-col items-center justify-center min-w-[70px] cursor-pointer"
                            >
                                <span className="text-[10px] text-slate-400">Invite</span>
                                <span className="text-xs font-bold text-blue-400 tracking-wider font-mono my-0.5">
                                    {activeSquad.invite_code}
                                </span>
                                {copied ? (
                                    <ClipboardCheck className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                    <ClipboardCopy className="w-3.5 h-3.5 text-slate-400" />
                                )}
                            </button>
                        </div>
                    </div>

                    <div>
                        <h5 className="text-xs font-semibold text-white mb-3 flex items-center">
                            <Trophy className="w-3.5 h-3.5 text-amber-400 mr-1.5" /> Standings
                        </h5>
                        {isLoading ? (
                            <div className="flex justify-center py-6">
                                <Loader2 className="w-5 h-5 animate-spin text-slate-500" />
                            </div>
                        ) : (
                            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                                {leaderboard.map((lb, index) => (
                                    <div
                                        key={lb.user_id}
                                        className="flex items-center justify-between bg-slate-900/60 p-3 rounded-xl border border-white/[0.06]"
                                    >
                                        <div className="flex items-center space-x-2.5">
                                            <span
                                                className={cn(
                                                    'w-6 h-6 rounded-lg flex items-center justify-center font-bold text-[11px]',
                                                    index === 0
                                                        ? 'bg-amber-500/20 text-amber-400'
                                                        : index === 1
                                                        ? 'bg-slate-300/20 text-slate-300'
                                                        : index === 2
                                                        ? 'bg-orange-700/20 text-orange-400'
                                                        : 'bg-slate-800 text-slate-400'
                                                )}
                                            >
                                                #{index + 1}
                                            </span>
                                            <span className="text-xs font-semibold text-white">{lb.username}</span>
                                        </div>
                                        <span className="text-xs font-semibold text-blue-400">{lb.xp} XP</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {view === 'create' && (
                <div className="bg-slate-900/70 border border-white/[0.08] rounded-2xl p-4 space-y-3">
                    <div className="flex justify-between items-center">
                        <h4 className="text-xs font-semibold text-white">Create Squad</h4>
                        <button onClick={() => setView('list')} className="text-slate-400 hover:text-white">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                    <input
                        value={newSquadName}
                        onChange={(e) => setNewSquadName(e.target.value)}
                        placeholder="Squad Name (e.g. Morning Lifters)"
                        className="w-full bg-slate-950 border border-white/[0.08] rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500/50"
                    />
                    <input
                        value={newSquadDesc}
                        onChange={(e) => setNewSquadDesc(e.target.value)}
                        placeholder="Focus (e.g. Consistency and recovery)"
                        className="w-full bg-slate-950 border border-white/[0.08] rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500/50"
                    />
                    {errorMsg && (
                        <p className="text-xs text-red-400 text-center bg-red-950/30 p-2 rounded-xl">{errorMsg}</p>
                    )}
                    <Button
                        onClick={createSquad}
                        disabled={isSaving || !newSquadName.trim()}
                        className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs h-9 rounded-xl"
                    >
                        {isSaving ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Create Squad'}
                    </Button>
                </div>
            )}

            {view === 'join' && (
                <div className="bg-slate-900/70 border border-white/[0.08] rounded-2xl p-4 space-y-3">
                    <div className="flex justify-between items-center">
                        <h4 className="text-xs font-semibold text-white">Join Squad</h4>
                        <button onClick={() => setView('list')} className="text-slate-400 hover:text-white">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                    <input
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value)}
                        placeholder="ENTER INVITE CODE"
                        className="w-full bg-slate-950 border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-xs text-white font-mono uppercase tracking-widest text-center focus:outline-none focus:border-purple-500/50"
                        maxLength={6}
                    />
                    {errorMsg && <p className="text-xs text-red-400 text-center">{errorMsg}</p>}
                    <Button
                        onClick={joinSquad}
                        disabled={isSaving || joinCode.length < 6}
                        className="w-full bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs h-9 rounded-xl"
                    >
                        {isSaving ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Join Squad'}
                    </Button>
                </div>
            )}

            {view === 'list' && (
                <div className="space-y-2.5">
                    {isLoading ? (
                        <div className="flex justify-center py-6">
                            <Loader2 className="w-5 h-5 animate-spin text-slate-500" />
                        </div>
                    ) : squads.length === 0 ? (
                        <div className="text-center py-8 border border-white/[0.06] bg-slate-900/40 rounded-2xl">
                            <Users className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                            <p className="text-xs text-slate-400">You haven&apos;t joined any squads yet.</p>
                        </div>
                    ) : (
                        squads.map((squad) => (
                            <div
                                key={squad.id}
                                onClick={() => openSquad(squad)}
                                className="p-3.5 bg-slate-900/60 border border-white/[0.06] hover:border-white/20 rounded-xl cursor-pointer transition-colors flex items-center justify-between"
                            >
                                <div>
                                    <h4 className="font-semibold text-white text-xs">{squad.name}</h4>
                                    <p className="text-[11px] text-slate-400 truncate mt-0.5 max-w-[170px]">
                                        {squad.description}
                                    </p>
                                </div>
                                <Users className="w-4 h-4 text-slate-400" />
                            </div>
                        ))
                    )}
                </div>
            )}
        </div>
    )
}
