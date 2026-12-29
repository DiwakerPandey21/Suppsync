'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Trophy, Medal, Flame, Zap, Loader2 } from 'lucide-react'
import { motion } from 'framer-motion'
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
    const [myId, setMyId] = useState<string | null>(null)

    const load = useCallback(async () => {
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

            const merged = new Map<string, LeaderEntry>()

            if (Array.isArray(cacheRes.data)) {
                for (const row of cacheRes.data as LeaderEntry[]) {
                    if (!row?.user_id) continue
                    merged.set(row.user_id, {
                        user_id: row.user_id,
                        display_name: row.display_name || null,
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
                        'SuppSync Member'

                    merged.set(p.id, {
                        user_id: p.id,
                        display_name: resolvedName,
                        xp: Math.max(existing?.xp ?? 0, profileXp),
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
                    display_name: myDisplayName || 'SuppSync Member',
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
        } finally {
            setIsLoading(false)
        }
    }, [supabase])

    useEffect(() => {
        load()
    }, [load])

    if (isLoading) {
        return (
            <div className="flex justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-[#2D4B3A]" />
            </div>
        )
    }

    if (entries.length === 0) {
        return (
            <div className="text-center py-12">
                <Trophy className="w-10 h-10 text-[#4A5D4D] mx-auto mb-3" />
                <p className="text-sm text-[#4A5D4D]">Leaderboard is empty. Start logging to earn XP.</p>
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
            <div className="flex items-center space-x-2 pb-2 border-b border-[#2D4B3A]/12">
                <Trophy className="w-4 h-4 text-[#7D2A1B]" />
                <h3 className="text-sm font-semibold text-[#2D4B3A]">Leaderboard</h3>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-4 items-end justify-center min-h-[150px] px-1">
                {podiumData.map((user) => {
                    const isFirst = user.rank === 1
                    const isSecond = user.rank === 2
                    const safeName = user.display_name || 'Member'

                    return (
                        <motion.div
                            key={user.user_id}
                            className="flex flex-col items-center justify-end h-full relative"
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.25, delay: user.rank * 0.05 }}
                        >
                            <div className="relative mb-2">
                                <div
                                    className={cn(
                                        'w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold shadow-md border-2',
                                        isFirst
                                            ? 'bg-[#2D4B3A] text-[#F6F1E5] border-[#C79672] scale-110'
                                            : isSecond
                                            ? 'bg-[#E4EBE0] text-[#2D4B3A] border-[#445642]'
                                            : 'bg-[#D5DFCE] text-[#1A2E23] border-[#825130]'
                                    )}
                                >
                                    {safeName.charAt(0).toUpperCase() || '?'}
                                </div>
                                <span
                                    className={cn(
                                        'absolute -top-2 -right-1 flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold border',
                                        isFirst
                                            ? 'bg-[#9A3422] border-[#7D2A1B] text-white'
                                            : isSecond
                                            ? 'bg-[#F6F1E5] border-[#2D4B3A]/30 text-[#2D4B3A]'
                                            : 'bg-[#2D4B3A] border-[#20372A] text-[#F6F1E5]'
                                    )}
                                >
                                    {user.rank}
                                </span>
                            </div>

                            <p className="text-[11px] font-semibold text-[#2D4B3A] text-center max-w-[72px] truncate leading-none mb-1">
                                {safeName}
                            </p>
                            <p className="text-[10px] text-[#4A5D4D] mb-2">
                                {user.xp ?? 0} XP &bull; Lv.{computeLevelFromXp(user.xp ?? 0).level}
                            </p>

                            <div
                                className={cn(
                                    'w-full rounded-t-xl border-t border-x flex flex-col justify-end items-center pb-2',
                                    isFirst
                                        ? 'h-16 bg-[#D5DFCE]/50 border-[#2D4B3A]/25'
                                        : isSecond
                                        ? 'h-12 bg-[#E4EBE0] border-[#445642]/25'
                                        : 'h-9 bg-[#EFE2D6] border-[#2D4B3A]/15'
                                )}
                            >
                                <Medal
                                    className={cn(
                                        'w-3.5 h-3.5',
                                        isFirst ? 'text-[#7D2A1B]' : isSecond ? 'text-[#445642]' : 'text-[#2D4B3A]'
                                    )}
                                />
                            </div>
                        </motion.div>
                    )
                })}
            </div>

            <div className="space-y-2 mt-4">
                {remaining.map((entry, idx) => {
                    const isMe = entry.user_id === myId
                    const safeName = entry.display_name || 'Member'
                    return (
                        <div
                            key={entry.user_id}
                            className={cn(
                                'flex items-center justify-between p-3 rounded-xl border transition-colors',
                                isMe
                                    ? 'bg-[#E4EBE0] border-[#445642]/30'
                                    : 'bg-[#F6F1E5] border-[#2D4B3A]/12 hover:border-[#2D4B3A]/25'
                            )}
                        >
                            <div className="flex items-center space-x-3 min-w-0">
                                <span className="text-xs text-[#4A5D4D] font-semibold w-5 text-center shrink-0">
                                    #{idx + 4}
                                </span>
                                <div className="w-7 h-7 rounded-full bg-[#2D4B3A] flex items-center justify-center text-xs font-bold text-[#F6F1E5] shrink-0">
                                    {safeName.charAt(0).toUpperCase() || '?'}
                                </div>
                                <p className="text-xs font-semibold text-[#2D4B3A] truncate">
                                    {safeName}
                                    {isMe && <span className="text-[#445642] text-[10px] ml-1.5">(You)</span>}
                                </p>
                            </div>
                            <div className="flex items-center space-x-2.5 shrink-0">
                                <div className="flex items-center space-x-1">
                                    <Flame className="w-3 h-3 text-[#7D2A1B]" />
                                    <span className="text-[11px] text-[#4A5D4D]">{entry.streak ?? 0}</span>
                                </div>
                                <div className="flex items-center space-x-1 bg-[#EFE2D6] border border-[#2D4B3A]/15 px-2 py-0.5 rounded-lg">
                                    <Zap className="w-3 h-3 text-[#2D4B3A]" />
                                    <span className="text-[10px] font-semibold text-[#2D4B3A]">{entry.xp ?? 0}</span>
                                </div>
                            </div>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}
