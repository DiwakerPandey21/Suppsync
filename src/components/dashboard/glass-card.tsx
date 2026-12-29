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
    blue: 'from-[#E4EBE0]/90 via-[#FCF9F2] to-[#F6F1E5]',
    purple: 'from-[#EFE2D6]/90 via-[#FCF9F2] to-[#E4EBE0]/60',
    emerald: 'from-[#E4EBE0] via-[#FCF9F2] to-[#EFE2D6]/50',
    amber: 'from-[#D5DFCE]/45 via-[#FCF9F2] to-[#F6F1E5]',
    rose: 'from-[#D5DFCE]/55 via-[#EFE2D6]/75 to-[#FCF9F2]',
    cyan: 'from-[#E4EBE0] via-[#E4EBE0]/55 to-[#FCF9F2]',
    none: '',
}

const glowColors = {
    blue: 'shadow-lg shadow-[#445642]/10 border-[#445642]/25',
    purple: 'shadow-lg shadow-[#2D4B3A]/10 border-[#2D4B3A]/22',
    emerald: 'shadow-lg shadow-[#445642]/10 border-[#445642]/25',
    amber: 'shadow-lg shadow-[#925C37]/12 border-[#825130]/30',
    rose: 'shadow-lg shadow-[#9A3422]/12 border-[#7D2A1B]/25',
    cyan: 'shadow-lg shadow-[#445642]/12 border-[#445642]/25',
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
                'relative overflow-hidden rounded-[var(--radius-card)] bg-card/95 text-card-foreground backdrop-blur-md border border-border shadow-[var(--shadow-card)] transition-colors duration-200 hover:border-[#2D4B3A]/25',
                gradient !== 'none' && `bg-gradient-to-br ${gradients[gradient]}`,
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
