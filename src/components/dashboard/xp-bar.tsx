'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import {
    XP_PER_LEVEL,
    computeLevelFromXp,
    syncUserStatsToProfileAndLeaderboard,
} from '@/lib/stats-helpers'
import { motion } from 'framer-motion'
import { Zap, Star } from 'lucide-react'
import { GlassCard } from './glass-card'

function getLevelGradient(level: number): string {
    if (level <= 2) return 'from-[#3cc4b4] to-[#7ee8d0]'
    if (level <= 5) return 'from-[#3cc4b4] to-[#8ef0d6]'
    if (level <= 10) return 'from-[#7ee8d0] to-[#e3fbb0]'
    return 'from-[#e3fbb0] via-[#8ef0d6] to-[#3cc4b4]'
}

export function XpBar() {
    const [xp, setXp] = useState(0)
    const [showGain, setShowGain] = useState(false)
    const [gainAmount, setGainAmount] = useState(0)

    useEffect(() => {
        const supabase = createClient()
        let active = true

        async function loadXp() {
            try {
                const { data: { user } } = await supabase.auth.getUser()
                if (!user || !active) return

                const { data: profile } = await supabase
                    .from('profiles')
                    .select('xp, level')
                    .eq('id', user.id)
                    .maybeSingle()

                if (profile && active) {
                    const computed = computeLevelFromXp(Number(profile.xp) || 0)
                    setXp(computed.xp)

                    if (Number(profile.level) !== computed.level) {
                        void syncUserStatsToProfileAndLeaderboard(supabase, user.id, {
                            xp: computed.xp,
                        })
                    }
                }
            } catch (err) {
                console.error('Failed to load XP:', err)
            }
        }

        void loadXp()

        const handler = (event: Event) => {
            const customEvent = event as CustomEvent<{ amount?: number }>
            const gained = customEvent.detail?.amount || 0
            setGainAmount(gained)
            setShowGain(true)
            setTimeout(() => setShowGain(false), 2000)
            void loadXp()
        }

        window.addEventListener('xp-gained', handler)
        return () => {
            active = false
            window.removeEventListener('xp-gained', handler)
        }
    }, [])

    const levelSummary = computeLevelFromXp(xp)

    return (
        <div className="w-full">
            <GlassCard padding={false} className="p-5">
                <div className="flex items-center justify-between mb-4 gap-2">
                    <div className="flex items-center space-x-3 min-w-0">
                        <div className={`w-10 h-10 rounded-full bg-gradient-to-br ${getLevelGradient(levelSummary.level)} flex items-center justify-center shrink-0 text-[#1d3a35]`}>
                            <Star className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-sm font-semibold text-[var(--hv-text)] leading-none mb-1.5 tabular-nums">Level {levelSummary.level}</p>
                            <span className="text-[11px] font-semibold text-[#1d3a35] bg-[#8ef0d6] px-2 py-0.5 rounded-full inline-block">
                                {levelSummary.title}
                            </span>
                        </div>
                    </div>
                    <div className="flex items-center space-x-1.5 relative bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] px-3 py-1.5 rounded-full shrink-0">
                        <Zap className="w-3.5 h-3.5 text-[var(--hv-accent-warm)] fill-current" />
                        <span className="text-xs font-bold text-[var(--hv-text)] tabular-nums">{levelSummary.xp} XP</span>

                        {showGain && (
                            <motion.span
                                className="absolute -top-7 right-2 text-xs font-bold text-[var(--hv-accent-warm)] tabular-nums"
                                initial={{ opacity: 1, y: 5 }}
                                animate={{ opacity: 0, y: -25 }}
                                transition={{ duration: 0.8 }}
                            >
                                +{gainAmount} XP
                            </motion.span>
                        )}
                    </div>
                </div>

                <div className="relative h-2.5 bg-[var(--hv-track)] border border-[var(--hv-line)] rounded-full overflow-hidden">
                    <motion.div
                        className={`h-full rounded-full bg-gradient-to-r ${getLevelGradient(levelSummary.level)}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${levelSummary.progressPct}%` }}
                        transition={{ duration: 0.4, ease: 'easeOut' }}
                    />
                </div>
                <div className="flex justify-between items-center mt-2">
                    <p className="text-[11px] font-medium text-[var(--hv-mute)]">Level Progress</p>
                    <p className="text-[11px] font-medium text-[var(--hv-mute)] tabular-nums">{levelSummary.xpInLevel} / {XP_PER_LEVEL} XP</p>
                </div>
            </GlassCard>
        </div>
    )
}

export async function awardXp(amount: number) {
    try {
        const supabase = createClient()
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return

        const { data: profile } = await supabase
            .from('profiles')
            .select('xp, level')
            .eq('id', user.id)
            .maybeSingle()

        const currentXp = Number(profile?.xp) || 0
        const nextXp = Math.max(0, currentXp + amount)
        const computed = computeLevelFromXp(nextXp)

        await supabase
            .from('profiles')
            .update({ xp: computed.xp, level: computed.level })
            .eq('id', user.id)

        await syncUserStatsToProfileAndLeaderboard(supabase, user.id, {
            xp: computed.xp,
        })

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('xp-gained', { detail: { amount } }))
        }
    } catch (err) {
        console.error('Failed to award XP:', err)
    }
}
