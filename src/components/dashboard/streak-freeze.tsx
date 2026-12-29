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
                .maybeSingle()

            const remaining = profile?.streak_freezes ?? 2
            const usedDates = Array.isArray(profile?.freeze_used_dates) ? profile.freeze_used_dates : []

            if (remaining > 0) {
                const { error } = await supabase
                    .from('profiles')
                    .update({
                        streak_freezes: remaining - 1,
                        freeze_used_dates: [...usedDates, today],
                    })
                    .eq('id', userId)

                if (!error) {
                    setFreezeCount(remaining - 1)
                    setUsed(true)
                }
            }
        } catch (err) {
            console.error('Failed to apply streak freeze:', err)
        } finally {
            setIsUsing(false)
        }
    }

    if (used) {
        return (
            <div className="w-full">
                <div className="bg-[#E4EBE0] border border-[#445642]/25 rounded-2xl p-4 text-center">
                    <Snowflake className="w-7 h-7 text-[#445642] mx-auto mb-2" />
                    <p className="text-sm font-bold text-[#2D4B3A]">Streak Frozen</p>
                    <p className="text-xs text-[#4A5D4D] mt-1">Your {currentStreak}-day streak is protected for today.</p>
                </div>
            </div>
        )
    }

    if (currentStreak < 3) return null

    return (
        <div className="w-full">
            <div className="bg-[#D5DFCE]/35 border border-[#825130]/35 rounded-2xl p-4">
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center space-x-2.5 min-w-0">
                        <Shield className="w-5 h-5 text-[#2D4B3A] shrink-0" />
                        <div className="min-w-0">
                            <p className="text-xs font-bold text-[#2D4B3A]">Streak Protection</p>
                            <p className="text-[11px] text-[#4A5D4D]">{freezeCount} freeze{freezeCount !== 1 ? 's' : ''} available</p>
                        </div>
                    </div>
                    <Button
                        size="sm"
                        variant="outline"
                        className="border-[#2D4B3A]/45 bg-[#FCF9F2] text-[#2D4B3A] h-8 text-xs hover:bg-[#2D4B3A] hover:text-[#F6F1E5] shrink-0"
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
