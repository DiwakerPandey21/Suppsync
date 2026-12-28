'use client'

import { useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Shield, Snowflake } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function StreakFreeze({ currentStreak, userId }: { currentStreak: number; userId: string }) {
    const supabase = createClient()
    const [freezeCount, setFreezeCount] = useState(2)
    const [isUsing, setIsUsing] = useState(false)
    const [used, setUsed] = useState(false)

    const useFreeze = async () => {
        if (freezeCount <= 0 || !userId) return
        setIsUsing(true)

        try {
            const today = new Date().toLocaleDateString('en-CA')

            const { data: profile } = await supabase
                .from('profiles')
                .select('streak_freezes, freeze_used_dates')
                .eq('id', userId)
                .single()

            const remaining = profile?.streak_freezes ?? 2
            const usedDates = profile?.freeze_used_dates ?? []

            if (remaining > 0) {
                await supabase
                    .from('profiles')
                    .update({
                        streak_freezes: remaining - 1,
                        freeze_used_dates: [...usedDates, today],
                    })
                    .eq('id', userId)

                setFreezeCount(remaining - 1)
                setUsed(true)
            }
        } finally {
            setIsUsing(false)
        }
    }

    if (used) {
        return (
            <div className="w-full">
                <div className="bg-cyan-500/10 border border-cyan-500/20 rounded-2xl p-4 text-center">
                    <Snowflake className="w-7 h-7 text-cyan-400 mx-auto mb-2" />
                    <p className="text-sm font-bold text-white">Streak Frozen</p>
                    <p className="text-xs text-slate-400 mt-1">Your {currentStreak}-day streak is protected for today.</p>
                </div>
            </div>
        )
    }

    if (currentStreak < 3) return null

    return (
        <div className="w-full">
            <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-4">
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center space-x-2.5">
                        <Shield className="w-5 h-5 text-amber-400 shrink-0" />
                        <div>
                            <p className="text-xs font-bold text-white">Streak Protection</p>
                            <p className="text-[11px] text-slate-400">{freezeCount} freeze{freezeCount !== 1 ? 's' : ''} available</p>
                        </div>
                    </div>
                    <Button
                        size="sm"
                        variant="outline"
                        className="border-amber-500/30 text-amber-400 h-8 text-xs hover:bg-amber-500/10"
                        onClick={useFreeze}
                        disabled={isUsing || freezeCount <= 0}
                    >
                        <Snowflake className="w-3 h-3 mr-1" /> Use Freeze
                    </Button>
                </div>
            </div>
        </div>
    )
}
