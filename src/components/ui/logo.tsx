import { cn } from "@/lib/utils"

export function LogoGraphic({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 100 100" className={cn("w-12 h-12", className)} fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <defs>
                <linearGradient id="suppsync-mint" x1="0" y1="1" x2="1" y2="0">
                    <stop offset="0" stopColor="#3cc4b4" />
                    <stop offset="0.55" stopColor="#8ef0d6" />
                    <stop offset="1" stopColor="#e3fbb0" />
                </linearGradient>
            </defs>
            {/* Top Mint Arrow */}
            <path d="M 28 35 C 40 15, 60 15, 72 35" stroke="url(#suppsync-mint)" strokeWidth="6" strokeLinecap="round" />
            <polygon points="72,35 80,25 64,25" fill="#e3fbb0" />

            {/* Bottom White Arrow */}
            <path d="M 72 65 C 60 85, 40 85, 28 65" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" />
            <polygon points="28,65 20,75 36,75" fill="#ffffff" />

            {/* Center Bar */}
            <line x1="20" y1="50" x2="80" y2="50" stroke="#7ee8d0" strokeWidth="4" />

            {/* Left Dumbbell */}
            <rect x="23" y="38" width="10" height="24" rx="3" fill="#ffffff" />
            <rect x="18" y="42" width="5" height="16" rx="2" fill="#ffffff" />

            {/* Right Dumbbell */}
            <rect x="67" y="38" width="10" height="24" rx="3" fill="#7ee8d0" />
            <rect x="77" y="42" width="5" height="16" rx="2" fill="#7ee8d0" />

            {/* Center Pill */}
            <g transform="rotate(22, 50, 50)">
                <path d="M 41 32 h 18 v 18 h -18 z" fill="#ffffff" />
                <path d="M 41 32 C 41 20 59 20 59 32" fill="#ffffff" />

                <path d="M 41 50 h 18 v 18 h -18 z" fill="#3cc4b4" />
                <path d="M 41 68 C 41 80 59 80 59 68" fill="#3cc4b4" />

                <path d="M 45 25 Q 48 30 45 35" stroke="#1d3a35" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
            </g>
        </svg>
    )
}

export function LogoText({ className }: { className?: string }) {
    return (
        <span className={cn("font-bold tracking-tight", className)}>
            <span className="text-white">Supp</span>
            <span className="text-[#7ee8d0]">Sync</span>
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
