'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import {
    Users,
    Plus,
    KeyRound,
    Loader2,
    Trophy,
    X,
    ClipboardCheck,
    ClipboardCopy,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState, LoadingSkeleton } from '@/components/ui/haven-states'
import { useHavenShell } from '@/components/haven/haven-shell-context'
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

export function SquadsTab({
    onSquadsCountChange,
}: {
    onSquadsCountChange?: (count: number) => void
}) {
    const [supabase] = useState(() => createClient())
    const { showToast } = useHavenShell()
    const [view, setView] = useState<'list' | 'create' | 'join' | 'squad'>('list')
    const [squads, setSquads] = useState<Squad[]>([])
    const [activeSquad, setActiveSquad] = useState<Squad | null>(null)
    const [leaderboard, setLeaderboard] = useState<LeaderboardRank[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [loadError, setLoadError] = useState<string | null>(null)
    const [copied, setCopied] = useState(false)

    const [newSquadName, setNewSquadName] = useState('')
    const [newSquadDesc, setNewSquadDesc] = useState('')
    const [joinCode, setJoinCode] = useState('')
    const [isSaving, setIsSaving] = useState(false)
    const [errorMsg, setErrorMsg] = useState('')

    const loadMySquads = useCallback(async () => {
        setLoadError(null)
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const { data: members, error: memErr } = await supabase
                .from('squad_members')
                .select('squad_id')
                .eq('user_id', user.id)

            if (memErr) {
                setLoadError('Unable to load squads.')
                return
            }

            if (members && members.length > 0) {
                const squadIds = members.map((m) => m.squad_id).filter(Boolean)
                const { data: mySquads, error: sqErr } =
                    squadIds.length > 0
                        ? await supabase.from('squads').select('*').in('id', squadIds)
                        : { data: [], error: null }
                if (sqErr) {
                    setLoadError('Unable to load squad details.')
                    return
                }
                const list = (mySquads as Squad[]) || []
                setSquads(list)
                onSquadsCountChange?.(list.length)
            } else {
                setSquads([])
                onSquadsCountChange?.(0)
            }
        } catch (err) {
            console.error('Failed to load squads:', err)
            setLoadError('Failed to load squads.')
        } finally {
            setIsLoading(false)
        }
    }, [supabase, onSquadsCountChange])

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
                showToast(`Created squad "${data.name}"`)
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
                .select('id, name')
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
                showToast(`Joined "${squad.name}"`)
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
                              .select('id, display_name, username, xp')
                              .in('id', userIds)
                              .order('xp', { ascending: false })
                        : { data: [] }

                if (profiles) {
                    setLeaderboard(
                        profiles.map((p) => ({
                            user_id: p.id,
                            username:
                                (typeof p.display_name === 'string' && p.display_name.trim()) ||
                                (typeof p.username === 'string' && p.username.trim()) ||
                                'Account',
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
                showToast('Invite code copied')
                setTimeout(() => setCopied(false), 2000)
            }
        } catch {
            // ignore clipboard failure
        }
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--hv-line)]">
                <div className="flex items-center space-x-2">
                    <Users className="w-4 h-4 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-[var(--hv-text)]">
                        Squads ({squads.length})
                    </h3>
                </div>
                {view === 'list' && (
                    <div className="flex space-x-3">
                        <button
                            type="button"
                            onClick={() => {
                                setView('create')
                                setErrorMsg('')
                            }}
                            className="flex items-center space-x-1 text-xs font-semibold text-[var(--hv-accent-ink)] hover:text-[var(--hv-accent-warm)] cursor-pointer"
                        >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Create</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setView('join')
                                setErrorMsg('')
                            }}
                            className="flex items-center space-x-1 text-xs font-semibold text-[var(--hv-mute)] hover:text-[var(--hv-text)] cursor-pointer"
                        >
                            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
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
                            className="text-xs font-medium text-[var(--hv-mute)] hover:text-[var(--hv-text)] cursor-pointer"
                        >
                            &larr; Back to list
                        </button>
                    </div>

                    <div className="bg-[var(--hv-badge-bg)] border border-[var(--hv-badge-border)] rounded-2xl p-4">
                        <div className="flex justify-between items-start gap-2">
                            <div className="min-w-0">
                                <h4 className="text-sm font-semibold text-[var(--hv-text)]">{activeSquad.name}</h4>
                                {activeSquad.description && (
                                    <p className="text-xs text-[var(--hv-mute)] mt-1">{activeSquad.description}</p>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => copyInviteCode(activeSquad.invite_code || '')}
                                className="bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] p-2 rounded-2xl text-center flex flex-col items-center justify-center min-w-[74px] cursor-pointer shrink-0 hover:bg-[var(--hv-card-hover)]"
                            >
                                <span className="text-[10px] text-[var(--hv-mute)]">Invite</span>
                                <span className="text-xs font-bold text-[var(--hv-accent-warm)] tracking-wider font-mono my-0.5">
                                    {activeSquad.invite_code || '—'}
                                </span>
                                {copied ? (
                                    <ClipboardCheck className="w-3.5 h-3.5 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                                ) : (
                                    <ClipboardCopy className="w-3.5 h-3.5 text-[var(--hv-mute)]" aria-hidden="true" />
                                )}
                            </button>
                        </div>
                    </div>

                    <div>
                        <h5 className="text-xs font-semibold text-[var(--hv-text)] mb-3 flex items-center">
                            <Trophy className="w-3.5 h-3.5 text-[var(--hv-accent-warm)] mr-1.5" aria-hidden="true" />
                            <span>Standings</span>
                        </h5>
                        {isLoading ? (
                            <LoadingSkeleton rows={2} />
                        ) : (
                            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                                {leaderboard.map((lb, index) => (
                                    <div
                                        key={lb.user_id}
                                        className="flex items-center justify-between bg-[var(--hv-card)] p-3 rounded-2xl border border-[var(--hv-line)]"
                                    >
                                        <div className="flex items-center space-x-2.5 min-w-0">
                                            <span
                                                className={cn(
                                                    'w-6 h-6 rounded-full flex items-center justify-center font-bold text-[11px] shrink-0',
                                                    index === 0
                                                        ? 'bg-[#e3fbb0] text-[#1d3a35]'
                                                        : index === 1
                                                        ? 'bg-[#7ee8d0] text-[#1d3a35]'
                                                        : 'bg-[var(--hv-pill-bg)] text-[var(--hv-text)]'
                                                )}
                                            >
                                                #{index + 1}
                                            </span>
                                            <span className="text-xs font-semibold text-[var(--hv-text)] truncate">
                                                {lb.username}
                                            </span>
                                        </div>
                                        <span className="text-xs font-semibold text-[var(--hv-accent-ink)] shrink-0 tabular-nums">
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
                <div className="bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-2xl p-4 space-y-3">
                    <div className="flex justify-between items-center">
                        <h4 className="text-xs font-semibold text-[var(--hv-text)]">Create Squad</h4>
                        <button
                            type="button"
                            onClick={() => setView('list')}
                            className="text-[var(--hv-mute)] hover:text-[var(--hv-text)] cursor-pointer"
                            aria-label="Close"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                    <Input
                        value={newSquadName}
                        onChange={(e) => setNewSquadName(e.target.value)}
                        placeholder="Squad Name (e.g. Morning Lifters)"
                        className="h-9 text-xs"
                    />
                    <Input
                        value={newSquadDesc}
                        onChange={(e) => setNewSquadDesc(e.target.value)}
                        placeholder="Focus (e.g. Consistency and recovery)"
                        className="h-9 text-xs"
                    />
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
                        onClick={createSquad}
                        disabled={isSaving || !newSquadName.trim()}
                        className="w-full text-xs h-9"
                    >
                        {isSaving ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Create squad'}
                    </Button>
                </div>
            )}

            {view === 'join' && (
                <div className="bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-2xl p-4 space-y-3">
                    <div className="flex justify-between items-center">
                        <h4 className="text-xs font-semibold text-[var(--hv-text)]">Join Squad</h4>
                        <button
                            type="button"
                            onClick={() => setView('list')}
                            className="text-[var(--hv-mute)] hover:text-[var(--hv-text)] cursor-pointer"
                            aria-label="Close"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                    <Input
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value)}
                        placeholder="ENTER INVITE CODE"
                        className="h-10 text-xs font-mono uppercase tracking-widest text-center"
                        maxLength={6}
                    />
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
                        onClick={joinSquad}
                        disabled={isSaving || joinCode.length < 6}
                        className="w-full text-xs h-9"
                    >
                        {isSaving ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Join squad'}
                    </Button>
                </div>
            )}

            {view === 'list' && (
                <div className="space-y-2.5">
                    {isLoading ? (
                        <LoadingSkeleton rows={2} />
                    ) : loadError ? (
                        <ErrorState message={loadError} onRetry={loadMySquads} />
                    ) : squads.length === 0 ? (
                        <EmptyState
                            icon={<Users className="w-5 h-5" />}
                            title="No squads yet"
                            description="Create a squad to compare streaks and weekly XP with training partners."
                            className="px-4 py-6"
                            action={
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => {
                                        setView('create')
                                        setErrorMsg('')
                                    }}
                                    className="text-xs"
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Create squad</span>
                                </Button>
                            }
                        />
                    ) : (
                        squads.map((squad) => (
                            <button
                                key={squad.id}
                                type="button"
                                onClick={() => openSquad(squad)}
                                className="w-full text-left p-3.5 bg-[var(--hv-card)] border border-[var(--hv-line)] hover:border-[var(--hv-border-strong)] rounded-2xl cursor-pointer transition-colors flex items-center justify-between gap-2"
                            >
                                <div className="min-w-0">
                                    <h4 className="font-semibold text-[var(--hv-text)] text-xs truncate">
                                        {squad.name || 'Squad'}
                                    </h4>
                                    {squad.description && (
                                        <p className="text-[11px] text-[var(--hv-mute)] truncate mt-0.5 max-w-[200px]">
                                            {squad.description}
                                        </p>
                                    )}
                                </div>
                                <Users className="w-4 h-4 text-[var(--hv-accent-ink)] shrink-0" aria-hidden="true" />
                            </button>
                        ))
                    )}
                </div>
            )}
        </div>
    )
}
