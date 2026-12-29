'use client'

import { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'

interface GlassCardProps {
    children: ReactNode
    className?: string
    gradient?: 'blue' | 'purple' | 'emerald' | 'amber' | 'rose' | 'cyan' | 'none'
    glow?: boolean
    padding?: boolean
}

const gradients = {
    blue: 'bg-gradient-to-br from-[#3cc4b4]/15 via-white/[0.075] to-white/[0.04]',
    purple: 'bg-gradient-to-br from-[#7ee8d0]/12 via-white/[0.075] to-white/[0.04]',
    emerald: 'bg-gradient-to-br from-[#e3fbb0]/15 via-[#3cc4b4]/10 to-white/[0.05]',
    amber: 'bg-gradient-to-br from-[#e3fbb0]/12 via-white/[0.075] to-white/[0.04]',
    rose: 'bg-gradient-to-br from-[#e56b5e]/15 via-white/[0.075] to-white/[0.04]',
    cyan: 'bg-gradient-to-br from-[#8ef0d6]/15 via-[#3cc4b4]/10 to-white/[0.04]',
    none: '',
}

const glowColors = {
    blue: 'border-[#7ee8d0]/30',
    purple: 'border-white/22',
    emerald: 'border-[#e3fbb0]/30',
    amber: 'border-[#e3fbb0]/28',
    rose: 'border-[#ffd0ca]/30',
    cyan: 'border-[#8ef0d6]/30',
    none: '',
}

export function GlassCard({
    children,
    className = '',
    gradient = 'none',
    glow = false,
    padding = true,
}: GlassCardProps) {
    const shouldReduceMotion = useReducedMotion()

    return (
        <motion.div
            className={cn(
                'relative overflow-hidden rounded-[var(--radius-card)] bg-white/[0.075] text-white border border-white/14 shadow-[var(--shadow-card)] transition-colors duration-200 hover:border-white/24',
                gradient !== 'none' && gradients[gradient],
                glow && glowColors[gradient],
                padding && 'p-6',
                className
            )}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.2, ease: 'easeOut' }}
        >
            <div className="relative z-10">{children}</div>
        </motion.div>
    )
}
