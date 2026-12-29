import { cn } from "@/lib/utils"

export function LogoGraphic({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 100 100" className={cn("w-12 h-12", className)} fill="none" xmlns="http://www.w3.org/2000/svg">
            {/* Top Wine Arrow */}
            <path d="M 28 35 C 40 15, 60 15, 72 35" stroke="#2D4B3A" strokeWidth="6" strokeLinecap="round" />
            <polygon points="72,35 80,25 64,25" fill="#2D4B3A" />

            {/* Bottom Ember Arrow */}
            <path d="M 72 65 C 60 85, 40 85, 28 65" stroke="#9A3422" strokeWidth="6" strokeLinecap="round" />
            <polygon points="28,65 20,75 36,75" fill="#9A3422" />

            {/* Center Bar (DeepEmber) */}
            <line x1="20" y1="50" x2="80" y2="50" stroke="#7D2A1B" strokeWidth="4" />

            {/* Left Wine Dumbbell */}
            <rect x="23" y="38" width="10" height="24" rx="3" fill="#2D4B3A" />
            <rect x="18" y="42" width="5" height="16" rx="2" fill="#2D4B3A" />

            {/* Right Ember Dumbbell */}
            <rect x="67" y="38" width="10" height="24" rx="3" fill="#9A3422" />
            <rect x="77" y="42" width="5" height="16" rx="2" fill="#9A3422" />

            {/* Center Pill */}
            <g transform="rotate(22, 50, 50)">
                {/* Wine half */}
                <path d="M 41 32 h 18 v 18 h -18 z" fill="#2D4B3A" />
                <path d="M 41 32 C 41 20 59 20 59 32" fill="#2D4B3A" />

                {/* Ember half */}
                <path d="M 41 50 h 18 v 18 h -18 z" fill="#9A3422" />
                <path d="M 41 68 C 41 80 59 80 59 68" fill="#9A3422" />

                {/* Pill highlight */}
                <path d="M 45 25 Q 48 30 45 35" stroke="#F6F1E5" strokeWidth="2" strokeLinecap="round" opacity="0.75" />
            </g>
        </svg>
    )
}

export function LogoText({ className }: { className?: string }) {
    return (
        <span className={cn("font-black tracking-tight", className)}>
            <span style={{ color: '#2D4B3A' }}>Supp</span>
            <span style={{ color: '#7D2A1B' }}>Sync</span>
        </span>
    )
}

export function LogoFull({ className, textClassName }: { className?: string, textClassName?: string }) {
    return (
        <div className={cn("flex flex-col items-center justify-center", className)}>
            <LogoGraphic className="w-24 h-24 mb-3 drop-shadow-lg" />
            <LogoText className={cn("text-4xl", textClassName)} />
        </div>
    )
}
