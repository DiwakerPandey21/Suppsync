'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Trophy, Medal, Flame, Zap } from 'lucide-react'
import { motion } from 'framer-motion'
import { ErrorState, LoadingSkeleton } from '@/components/ui/haven-states'
import { cn } from '@/lib/utils'
import {
    computeCurrentStreak,
    computeLevelFromXp,
    getLocalDateString,
    syncUserStatsToProfileAndLeaderboard,
} from '@/lib/stats-helpers'
import { ensureUserProfile, resolveProfileIdentity } from '@/lib/profile-helpers'

type LeaderEntry = {
    user_id: string
    display_name: string | null
    xp: number | null
    streak: number | null
}

type ProfileRow = {
    id: string
    display_name?: string | null
    username?: string | null
    xp?: number | null
    current_streak?: number | null
}

export function Leaderboard() {
    const [supabase] = useState(() => createClient())
    const [entries, setEntries] = useState<LeaderEntry[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [loadError, setLoadError] = useState<string | null>(null)
    const [myId, setMyId] = useState<string | null>(null)

    const load = useCallback(async () => {
        setLoadError(null)
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()

            let myDisplayName: string | null = null
            let myStreak = 0
            let myXp = 0

            if (user) {
                setMyId(user.id)
                const today = new Date()
                const todayStr = getLocalDateString(today)
                const sixtyDaysAgo = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 60)
                const startStr = getLocalDateString(sixtyDaysAgo)

                const [profileRow, logsRes] = await Promise.all([
                    ensureUserProfile(supabase, user),
                    supabase
                        .from('logs')
                        .select('log_date')
                        .eq('user_id', user.id)
                        .eq('status', 'taken')
                        .gte('log_date', startStr),
                ])

                const takenDates = Array.isArray(logsRes.data)
                    ? logsRes.data.map((r: { log_date: string }) => r.log_date).filter(Boolean)
                    : []
                myStreak = computeCurrentStreak(takenDates, todayStr)
                myXp = Math.max(0, Math.floor(Number(profileRow?.xp) || 0))
                myDisplayName = resolveProfileIdentity(profileRow, user).displayName

                await syncUserStatsToProfileAndLeaderboard(supabase, user.id, {
                    xp: myXp,
                    streak: myStreak,
                    displayName: myDisplayName,
                })
            }

            const profilesQuery = supabase
                .from('profiles')
                .select('id, display_name, username, xp, current_streak')
                .order('xp', { ascending: false })
                .limit(20)

            const [cacheRes, profilesRes] = await Promise.all([
                supabase
                    .from('leaderboard_cache')
                    .select('*')
                    .order('xp', { ascending: false })
                    .limit(20),
                user
                    ? profilesQuery.or(`is_public.eq.true,id.eq.${user.id}`)
                    : profilesQuery.eq('is_public', true),
            ])

            if (cacheRes.error && profilesRes.error) {
                setLoadError('Unable to load leaderboard standings.')
                return
            }

            const merged = new Map<string, LeaderEntry>()

            if (Array.isArray(cacheRes.data)) {
                for (const row of cacheRes.data as LeaderEntry[]) {
                    if (!row?.user_id) continue
                    const cachedName =
                        typeof row.display_name === 'string' &&
                        row.display_name.trim() &&
                        !/^suppsync\s+member$/i.test(row.display_name.trim())
                            ? row.display_name.trim()
                            : null
                    merged.set(row.user_id, {
                        user_id: row.user_id,
                        display_name: cachedName,
                        xp: Math.max(0, Math.floor(Number(row.xp) || 0)),
                        streak: Math.max(0, Math.floor(Number(row.streak) || 0)),
                    })
                }
            }

            if (Array.isArray(profilesRes.data)) {
                for (const p of profilesRes.data as ProfileRow[]) {
                    if (!p?.id) continue
                    const existing = merged.get(p.id)
                    const profileXp = Math.max(0, Math.floor(Number(p.xp) || 0))
                    const profileStreak = Math.max(0, Math.floor(Number(p.current_streak) || 0))
                    const resolvedName =
                        (p.id === user?.id && myDisplayName) ||
                        (typeof p.display_name === 'string' && p.display_name.trim()) ||
                        (typeof p.username === 'string' && p.username.trim()) ||
                        existing?.display_name ||
                        'Account'

                    merged.set(p.id, {
                        user_id: p.id,
                        display_name: resolvedName,
                        xp: p.id === user?.id ? Math.max(existing?.xp ?? 0, myXp, profileXp) : Math.max(existing?.xp ?? 0, profileXp),
                        streak:
                            p.id === user?.id
                                ? myStreak
                                : Math.max(existing?.streak ?? 0, profileStreak),
                    })
                }
            }

            if (user && !merged.has(user.id)) {
                merged.set(user.id, {
                    user_id: user.id,
                    display_name: myDisplayName || 'Account',
                    xp: myXp,
                    streak: myStreak,
                })
            }

            const sorted = Array.from(merged.values())
                .sort((a, b) => {
                    const xpDiff = (b.xp ?? 0) - (a.xp ?? 0)
                    if (xpDiff !== 0) return xpDiff
                    return (b.streak ?? 0) - (a.streak ?? 0)
                })
                .slice(0, 10)

            setEntries(sorted)
        } catch (err) {
            console.error('Failed to load leaderboard:', err)
            setLoadError('Failed to load leaderboard.')
        } finally {
            setIsLoading(false)
        }
    }, [supabase])

    useEffect(() => {
        load()
    }, [load])

    if (isLoading) {
        return <LoadingSkeleton rows={2} />
    }

    if (loadError) {
        return <ErrorState message={loadError} onRetry={load} />
    }

    if (entries.length === 0) {
        return (
            <div className="text-center py-12">
                <Trophy className="w-10 h-10 text-[var(--hv-accent-ink)] mx-auto mb-3" aria-hidden="true" />
                <p className="text-sm text-[var(--hv-mute)]">
                    Leaderboard is empty. Start logging to earn XP.
                </p>
            </div>
        )
    }

    const topThree = entries.slice(0, 3)
    const remaining = entries.slice(3)

    const podiumData = [
        topThree[1] ? { ...topThree[1], rank: 2 } : null,
        topThree[0] ? { ...topThree[0], rank: 1 } : null,
        topThree[2] ? { ...topThree[2], rank: 3 } : null,
    ].filter((u): u is LeaderEntry & { rank: number } => u !== null)

    return (
        <div className="space-y-6">
            <div className="flex items-center space-x-2 pb-3 border-b border-[var(--hv-line)]">
                <Trophy className="w-4 h-4 text-[var(--hv-accent-warm)]" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-[var(--hv-text)]">Leaderboard</h3>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-4 items-end justify-center min-h-[150px] px-1">
                {podiumData.map((user) => {
                    const isFirst = user.rank === 1
                    const isSecond = user.rank === 2
                    const safeName = (user.display_name && user.display_name.trim()) || 'Account'

                    return (
                        <motion.div
                            key={user.user_id}
                            className="flex flex-col items-center justify-end h-full relative"
                            initial={{ opacity: 0, y: 16 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.25, delay: user.rank * 0.05 }}
                        >
                            <div className="relative mb-2">
                                <div
                                    className={cn(
                                        'w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold border-2',
                                        isFirst
                                            ? 'bg-[image:var(--hv-grad)] text-[#1d3a35] border-[#e3fbb0] scale-110'
                                            : isSecond
                                            ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)] border-[var(--hv-accent-ink)]'
                                            : 'bg-[var(--hv-pill-bg)] text-[var(--hv-text)] border-[var(--hv-pill-border)]'
                                    )}
                                >
                                    {safeName.charAt(0).toUpperCase() || '?'}
                                </div>
                                <span
                                    className={cn(
                                        'absolute -top-2 -right-1 flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold border',
                                        isFirst
                                            ? 'bg-[#e3fbb0] border-[#1d3a35] text-[#1d3a35]'
                                            : isSecond
                                            ? 'bg-[#7ee8d0] border-[#1d3a35] text-[#1d3a35]'
                                            : 'bg-[var(--hv-pill-bg)] border-[var(--hv-pill-border)] text-[var(--hv-text)]'
                                    )}
                                >
                                    {user.rank}
                                </span>
                            </div>

                            <p className="text-[11px] font-semibold text-[var(--hv-text)] text-center max-w-[90px] truncate leading-none mb-1">
                                {safeName}
                            </p>
                            <p className="text-[10.5px] text-[var(--hv-mute)] mb-2 tabular-nums">
                                {user.xp ?? 0} XP &bull; Lv.{computeLevelFromXp(user.xp ?? 0).level}
                            </p>

                            <div
                                className={cn(
                                    'w-full rounded-t-2xl border-t border-x flex flex-col justify-end items-center pb-2',
                                    isFirst
                                        ? 'h-16 bg-[var(--hv-badge-bg)] border-[var(--hv-badge-border)]'
                                        : isSecond
                                        ? 'h-12 bg-[var(--hv-pill-bg)] border-[var(--hv-pill-border)]'
                                        : 'h-9 bg-[var(--hv-card)] border-[var(--hv-line)]'
                                )}
                            >
                                <Medal
                                    className={cn(
                                        'w-3.5 h-3.5',
                                        isFirst
                                            ? 'text-[var(--hv-accent-warm)]'
                                            : isSecond
                                            ? 'text-[var(--hv-accent-ink)]'
                                            : 'text-[var(--hv-mute)]'
                                    )}
                                    aria-hidden="true"
                                />
                            </div>
                        </motion.div>
                    )
                })}
            </div>

            <div className="space-y-2 mt-4">
                {remaining.map((entry, idx) => {
                    const isMe = entry.user_id === myId
                    const safeName = (entry.display_name && entry.display_name.trim()) || 'Account'
                    return (
                        <div
                            key={entry.user_id}
                            className={cn(
                                'flex items-center justify-between p-3 rounded-2xl border transition-colors',
                                isMe
                                    ? 'bg-[var(--hv-badge-bg)] border-[var(--hv-badge-border)]'
                                    : 'bg-[var(--hv-card)] border-[var(--hv-line)] hover:border-[var(--hv-border-strong)]'
                            )}
                        >
                            <div className="flex items-center space-x-3 min-w-0">
                                <span className="text-xs text-[var(--hv-mute)] font-semibold w-5 text-center shrink-0 tabular-nums">
                                    #{idx + 4}
                                </span>
                                <div className="w-7 h-7 rounded-full bg-[var(--hv-pill-bg)] flex items-center justify-center text-xs font-bold text-[var(--hv-text)] shrink-0">
                                    {safeName.charAt(0).toUpperCase() || '?'}
                                </div>
                                <p className="text-xs font-semibold text-[var(--hv-text)] truncate">
                                    {safeName}
                                    {isMe && (
                                        <span className="text-[var(--hv-accent-ink)] text-[10px] ml-1.5">(You)</span>
                                    )}
                                </p>
                            </div>
                            <div className="flex items-center space-x-2.5 shrink-0">
                                <div className="flex items-center space-x-1">
                                    <Flame className="w-3 h-3 text-[var(--hv-accent-warm)]" aria-hidden="true" />
                                    <span className="text-[11px] text-[var(--hv-mute)] tabular-nums">
                                        {entry.streak ?? 0}
                                    </span>
                                </div>
                                <div className="flex items-center space-x-1 bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] px-2 py-0.5 rounded-full">
                                    <Zap className="w-3 h-3 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                                    <span className="text-[10.5px] font-semibold text-[var(--hv-text)] tabular-nums">
                                        {entry.xp ?? 0}
                                    </span>
                                </div>
                            </div>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}
