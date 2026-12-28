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
        <div className="bg-slate-900/70 border border-white/[0.08] rounded-3xl p-6 flex flex-col items-center justify-center">
            <div className="relative flex items-center justify-center">
                <div className="absolute w-[164px] h-[164px] rounded-full border border-white/[0.04] bg-slate-950/40 pointer-events-none" />

                <div className="absolute flex flex-col items-center justify-center">
                    <motion.span
                        className={`text-4xl font-black tracking-tight ${isPerfect ? 'text-emerald-400' : 'text-white'}`}
                        key={completed}
                        initial={{ scale: 1.08, opacity: 0.7 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.2 }}
                    >
                        {Math.round(percentage)}%
                    </motion.span>
                    <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mt-1">
                        {completed} of {total} Taken
                    </span>
                </div>

                <svg className="transform -rotate-90 w-44 h-44">
                    <defs>
                        <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor={isPerfect ? '#10b981' : '#3b82f6'} />
                            <stop offset="100%" stopColor={isPerfect ? '#34d399' : '#6366f1'} />
                        </linearGradient>
                    </defs>
                    <circle
                        className="text-white/[0.06]"
                        strokeWidth="8"
                        stroke="currentColor"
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
