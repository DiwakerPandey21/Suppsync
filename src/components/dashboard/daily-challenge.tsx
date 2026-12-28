'use client'

import { useState, useSyncExternalStore } from 'react'
import {
    Target, Check, Gift, Clock, CheckCircle2, Dumbbell,
    ClipboardCheck, Flame, BookOpen, Users, Droplets, Timer, Share2
} from 'lucide-react'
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
    window.addEventListener('storage', cb)
    window.addEventListener('daily-challenge-updated', cb)
    return () => {
        window.removeEventListener('storage', cb)
        window.removeEventListener('daily-challenge-updated', cb)
    }
}

const getSnapshot = () => {
    const key = `challenge_${new Date().toLocaleDateString('en-CA')}`
    return localStorage.getItem(key) === 'done'
}

const getServerSnapshot = () => false

export function DailyChallenge() {
    const [challenge] = useState(getDailyChallenge)
    const completed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
    const Icon = challenge.icon

    const complete = async () => {
        if (completed) return
        const key = `challenge_${new Date().toLocaleDateString('en-CA')}`
        localStorage.setItem(key, 'done')
        window.dispatchEvent(new Event('daily-challenge-updated'))
        await awardXp(challenge.xp)
    }

    return (
        <div className="w-full">
            <div
                className={`border rounded-2xl p-4 transition-colors ${
                    completed
                        ? 'bg-emerald-500/5 border-emerald-500/20'
                        : 'bg-amber-500/5 border-amber-500/20'
                }`}
            >
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center space-x-3 min-w-0">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${completed ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'}`}>
                            <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center space-x-1.5">
                                <Target className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                <p className="text-[11px] uppercase font-bold text-amber-400 tracking-wider">Daily Challenge</p>
                            </div>
                            <p className="text-xs text-white font-medium mt-0.5 truncate">{challenge.text}</p>
                        </div>
                    </div>

                    {completed ? (
                        <div className="flex items-center space-x-1 bg-emerald-500/20 px-2.5 py-1 rounded-full shrink-0">
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span className="text-[11px] font-bold text-emerald-400">Done</span>
                        </div>
                    ) : (
                        <button
                            onClick={complete}
                            className="flex items-center space-x-1 bg-amber-500/20 hover:bg-amber-500/30 px-2.5 py-1.5 rounded-full transition-colors shrink-0 cursor-pointer"
                        >
                            <Gift className="w-3 h-3 text-amber-400" />
                            <span className="text-[11px] font-bold text-amber-400">+{challenge.xp} XP</span>
                        </button>
                    )}
                </div>
            </div>
        </div>
    )
}
