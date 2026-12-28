'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Trophy, Medal, Flame, Zap, Loader2 } from 'lucide-react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'

type LeaderEntry = {
    user_id: string
    display_name: string | null
    xp: number | null
    streak: number | null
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

            setEntries(Array.isArray(data) ? (data as LeaderEntry[]) : [])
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
                <Loader2 className="w-6 h-6 animate-spin text-[#7B1928]" />
            </div>
        )
    }

    if (entries.length === 0) {
        return (
            <div className="text-center py-12">
                <Trophy className="w-10 h-10 text-[#8B313C] mx-auto mb-3" />
                <p className="text-sm text-[#8B313C]">Leaderboard is empty. Start logging to earn XP.</p>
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
            <div className="flex items-center space-x-2 pb-2 border-b border-[#7B1928]/12">
                <Trophy className="w-4 h-4 text-[#A82117]" />
                <h3 className="text-sm font-semibold text-[#7B1928]">Leaderboard</h3>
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
                                            ? 'bg-[#7B1928] text-[#F8ECE1] border-[#E6623D] scale-110'
                                            : isSecond
                                            ? 'bg-[#E5F9FC] text-[#7B1928] border-[#1B6B78]'
                                            : 'bg-[#E7BCAD] text-[#3D0B13] border-[#9E5847]'
                                    )}
                                >
                                    {safeName.charAt(0).toUpperCase() || '?'}
                                </div>
                                <span
                                    className={cn(
                                        'absolute -top-2 -right-1 flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold border',
                                        isFirst
                                            ? 'bg-[#CF2D20] border-[#A82117] text-white'
                                            : isSecond
                                            ? 'bg-[#F8ECE1] border-[#7B1928]/30 text-[#7B1928]'
                                            : 'bg-[#7B1928] border-[#54101B] text-[#F8ECE1]'
                                    )}
                                >
                                    {user.rank}
                                </span>
                            </div>

                            <p className="text-[11px] font-semibold text-[#7B1928] text-center max-w-[72px] truncate leading-none mb-1">
                                {safeName}
                            </p>
                            <p className="text-[10px] text-[#8B313C] mb-2">{user.xp ?? 0} XP</p>

                            <div
                                className={cn(
                                    'w-full rounded-t-xl border-t border-x flex flex-col justify-end items-center pb-2',
                                    isFirst
                                        ? 'h-16 bg-[#E7BCAD]/50 border-[#7B1928]/25'
                                        : isSecond
                                        ? 'h-12 bg-[#E5F9FC] border-[#1B6B78]/25'
                                        : 'h-9 bg-[#F3DDD4] border-[#7B1928]/15'
                                )}
                            >
                                <Medal
                                    className={cn(
                                        'w-3.5 h-3.5',
                                        isFirst ? 'text-[#A82117]' : isSecond ? 'text-[#1B6B78]' : 'text-[#7B1928]'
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
                                    ? 'bg-[#E5F9FC] border-[#1B6B78]/30'
                                    : 'bg-[#F8ECE1] border-[#7B1928]/12 hover:border-[#7B1928]/25'
                            )}
                        >
                            <div className="flex items-center space-x-3 min-w-0">
                                <span className="text-xs text-[#8B313C] font-semibold w-5 text-center shrink-0">
                                    #{idx + 4}
                                </span>
                                <div className="w-7 h-7 rounded-full bg-[#7B1928] flex items-center justify-center text-xs font-bold text-[#F8ECE1] shrink-0">
                                    {safeName.charAt(0).toUpperCase() || '?'}
                                </div>
                                <p className="text-xs font-semibold text-[#7B1928] truncate">
                                    {safeName}
                                    {isMe && <span className="text-[#1B6B78] text-[10px] ml-1.5">(You)</span>}
                                </p>
                            </div>
                            <div className="flex items-center space-x-2.5 shrink-0">
                                <div className="flex items-center space-x-1">
                                    <Flame className="w-3 h-3 text-[#A82117]" />
                                    <span className="text-[11px] text-[#8B313C]">{entry.streak ?? 0}</span>
                                </div>
                                <div className="flex items-center space-x-1 bg-[#F3DDD4] border border-[#7B1928]/15 px-2 py-0.5 rounded-lg">
                                    <Zap className="w-3 h-3 text-[#7B1928]" />
                                    <span className="text-[10px] font-semibold text-[#7B1928]">{entry.xp ?? 0}</span>
                                </div>
                            </div>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}
