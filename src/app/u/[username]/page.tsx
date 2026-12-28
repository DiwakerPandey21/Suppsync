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
    username?: string | null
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
    { id: 'wine-editorial', name: 'Wine', bg: 'from-[#7B1928] via-[#54101B] to-[#3D0B13]' },
    { id: 'ember-wine', name: 'Ember Wine', bg: 'from-[#A82117] via-[#7B1928] to-[#54101B]' },
    { id: 'deep-wine', name: 'Deep Wine', bg: 'from-[#54101B] via-[#7B1928] to-[#3D0B13]' },
    { id: 'coral-wine', name: 'Coral Wine', bg: 'from-[#A82117] via-[#54101B] to-[#3D0B13]' },
]

function safeDecodeParam(value: string | string[] | undefined): string {
    const raw = Array.isArray(value) ? value[0] : value
    if (!raw) return ''
    try {
        return decodeURIComponent(raw)
    } catch {
        return raw
    }
}

export default function PublicProfilePage() {
    const params = useParams()
    const rawUsername = params?.username
    const decodedUsername = safeDecodeParam(rawUsername)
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
                if (!decodedUsername) return

                const { data: userProfile } = await supabase
                    .from('profiles')
                    .select('id, username, display_name, bio, current_streak, level')
                    .eq('username', decodedUsername)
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
    }, [decodedUsername, supabase])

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
                <div className="w-8 h-8 border-t-2 border-b-2 border-[#7B1928] rounded-full animate-spin" />
            </div>
        )
    }

    if (!profile) {
        return (
            <div className="max-w-md mx-auto px-6 py-24 text-center space-y-4">
                <Activity className="w-12 h-12 text-[#8B313C] mx-auto" />
                <h1 className="text-xl font-bold text-[#7B1928]">Profile Not Found</h1>
                <p className="text-xs text-[#8B313C]">
                    No public profile was found for &ldquo;@{decodedUsername || 'unknown'}&rdquo;.
                </p>
                <Link
                    href="/dashboard"
                    className="inline-block px-4 py-2 rounded-xl bg-[#7B1928] text-[#F8ECE1] text-xs font-semibold mt-4 hover:bg-[#54101B]"
                >
                    Return to dashboard
                </Link>
            </div>
        )
    }

    const safeUsername = profile.username || decodedUsername || 'member'
    const avatarInitial = (profile.username || profile.display_name || '?').charAt(0).toUpperCase()

    return (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-10 text-[#7B1928]">
            <div className="relative rounded-3xl overflow-hidden border border-[#7B1928]/15 bg-[#FBF5EE] shadow-[0_12px_36px_rgba(123,25,40,0.08)]">
                <div className={cn('w-full h-44 bg-gradient-to-r relative overflow-hidden', activeTheme.bg)}>
                    <div className="absolute inset-0 bg-gradient-to-t from-[#3D0B13]/40 via-transparent to-transparent pointer-events-none" />
                </div>

                <div className="px-6 sm:px-8 pb-8 pt-0 relative flex flex-col md:flex-row items-center md:items-end justify-between gap-6 -mt-14">
                    <div className="flex flex-col md:flex-row items-center md:items-end space-y-4 md:space-y-0 md:space-x-6">
                        <div className="w-24 h-24 rounded-full bg-[#FBF5EE] flex items-center justify-center p-1.5 border border-[#7B1928]/20 shadow-xl shrink-0">
                            <div className="w-full h-full rounded-full bg-[#7B1928] flex items-center justify-center text-3xl font-bold text-[#F8ECE1]">
                                {avatarInitial}
                            </div>
                        </div>

                        <div className="text-center md:text-left space-y-1">
                            <div className="flex flex-col md:flex-row items-center md:items-baseline md:space-x-3">
                                <h1 className="text-2xl font-bold text-[#7B1928]">
                                    {profile.display_name || 'SuppSync Member'}
                                </h1>
                                <span className="text-xs text-[#8B313C] font-medium">@{safeUsername}</span>
                            </div>
                            <p className="text-xs text-[#8B313C] max-w-sm">
                                {profile.bio || 'Tracking daily supplements and training consistency.'}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-4 bg-[#F8ECE1] border border-[#7B1928]/15 px-4 py-3 rounded-2xl">
                        <div className="text-center px-2">
                            <span className="text-[11px] text-[#8B313C] block">Streak</span>
                            <span className="text-lg font-bold text-[#A82117]">
                                {profile.current_streak || 0}d
                            </span>
                        </div>
                        <div className="w-[1px] h-6 bg-[#7B1928]/15" />
                        <div className="text-center px-2">
                            <span className="text-[11px] text-[#8B313C] block">Level</span>
                            <span className="text-lg font-bold text-[#1B6B78]">{profile.level || 1}</span>
                        </div>
                        <div className="w-[1px] h-6 bg-[#7B1928]/15" />
                        <div className="text-center px-2">
                            <span className="text-[11px] text-[#8B313C] block">Doses</span>
                            <span className="text-lg font-bold text-[#7B1928]">{stats.totalLogsTaken}</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="space-y-4">
                <h2 className="text-sm font-semibold text-[#7B1928]">Milestones</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {badges.map((badge) => (
                        <div
                            key={badge.id}
                            className={cn(
                                'p-4 rounded-2xl border transition-colors flex flex-col justify-between min-h-[110px]',
                                badge.unlocked
                                    ? 'bg-[#FBF5EE] border-[#7B1928]/15 shadow-xs'
                                    : 'bg-[#F3DDD4]/60 border-[#7B1928]/10'
                            )}
                        >
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-semibold text-[#8B313C]">{badge.rarity}</span>
                                    <Trophy
                                        className={cn(
                                            'w-3.5 h-3.5',
                                            badge.unlocked ? 'text-[#A82117]' : 'text-[#9E5847]'
                                        )}
                                    />
                                </div>
                                <p className="text-xs font-bold text-[#7B1928]">{badge.name}</p>
                                <p className="text-[11px] text-[#8B313C]">{badge.description}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}
