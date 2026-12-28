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
    return (
        <motion.div
            className={`
                relative overflow-hidden rounded-3xl
                bg-[#FBF5EE]/95 text-[#7B1928] backdrop-blur-md border border-[#7B1928]/14
                shadow-[0_6px_24px_rgba(123,25,40,0.06)]
                transition-colors duration-200 hover:border-[#7B1928]/25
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
