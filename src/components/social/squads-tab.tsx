'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Users, Plus, KeyRound, Loader2, Trophy, X, ClipboardCheck, ClipboardCopy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { cn } from '@/lib/utils'

type Squad = {
    id: string
    name: string
    description: string | null
    invite_code: string | null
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
                const squadIds = members.map((m) => m.squad_id).filter(Boolean)
                const { data: mySquads } =
                    squadIds.length > 0
                        ? await supabase.from('squads').select('*').in('id', squadIds)
                        : { data: [] }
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
                const userIds = members.map((m) => m.user_id).filter(Boolean)
                const { data: profiles } =
                    userIds.length > 0
                        ? await supabase
                              .from('profiles')
                              .select('id, username, xp')
                              .in('id', userIds)
                              .order('xp', { ascending: false })
                        : { data: [] }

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

    const copyInviteCode = async (code: string) => {
        if (!code) return
        try {
            if (navigator?.clipboard?.writeText) {
                await navigator.clipboard.writeText(code)
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
            }
        } catch {
            // ignore clipboard failure
        }
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#2D4B3A]/12">
                <div className="flex items-center space-x-2">
                    <Users className="w-4 h-4 text-[#445642]" />
                    <h3 className="text-sm font-semibold text-[#2D4B3A]">
                        Squads ({squads.length})
                    </h3>
                </div>
                {view === 'list' && (
                    <div className="flex space-x-2.5">
                        <button
                            type="button"
                            onClick={() => {
                                setView('create')
                                setErrorMsg('')
                            }}
                            className="flex items-center space-x-1 text-xs font-semibold text-[#445642] hover:text-[#2D4B3A] cursor-pointer"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Create</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setView('join')
                                setErrorMsg('')
                            }}
                            className="flex items-center space-x-1 text-xs font-semibold text-[#2D4B3A] hover:text-[#20372A] cursor-pointer"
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
                            type="button"
                            onClick={() => setView('list')}
                            className="text-xs font-medium text-[#4A5D4D] hover:text-[#2D4B3A] cursor-pointer"
                        >
                            &larr; Back to list
                        </button>
                    </div>

                    <div className="bg-[#E4EBE0] border border-[#445642]/25 rounded-2xl p-4">
                        <div className="flex justify-between items-start gap-2">
                            <div className="min-w-0">
                                <h4 className="text-sm font-bold text-[#2D4B3A]">{activeSquad.name}</h4>
                                {activeSquad.description && (
                                    <p className="text-xs text-[#4A5D4D] mt-1">{activeSquad.description}</p>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => copyInviteCode(activeSquad.invite_code || '')}
                                className="bg-[#FCF9F2] border border-[#2D4B3A]/20 p-2 rounded-xl text-center flex flex-col items-center justify-center min-w-[70px] cursor-pointer shrink-0"
                            >
                                <span className="text-[10px] text-[#4A5D4D]">Invite</span>
                                <span className="text-xs font-bold text-[#445642] tracking-wider font-mono my-0.5">
                                    {activeSquad.invite_code || '—'}
                                </span>
                                {copied ? (
                                    <ClipboardCheck className="w-3.5 h-3.5 text-[#445642]" />
                                ) : (
                                    <ClipboardCopy className="w-3.5 h-3.5 text-[#4A5D4D]" />
                                )}
                            </button>
                        </div>
                    </div>

                    <div>
                        <h5 className="text-xs font-semibold text-[#2D4B3A] mb-3 flex items-center">
                            <Trophy className="w-3.5 h-3.5 text-[#7D2A1B] mr-1.5" /> Standings
                        </h5>
                        {isLoading ? (
                            <div className="flex justify-center py-6">
                                <Loader2 className="w-5 h-5 animate-spin text-[#2D4B3A]" />
                            </div>
                        ) : (
                            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                                {leaderboard.map((lb, index) => (
                                    <div
                                        key={lb.user_id}
                                        className="flex items-center justify-between bg-[#F6F1E5] p-3 rounded-xl border border-[#2D4B3A]/12"
                                    >
                                        <div className="flex items-center space-x-2.5 min-w-0">
                                            <span
                                                className={cn(
                                                    'w-6 h-6 rounded-lg flex items-center justify-center font-bold text-[11px] shrink-0',
                                                    index === 0
                                                        ? 'bg-[#9A3422] text-white'
                                                        : index === 1
                                                        ? 'bg-[#E4EBE0] text-[#445642]'
                                                        : index === 2
                                                        ? 'bg-[#D5DFCE] text-[#1A2E23]'
                                                        : 'bg-[#EFE2D6] text-[#2D4B3A]'
                                                )}
                                            >
                                                #{index + 1}
                                            </span>
                                            <span className="text-xs font-semibold text-[#2D4B3A] truncate">
                                                {lb.username}
                                            </span>
                                        </div>
                                        <span className="text-xs font-semibold text-[#445642] shrink-0">
                                            {lb.xp} XP
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {view === 'create' && (
                <div className="bg-[#F6F1E5] border border-[#2D4B3A]/15 rounded-2xl p-4 space-y-3">
                    <div className="flex justify-between items-center">
                        <h4 className="text-xs font-semibold text-[#2D4B3A]">Create Squad</h4>
                        <button
                            type="button"
                            onClick={() => setView('list')}
                            className="text-[#4A5D4D] hover:text-[#2D4B3A] cursor-pointer"
                            aria-label="Close"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                    <input
                        value={newSquadName}
                        onChange={(e) => setNewSquadName(e.target.value)}
                        placeholder="Squad Name (e.g. Morning Lifters)"
                        className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl px-3.5 py-2 text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/40"
                    />
                    <input
                        value={newSquadDesc}
                        onChange={(e) => setNewSquadDesc(e.target.value)}
                        placeholder="Focus (e.g. Consistency and recovery)"
                        className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl px-3.5 py-2 text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/40"
                    />
                    {errorMsg && (
                        <p className="text-xs text-[#7D2A1B] text-center bg-[#9A3422]/10 border border-[#9A3422]/30 p-2 rounded-xl font-medium">
                            {errorMsg}
                        </p>
                    )}
                    <Button
                        type="button"
                        onClick={createSquad}
                        disabled={isSaving || !newSquadName.trim()}
                        className="w-full bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] font-semibold text-xs h-9 rounded-xl cursor-pointer"
                    >
                        {isSaving ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Create Squad'}
                    </Button>
                </div>
            )}

            {view === 'join' && (
                <div className="bg-[#F6F1E5] border border-[#2D4B3A]/15 rounded-2xl p-4 space-y-3">
                    <div className="flex justify-between items-center">
                        <h4 className="text-xs font-semibold text-[#2D4B3A]">Join Squad</h4>
                        <button
                            type="button"
                            onClick={() => setView('list')}
                            className="text-[#4A5D4D] hover:text-[#2D4B3A] cursor-pointer"
                            aria-label="Close"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                    <input
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value)}
                        placeholder="ENTER INVITE CODE"
                        className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl px-3.5 py-2.5 text-xs text-[#2D4B3A] font-mono uppercase tracking-widest text-center placeholder:text-[#4A5D4D] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/40"
                        maxLength={6}
                    />
                    {errorMsg && <p className="text-xs text-[#7D2A1B] text-center font-medium">{errorMsg}</p>}
                    <Button
                        type="button"
                        onClick={joinSquad}
                        disabled={isSaving || joinCode.length < 6}
                        className="w-full bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] font-semibold text-xs h-9 rounded-xl cursor-pointer"
                    >
                        {isSaving ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Join Squad'}
                    </Button>
                </div>
            )}

            {view === 'list' && (
                <div className="space-y-2.5">
                    {isLoading ? (
                        <div className="flex justify-center py-6">
                            <Loader2 className="w-5 h-5 animate-spin text-[#2D4B3A]" />
                        </div>
                    ) : squads.length === 0 ? (
                        <EmptyState
                            icon={<Users className="w-5 h-5" />}
                            title="No squads yet"
                            description="Create a squad to compare streaks and weekly XP with training partners."
                            className="px-4 py-6 shadow-none bg-[#F6F1E5]/70"
                            action={
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => {
                                        setView('create')
                                        setErrorMsg('')
                                    }}
                                    className="bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] text-xs"
                                >
                                    <Plus className="w-3.5 h-3.5 mr-1" />
                                    Create Squad
                                </Button>
                            }
                        />
                    ) : (
                        squads.map((squad) => (
                            <div
                                key={squad.id}
                                onClick={() => openSquad(squad)}
                                className="p-3.5 bg-[#F6F1E5] border border-[#2D4B3A]/12 hover:border-[#2D4B3A]/30 rounded-xl cursor-pointer transition-colors flex items-center justify-between gap-2"
                            >
                                <div className="min-w-0">
                                    <h4 className="font-semibold text-[#2D4B3A] text-xs truncate">
                                        {squad.name || 'Squad'}
                                    </h4>
                                    {squad.description && (
                                        <p className="text-[11px] text-[#4A5D4D] truncate mt-0.5 max-w-[170px]">
                                            {squad.description}
                                        </p>
                                    )}
                                </div>
                                <Users className="w-4 h-4 text-[#4A5D4D] shrink-0" />
                            </div>
                        ))
                    )}
                </div>
            )}
        </div>
    )
}
