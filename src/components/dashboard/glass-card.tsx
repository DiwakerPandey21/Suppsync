'use client'

import { ReactNode } from 'react'
import { motion } from 'framer-motion'

interface GlassCardProps {
    children: ReactNode
    className?: string
    gradient?: 'blue' | 'purple' | 'emerald' | 'amber' | 'rose' | 'cyan' | 'none'
    glow?: boolean
    padding?: boolean
}

const gradients = {
    blue: 'from-blue-500/10 via-blue-500/[0.03] to-transparent',
    purple: 'from-violet-500/10 via-violet-500/[0.03] to-transparent',
    emerald: 'from-emerald-500/10 via-emerald-500/[0.03] to-transparent',
    amber: 'from-amber-500/10 via-amber-500/[0.03] to-transparent',
    rose: 'from-rose-500/10 via-rose-500/[0.03] to-transparent',
    cyan: 'from-cyan-500/10 via-cyan-500/[0.03] to-transparent',
    none: '',
}

const glowColors = {
    blue: 'shadow-lg shadow-blue-950/30 border-blue-500/20',
    purple: 'shadow-lg shadow-violet-950/30 border-violet-500/20',
    emerald: 'shadow-lg shadow-emerald-950/30 border-emerald-500/20',
    amber: 'shadow-lg shadow-amber-950/30 border-amber-500/20',
    rose: 'shadow-lg shadow-rose-950/30 border-rose-500/20',
    cyan: 'shadow-lg shadow-cyan-950/30 border-cyan-500/20',
    none: '',
}

export function GlassCard({
    children,
    className = '',
    gradient = 'none',
    glow = false,
    padding = true,
}: GlassCardProps) {
    return (
        <motion.div
            className={`
                relative overflow-hidden rounded-3xl
                bg-slate-900/70 backdrop-blur-md border border-white/[0.08]
                transition-colors duration-200 hover:border-white/[0.14]
                ${gradient !== 'none' ? `bg-gradient-to-br ${gradients[gradient]}` : ''}
                ${glow ? glowColors[gradient] : ''}
                ${padding ? 'p-6' : ''}
                ${className}
            `}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
        >
            <div className="relative z-10">{children}</div>
        </motion.div>
    )
}
