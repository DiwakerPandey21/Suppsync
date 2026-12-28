'use client'

import React, { useEffect, useState, useMemo } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { Trophy, Flame, Pill, FlaskConical, Target, Shield, Activity } from 'lucide-react'
import { cn } from '@/lib/utils'
import Link from 'next/link'

type Badge = {
    id: string
    name: string
    description: string
    icon: typeof Pill
    requirement: number
    unlocked: boolean
    rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary'
}

type PublicProfile = {
    id: string
    username: string
    display_name?: string | null
    bio?: string | null
    current_streak?: number | null
    level?: number | null
}

type PublicStats = {
    totalLogsTaken: number
    supplementCount: number
    biomarkerCount: number
}

const COVER_THEMES = [
    { id: 'slate-blue', name: 'Slate Blue', bg: 'from-slate-900 via-blue-950 to-slate-950' },
    { id: 'emerald-slate', name: 'Emerald', bg: 'from-emerald-950 via-slate-950 to-slate-900' },
    { id: 'indigo-slate', name: 'Indigo', bg: 'from-indigo-950 via-slate-950 to-slate-900' },
    { id: 'ocean-dark', name: 'Deep Ocean', bg: 'from-cyan-950 via-slate-950 to-slate-900' },
]

export default function PublicProfilePage() {
    const params = useParams()
    const username = params.username as string
    const [supabase] = useState(() => createClient())

    const [profile, setProfile] = useState<PublicProfile | null>(null)
    const [stats, setStats] = useState<PublicStats>({
        totalLogsTaken: 0,
        supplementCount: 0,
        biomarkerCount: 0,
    })
    const [isLoading, setIsLoading] = useState(true)

    useEffect(() => {
        async function loadPublicProfile() {
            try {
                if (!username) return

                const { data: userProfile } = await supabase
                    .from('profiles')
                    .select('id, username, display_name, bio, current_streak, level')
                    .eq('username', decodeURIComponent(username))
                    .maybeSingle()

                if (userProfile) {
                    setProfile(userProfile as PublicProfile)

                    const [logsRes, suppRes, bioRes] = await Promise.all([
                        supabase
                            .from('logs')
                            .select('id', { count: 'exact', head: true })
                            .eq('user_id', userProfile.id)
                            .eq('status', 'taken'),
                        supabase
                            .from('supplements')
                            .select('id', { count: 'exact', head: true })
                            .eq('user_id', userProfile.id),
                        supabase
                            .from('biomarkers')
                            .select('id', { count: 'exact', head: true })
                            .eq('user_id', userProfile.id),
                    ])

                    setStats({
                        totalLogsTaken: logsRes.count || 0,
                        supplementCount: suppRes.count || 0,
                        biomarkerCount: bioRes.count || 0,
                    })
                }
            } catch (err) {
                console.error('Failed to load public profile:', err)
            } finally {
                setIsLoading(false)
            }
        }
        loadPublicProfile()
    }, [username, supabase])

    const userSeed = useMemo(() => {
        if (!profile?.id) return 1
        return profile.id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
    }, [profile])

    const activeTheme = useMemo(() => {
        return COVER_THEMES[userSeed % COVER_THEMES.length]
    }, [userSeed])

    const badges: Badge[] = useMemo(
        () => [
            {
                id: 'first-dose',
                name: 'First Dose Logged',
                description: 'Log your first supplement dose',
                icon: Pill,
                requirement: 1,
                unlocked: stats.totalLogsTaken >= 1,
                rarity: 'Common',
            },
            {
                id: '7-day-warrior',
                name: '7-Day Consistency',
                description: 'Maintain a 7-day logging streak',
                icon: Flame,
                requirement: 7,
                unlocked: (profile?.current_streak || 0) >= 7,
                rarity: 'Rare',
            },
            {
                id: 'stack-master',
                name: 'Complete Stack',
                description: 'Track 10+ supplements in your library',
                icon: Shield,
                requirement: 10,
                unlocked: stats.supplementCount >= 10,
                rarity: 'Rare',
            },
            {
                id: 'lab-tracker',
                name: 'Lab Tracker',
                description: 'Log 5 biomarker entries',
                icon: FlaskConical,
                requirement: 5,
                unlocked: stats.biomarkerCount >= 5,
                rarity: 'Epic',
            },
            {
                id: 'centurion',
                name: '100 Doses',
                description: 'Complete 100 logged supplement doses',
                icon: Target,
                requirement: 100,
                unlocked: stats.totalLogsTaken >= 100,
                rarity: 'Legendary',
            },
        ],
        [stats, profile]
    )

    if (isLoading) {
        return (
            <div className="w-full h-96 flex items-center justify-center">
                <div className="w-8 h-8 border-t-2 border-b-2 border-indigo-500 rounded-full animate-spin" />
            </div>
        )
    }

    if (!profile) {
        return (
            <div className="max-w-md mx-auto px-6 py-24 text-center space-y-4">
                <Activity className="w-12 h-12 text-slate-700 mx-auto" />
                <h1 className="text-xl font-bold text-white">Profile Not Found</h1>
                <p className="text-xs text-slate-400">
                    No public profile was found for &ldquo;@{decodeURIComponent(username || '')}&rdquo;.
                </p>
                <Link
                    href="/dashboard"
                    className="inline-block text-xs text-blue-400 font-medium underline mt-4"
                >
                    Return to dashboard
                </Link>
            </div>
        )
    }

    return (
        <div className="max-w-4xl mx-auto px-6 py-12 space-y-10 text-slate-300">
            <div className="relative rounded-3xl overflow-hidden border border-white/[0.08] bg-[#0f172a] shadow-2xl">
                <div className={cn('w-full h-44 bg-gradient-to-r relative overflow-hidden', activeTheme.bg)}>
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0f172a] via-transparent to-transparent pointer-events-none" />
                </div>

                <div className="px-8 pb-8 pt-0 relative flex flex-col md:flex-row items-center md:items-end justify-between gap-6 -mt-14">
                    <div className="flex flex-col md:flex-row items-center md:items-end space-y-4 md:space-y-0 md:space-x-6">
                        <div className="w-24 h-24 rounded-full bg-slate-950 flex items-center justify-center p-1.5 border border-white/[0.1] shadow-xl shrink-0">
                            <div className="w-full h-full rounded-full bg-slate-900 flex items-center justify-center text-3xl font-bold text-white">
                                {profile.username.charAt(0).toUpperCase()}
                            </div>
                        </div>

                        <div className="text-center md:text-left space-y-1">
                            <div className="flex flex-col md:flex-row items-center md:items-baseline md:space-x-3">
                                <h1 className="text-2xl font-bold text-white">
                                    {profile.display_name || 'SuppSync Member'}
                                </h1>
                                <span className="text-xs text-slate-400">@{profile.username}</span>
                            </div>
                            <p className="text-xs text-slate-400 max-w-sm">
                                {profile.bio || 'Tracking daily supplements and training consistency.'}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-4 bg-slate-900/70 border border-white/[0.08] px-4 py-3 rounded-2xl">
                        <div className="text-center px-2">
                            <span className="text-[11px] text-slate-400 block">Streak</span>
                            <span className="text-lg font-bold text-amber-400">
                                {profile.current_streak || 0}d
                            </span>
                        </div>
                        <div className="w-[1px] h-6 bg-white/[0.08]" />
                        <div className="text-center px-2">
                            <span className="text-[11px] text-slate-400 block">Level</span>
                            <span className="text-lg font-bold text-blue-400">{profile.level || 1}</span>
                        </div>
                        <div className="w-[1px] h-6 bg-white/[0.08]" />
                        <div className="text-center px-2">
                            <span className="text-[11px] text-slate-400 block">Doses</span>
                            <span className="text-lg font-bold text-white">{stats.totalLogsTaken}</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="space-y-4">
                <h2 className="text-sm font-semibold text-white">Milestones</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {badges.map((badge) => (
                        <div
                            key={badge.id}
                            className={cn(
                                'p-4 rounded-2xl border transition-colors flex flex-col justify-between min-h-[110px]',
                                badge.unlocked
                                    ? 'bg-[#0f172a] border-white/[0.08]'
                                    : 'bg-slate-950/50 border-white/[0.04] opacity-50'
                            )}
                        >
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-medium text-slate-400">{badge.rarity}</span>
                                    <Trophy
                                        className={cn(
                                            'w-3.5 h-3.5',
                                            badge.unlocked ? 'text-amber-400' : 'text-slate-700'
                                        )}
                                    />
                                </div>
                                <p className="text-xs font-bold text-white">{badge.name}</p>
                                <p className="text-[11px] text-slate-400">{badge.description}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}
