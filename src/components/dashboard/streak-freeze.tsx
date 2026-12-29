'use client'

import { useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { getLocalDateString } from '@/lib/stats-helpers'
import { Shield, Snowflake } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useHavenShell } from '@/components/haven/haven-shell-context'

export function StreakFreeze({ currentStreak, userId }: { currentStreak: number; userId: string }) {
    const supabase = createClient()
    const { showToast } = useHavenShell()
    const [freezeCount, setFreezeCount] = useState(2)
    const [isUsing, setIsUsing] = useState(false)
    const [used, setUsed] = useState(false)

    const useFreeze = async () => {
        if (freezeCount <= 0 || !userId) return
        setIsUsing(true)

        try {
            const today = getLocalDateString()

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
                    showToast('Streak freeze activated for today')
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
                <div className="bg-[var(--hv-badge-bg)] border border-[var(--hv-badge-border)] rounded-[24px] p-4 text-center">
                    <Snowflake className="w-6 h-6 text-[var(--hv-accent-ink)] mx-auto mb-2" />
                    <p className="text-sm font-semibold text-[var(--hv-text)]">Streak Frozen</p>
                    <p className="text-xs text-[var(--hv-mute)] mt-1">Your {currentStreak}-day streak is protected for today.</p>
                </div>
            </div>
        )
    }

    if (currentStreak < 3) return null

    return (
        <div className="w-full">
            <div className="bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-[24px] p-4">
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center space-x-2.5 min-w-0">
                        <Shield className="w-5 h-5 text-[var(--hv-accent-ink)] shrink-0" />
                        <div className="min-w-0">
                            <p className="text-xs font-semibold text-[var(--hv-text)]">Streak Protection</p>
                            <p className="text-[11px] text-[var(--hv-mute)] tabular-nums">{freezeCount} freeze{freezeCount !== 1 ? 's' : ''} available</p>
                        </div>
                    </div>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs shrink-0"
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
