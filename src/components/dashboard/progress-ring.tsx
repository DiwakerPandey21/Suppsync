import { motion } from 'framer-motion'

interface ProgressRingProps {
    completed: number
    total: number
}

export function ProgressRing({ completed, total }: ProgressRingProps) {
    const percentage = total > 0 ? (completed / total) * 100 : 0
    const radius = 64
    const circumference = 2 * Math.PI * radius
    const strokeDashoffset = circumference - (percentage / 100) * circumference
    const isPerfect = total > 0 && percentage === 100

    return (
        <div className="bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-[28px] p-6 flex flex-col items-center justify-center">
            <div className="relative flex items-center justify-center">
                <div className="absolute w-[164px] h-[164px] rounded-full border border-[var(--hv-line)] bg-[var(--hv-pill-bg)] pointer-events-none" />

                <div className="absolute flex flex-col items-center justify-center">
                    <motion.span
                        className={`font-display text-4xl font-semibold tracking-tight tabular-nums ${isPerfect ? 'text-[var(--hv-accent-warm)]' : 'text-[var(--hv-text)]'}`}
                        key={completed}
                        initial={{ scale: 1.08, opacity: 0.7 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.2 }}
                    >
                        {Math.round(percentage)}%
                    </motion.span>
                    <span className="text-[11px] text-[var(--hv-mute)] font-medium mt-1 tabular-nums">
                        {completed} of {total} Taken
                    </span>
                </div>

                <svg className="transform -rotate-90 w-44 h-44" aria-hidden="true">
                    <defs>
                        <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#3cc4b4" />
                            <stop offset="55%" stopColor="#8ef0d6" />
                            <stop offset="100%" stopColor="#e3fbb0" />
                        </linearGradient>
                    </defs>
                    <circle
                        stroke="var(--hv-track)"
                        strokeWidth="8"
                        fill="transparent"
                        r={radius}
                        cx="88"
                        cy="88"
                    />
                    <motion.circle
                        strokeWidth="8"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        strokeLinecap="round"
                        stroke="url(#ringGradient)"
                        fill="transparent"
                        r={radius}
                        cx="88"
                        cy="88"
                        initial={{ strokeDashoffset: circumference }}
                        animate={{ strokeDashoffset }}
                        transition={{ duration: 0.45, ease: 'easeOut' }}
                    />
                </svg>
            </div>
        </div>
    )
}
