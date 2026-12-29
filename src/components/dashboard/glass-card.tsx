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
    blue: 'bg-gradient-to-br from-[#3cc4b4]/14 via-[var(--hv-card)] to-[var(--hv-card)]',
    purple: 'bg-gradient-to-br from-[#7ee8d0]/12 via-[var(--hv-card)] to-[var(--hv-card)]',
    emerald: 'bg-gradient-to-br from-[#e3fbb0]/14 via-[#3cc4b4]/10 to-[var(--hv-card)]',
    amber: 'bg-gradient-to-br from-[#e3fbb0]/12 via-[var(--hv-card)] to-[var(--hv-card)]',
    rose: 'bg-gradient-to-br from-[#e56b5e]/14 via-[var(--hv-card)] to-[var(--hv-card)]',
    cyan: 'bg-gradient-to-br from-[#8ef0d6]/14 via-[#3cc4b4]/10 to-[var(--hv-card)]',
    none: '',
}

const glowColors = {
    blue: 'border-[var(--hv-badge-border)]',
    purple: 'border-[var(--hv-border-strong)]',
    emerald: 'border-[var(--hv-warm-border)]',
    amber: 'border-[var(--hv-warm-border)]',
    rose: 'border-[var(--hv-destructive-border)]',
    cyan: 'border-[var(--hv-badge-border)]',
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
                'relative overflow-hidden rounded-[var(--radius-card)] bg-[var(--hv-card)] text-[var(--hv-text)] border border-[var(--hv-line)] shadow-[var(--shadow-card)] transition-colors duration-200 hover:border-[var(--hv-border-strong)]',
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
