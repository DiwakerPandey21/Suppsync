'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Trophy, Medal, Flame, Zap, Loader2 } from 'lucide-react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'

type LeaderEntry = {
    user_id: string
    display_name: string
    xp: number
    streak: number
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
            if (user) setMyId(user.id)

            const { data } = await supabase
                .from('leaderboard_cache')
                .select('*')
                .order('xp', { ascending: false })
                .limit(10)

            setEntries((data as LeaderEntry[]) || [])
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
                <Loader2 className="w-6 h-6 animate-spin text-slate-500" />
            </div>
        )
    }

    if (entries.length === 0) {
        return (
            <div className="text-center py-12">
                <Trophy className="w-10 h-10 text-slate-700 mx-auto mb-3" />
                <p className="text-sm text-slate-500">Leaderboard is empty. Start logging to earn XP.</p>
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
            <div className="flex items-center space-x-2 pb-2 border-b border-white/[0.06]">
                <Trophy className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-semibold text-white">Leaderboard</h3>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-4 items-end justify-center min-h-[150px] px-1">
                {podiumData.map((user) => {
                    const isFirst = user.rank === 1
                    const isSecond = user.rank === 2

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
                                        'w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold text-white shadow-lg border-2',
                                        isFirst
                                            ? 'bg-gradient-to-br from-amber-400 to-yellow-600 border-yellow-400 scale-110'
                                            : isSecond
                                            ? 'bg-gradient-to-br from-slate-400 to-slate-600 border-slate-300'
                                            : 'bg-gradient-to-br from-amber-600 to-amber-800 border-amber-500'
                                    )}
                                >
                                    {user.display_name?.charAt(0).toUpperCase() || '?'}
                                </div>
                                <span
                                    className={cn(
                                        'absolute -top-2 -right-1 flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold border',
                                        isFirst
                                            ? 'bg-yellow-400 border-yellow-300 text-black'
                                            : isSecond
                                            ? 'bg-slate-300 border-slate-200 text-black'
                                            : 'bg-amber-600 border-amber-500 text-white'
                                    )}
                                >
                                    {user.rank}
                                </span>
                            </div>

                            <p className="text-[11px] font-semibold text-white text-center max-w-[72px] truncate leading-none mb-1">
                                {user.display_name}
                            </p>
                            <p className="text-[10px] text-slate-400 mb-2">{user.xp} XP</p>

                            <div
                                className={cn(
                                    'w-full rounded-t-xl border-t border-x flex flex-col justify-end items-center pb-2',
                                    isFirst
                                        ? 'h-16 bg-yellow-500/10 border-yellow-500/20'
                                        : isSecond
                                        ? 'h-12 bg-slate-400/5 border-slate-400/15'
                                        : 'h-9 bg-amber-700/5 border-amber-700/15'
                                )}
                            >
                                <Medal
                                    className={cn(
                                        'w-3.5 h-3.5',
                                        isFirst ? 'text-yellow-400' : isSecond ? 'text-slate-400' : 'text-amber-600'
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
                    return (
                        <div
                            key={entry.user_id}
                            className={cn(
                                'flex items-center justify-between p-3 rounded-xl border transition-colors',
                                isMe
                                    ? 'bg-blue-500/10 border-blue-500/25'
                                    : 'bg-slate-900/60 border-white/[0.06] hover:border-white/15'
                            )}
                        >
                            <div className="flex items-center space-x-3">
                                <span className="text-xs text-slate-500 font-semibold w-5 text-center">#{idx + 4}</span>
                                <div className="w-7 h-7 rounded-full bg-slate-800 border border-white/[0.08] flex items-center justify-center text-xs font-bold text-white">
                                    {entry.display_name?.charAt(0).toUpperCase() || '?'}
                                </div>
                                <p className="text-xs font-semibold text-white">
                                    {entry.display_name || 'Member'}
                                    {isMe && <span className="text-blue-400 text-[10px] ml-1.5">(You)</span>}
                                </p>
                            </div>
                            <div className="flex items-center space-x-2.5">
                                <div className="flex items-center space-x-1">
                                    <Flame className="w-3 h-3 text-orange-400" />
                                    <span className="text-[11px] text-slate-400">{entry.streak}</span>
                                </div>
                                <div className="flex items-center space-x-1 bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 rounded-lg">
                                    <Zap className="w-3 h-3 text-yellow-400" />
                                    <span className="text-[10px] font-semibold text-yellow-400">{entry.xp}</span>
                                </div>
                            </div>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}
