'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import { motion } from 'framer-motion'
import { Zap, Star } from 'lucide-react'
import { GlassCard } from './glass-card'

const XP_PER_LEVEL = 200

function getLevelTitle(level: number): string {
    if (level <= 2) return 'Starter'
    if (level <= 5) return 'Consistent'
    if (level <= 10) return 'Dedicated'
    if (level <= 15) return 'Disciplined'
    if (level <= 20) return 'Veteran'
    return 'Elite'
}

function getLevelColor(level: number): string {
    if (level <= 2) return 'from-slate-500 to-slate-400'
    if (level <= 5) return 'from-emerald-500 to-teal-400'
    if (level <= 10) return 'from-blue-500 to-cyan-400'
    if (level <= 15) return 'from-violet-500 to-indigo-400'
    if (level <= 20) return 'from-amber-500 to-yellow-400'
    return 'from-rose-500 to-orange-400'
}

export function XpBar() {
    const [xp, setXp] = useState(0)
    const [level, setLevel] = useState(1)
    const [showGain, setShowGain] = useState(false)
    const [gainAmount, setGainAmount] = useState(0)

    useEffect(() => {
        const supabase = createClient()
        let active = true

        async function loadXp() {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user || !active) return

            const { data: profile } = await supabase
                .from('profiles')
                .select('xp, level')
                .eq('id', user.id)
                .maybeSingle()

            if (profile && active) {
                setXp(profile.xp || 0)
                setLevel(profile.level || 1)
            }
        }

        loadXp()

        const handler = (event: Event) => {
            const customEvent = event as CustomEvent<{ amount?: number }>
            const gained = customEvent.detail?.amount || 0
            setGainAmount(gained)
            setShowGain(true)
            setTimeout(() => setShowGain(false), 2000)
            loadXp()
        }

        window.addEventListener('xp-gained', handler)
        return () => {
            active = false
            window.removeEventListener('xp-gained', handler)
        }
    }, [])

    const xpInCurrentLevel = xp % XP_PER_LEVEL
    const progress = (xpInCurrentLevel / XP_PER_LEVEL) * 100

    return (
        <div className="w-full">
            <GlassCard padding={false} className="p-5">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-3">
                        <div className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${getLevelColor(level)} flex items-center justify-center border border-white/[0.1]`}>
                            <Star className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <p className="text-sm font-bold text-white leading-none mb-1">Level {level}</p>
                            <span className="text-[11px] uppercase font-semibold tracking-wider text-slate-400 bg-white/[0.04] border border-white/[0.06] px-2 py-0.5 rounded-md">
                                {getLevelTitle(level)}
                            </span>
                        </div>
                    </div>
                    <div className="flex items-center space-x-1.5 relative bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-2xl">
                        <Zap className="w-4 h-4 text-amber-400 fill-amber-400" />
                        <span className="text-xs font-bold text-amber-300">{xp} XP</span>

                        {showGain && (
                            <motion.span
                                className="absolute -top-7 right-2 text-xs font-bold text-emerald-400"
                                initial={{ opacity: 1, y: 5 }}
                                animate={{ opacity: 0, y: -25 }}
                                transition={{ duration: 0.8 }}
                            >
                                +{gainAmount} XP
                            </motion.span>
                        )}
                    </div>
                </div>

                <div className="relative h-2.5 bg-slate-950/80 border border-white/[0.06] rounded-full overflow-hidden">
                    <motion.div
                        className={`h-full rounded-full bg-gradient-to-r ${getLevelColor(level)}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 0.4, ease: 'easeOut' }}
                    />
                </div>
                <div className="flex justify-between items-center mt-2">
                    <p className="text-[11px] font-medium text-slate-500">Level Progress</p>
                    <p className="text-[11px] font-medium text-slate-400">{xpInCurrentLevel} / {XP_PER_LEVEL} XP</p>
                </div>
            </GlassCard>
        </div>
    )
}

export async function awardXp(amount: number) {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: profile } = await supabase
        .from('profiles')
        .select('xp, level')
        .eq('id', user.id)
        .maybeSingle()

    if (!profile) return

    const newXp = (profile.xp || 0) + amount
    const newLevel = Math.floor(newXp / XP_PER_LEVEL) + 1

    await supabase
        .from('profiles')
        .update({ xp: newXp, level: newLevel })
        .eq('id', user.id)

    window.dispatchEvent(new CustomEvent('xp-gained', { detail: { amount } }))
}
