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
    blue: 'from-[#E5F9FC]/90 via-[#FBF5EE] to-[#F8ECE1]',
    purple: 'from-[#F3DDD4]/90 via-[#FBF5EE] to-[#E5F9FC]/60',
    emerald: 'from-[#E5F9FC] via-[#FBF5EE] to-[#F3DDD4]/50',
    amber: 'from-[#E7BCAD]/45 via-[#FBF5EE] to-[#F8ECE1]',
    rose: 'from-[#E7BCAD]/55 via-[#F3DDD4]/75 to-[#FBF5EE]',
    cyan: 'from-[#E5F9FC] via-[#E5F9FC]/55 to-[#FBF5EE]',
    none: '',
}

const glowColors = {
    blue: 'shadow-lg shadow-[#1B6B78]/10 border-[#1B6B78]/25',
    purple: 'shadow-lg shadow-[#7B1928]/10 border-[#7B1928]/22',
    emerald: 'shadow-lg shadow-[#1B6B78]/10 border-[#1B6B78]/25',
    amber: 'shadow-lg shadow-[#C84B28]/12 border-[#9E5847]/30',
    rose: 'shadow-lg shadow-[#CF2D20]/12 border-[#A82117]/25',
    cyan: 'shadow-lg shadow-[#1B6B78]/12 border-[#1B6B78]/25',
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
                'relative overflow-hidden rounded-[var(--radius-card)] bg-card/95 text-card-foreground backdrop-blur-md border border-border shadow-[var(--shadow-card)] transition-colors duration-200 hover:border-[#7B1928]/25',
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
