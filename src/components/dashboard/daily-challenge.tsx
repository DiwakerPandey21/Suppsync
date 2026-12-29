'use client'

import { useState, useSyncExternalStore } from 'react'
import {
    Target, Check, Gift, Clock, CheckCircle2, Dumbbell,
    ClipboardCheck, Flame, BookOpen, Users, Droplets, Timer, Share2
} from 'lucide-react'
import { getLocalDateString } from '@/lib/stats-helpers'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { awardXp } from './xp-bar'

const CHALLENGES = [
    { id: 'early', text: 'Take morning supplements before 10 AM', xp: 30, icon: Clock },
    { id: 'full', text: 'Complete 100% of your stack today', xp: 50, icon: CheckCircle2 },
    { id: 'workout', text: 'Log a workout today', xp: 25, icon: Dumbbell },
    { id: 'checkin', text: 'Complete your daily check-in', xp: 15, icon: ClipboardCheck },
    { id: 'streak', text: 'Maintain your streak for another day', xp: 20, icon: Flame },
    { id: 'research', text: 'Research a supplement in your stack', xp: 20, icon: BookOpen },
    { id: 'social', text: 'Check out the community feed', xp: 10, icon: Users },
    { id: 'hydrate', text: 'Drink 8 glasses of water today', xp: 15, icon: Droplets },
    { id: 'timing', text: 'Review your schedule timing', xp: 15, icon: Timer },
    { id: 'share', text: 'Share your profile card with a friend', xp: 25, icon: Share2 },
]

function getDailyChallenge(): typeof CHALLENGES[0] {
    const today = new Date()
    const seed = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate()
    return CHALLENGES[seed % CHALLENGES.length]
}

const subscribe = (cb: () => void) => {
    if (typeof window === 'undefined') return () => {}
    window.addEventListener('storage', cb)
    window.addEventListener('daily-challenge-updated', cb)
    return () => {
        window.removeEventListener('storage', cb)
        window.removeEventListener('daily-challenge-updated', cb)
    }
}

const getSnapshot = () => {
    try {
        if (typeof window === 'undefined') return false
        const key = `challenge_${getLocalDateString()}`
        return window.localStorage.getItem(key) === 'done'
    } catch {
        return false
    }
}

const getServerSnapshot = () => false

export function DailyChallenge() {
    const { showToast } = useHavenShell()
    const [challenge] = useState(getDailyChallenge)
    const completed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
    const Icon = challenge.icon

    const complete = async () => {
        if (completed) return
        try {
            const key = `challenge_${getLocalDateString()}`
            window.localStorage.setItem(key, 'done')
            window.dispatchEvent(new Event('daily-challenge-updated'))
        } catch {
            // Storage restricted; proceed with XP award
        }
        await awardXp(challenge.xp)
        showToast(`Challenge completed (+${challenge.xp} XP)`)
    }

    return (
        <div className="w-full">
            <div
                className={`border rounded-[24px] p-4 transition-colors ${
                    completed
                        ? 'bg-[var(--hv-badge-bg)] border-[var(--hv-badge-border)]'
                        : 'bg-[var(--hv-card)] border-[var(--hv-line)]'
                }`}
            >
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center space-x-3 min-w-0">
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${completed ? 'bg-[#8ef0d6] text-[#1d3a35]' : 'bg-[var(--hv-badge-bg)] text-[var(--hv-accent-ink)]'}`}>
                            <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center space-x-1.5">
                                <Target className={`w-3.5 h-3.5 shrink-0 ${completed ? 'text-[var(--hv-accent-warm)]' : 'text-[var(--hv-accent-ink)]'}`} />
                                <p className={`text-[11px] font-semibold ${completed ? 'text-[var(--hv-accent-warm)]' : 'text-[var(--hv-mute)]'}`}>Daily Challenge</p>
                            </div>
                            <p className="text-xs text-[var(--hv-text)] font-medium mt-0.5 truncate">{challenge.text}</p>
                        </div>
                    </div>

                    {completed ? (
                        <div className="flex items-center space-x-1 bg-[#8ef0d6] text-[#1d3a35] px-2.5 py-1 rounded-full shrink-0">
                            <Check className="w-3 h-3" />
                            <span className="text-[11px] font-bold">Done</span>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={complete}
                            className="flex items-center space-x-1 bg-[var(--hv-btn-bg)] hover:opacity-90 text-[var(--hv-btn-ink)] px-3 py-1.5 rounded-full transition-opacity shrink-0 cursor-pointer"
                        >
                            <Gift className="w-3 h-3" />
                            <span className="text-[11px] font-bold tabular-nums">+{challenge.xp} XP</span>
                        </button>
                    )}
                </div>
            </div>
        </div>
    )
}
