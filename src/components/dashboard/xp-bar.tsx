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
    if (level <= 2) return 'from-[#8B313C] to-[#7B1928]'
    if (level <= 5) return 'from-[#1B6B78] to-[#2B8A99]'
    if (level <= 10) return 'from-[#A82117] to-[#C84B28]'
    if (level <= 15) return 'from-[#A82117] to-[#CF2D20]'
    if (level <= 20) return 'from-[#7B1928] to-[#A82117]'
    return 'from-[#7B1928] to-[#3D0B13]'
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
            try {
                const { data: { user } } = await supabase.auth.getUser()
                if (!user || !active) return

                const { data: profile } = await supabase
                    .from('profiles')
                    .select('xp, level')
                    .eq('id', user.id)
                    .maybeSingle()

                if (profile && active) {
                    setXp(Number(profile.xp) || 0)
                    setLevel(Number(profile.level) || 1)
                }
            } catch (err) {
                console.error('Failed to load XP:', err)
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
                <div className="flex items-center justify-between mb-4 gap-2">
                    <div className="flex items-center space-x-3 min-w-0">
                        <div className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${getLevelColor(level)} flex items-center justify-center border border-[#7B1928]/20 shrink-0`}>
                            <Star className="w-5 h-5 text-[#F8ECE1]" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-sm font-bold text-[#7B1928] leading-none mb-1">Level {level}</p>
                            <span className="text-[11px] uppercase font-semibold tracking-wider text-[#7B1928] bg-[#F3DDD4] border border-[#7B1928]/15 px-2 py-0.5 rounded-md inline-block">
                                {getLevelTitle(level)}
                            </span>
                        </div>
                    </div>
                    <div className="flex items-center space-x-1.5 relative bg-[#E7BCAD]/55 border border-[#7B1928]/20 px-3 py-1.5 rounded-2xl shrink-0">
                        <Zap className="w-4 h-4 text-[#A82117] fill-[#A82117]" />
                        <span className="text-xs font-bold text-[#3D0B13]">{xp} XP</span>

                        {showGain && (
                            <motion.span
                                className="absolute -top-7 right-2 text-xs font-bold text-[#1B6B78]"
                                initial={{ opacity: 1, y: 5 }}
                                animate={{ opacity: 0, y: -25 }}
                                transition={{ duration: 0.8 }}
                            >
                                +{gainAmount} XP
                            </motion.span>
                        )}
                    </div>
                </div>

                <div className="relative h-2.5 bg-[#F3DDD4] border border-[#7B1928]/15 rounded-full overflow-hidden">
                    <motion.div
                        className={`h-full rounded-full bg-gradient-to-r ${getLevelColor(level)}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 0.4, ease: 'easeOut' }}
                    />
                </div>
                <div className="flex justify-between items-center mt-2">
                    <p className="text-[11px] font-medium text-[#8B313C]">Level Progress</p>
                    <p className="text-[11px] font-medium text-[#8B313C]">{xpInCurrentLevel} / {XP_PER_LEVEL} XP</p>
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

        if (!profile) return

        const newXp = (Number(profile.xp) || 0) + amount
        const newLevel = Math.floor(newXp / XP_PER_LEVEL) + 1

        await supabase
            .from('profiles')
            .update({ xp: newXp, level: newLevel })
            .eq('id', user.id)

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('xp-gained', { detail: { amount } }))
        }
    } catch (err) {
        console.error('Failed to award XP:', err)
    }
}
