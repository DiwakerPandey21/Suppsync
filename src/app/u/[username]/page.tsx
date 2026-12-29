'use client'

import React, { useEffect, useState, useMemo } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { Trophy, Flame, Pill, FlaskConical, Target, Shield, Activity } from 'lucide-react'
import { cn } from '@/lib/utils'
import Link from 'next/link'
import { computeCurrentStreak, computeLevelFromXp, getLocalDateString } from '@/lib/stats-helpers'
import { resolveProfileIdentity } from '@/lib/profile-helpers'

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
    xp?: number | null
    level?: number | null
}

type PublicStats = {
    totalLogsTaken: number
    supplementCount: number
    biomarkerCount: number
    trackedMarkersCount: number
    computedStreak: number
    computedLevel: number
}

const COVER_THEMES = [
    { id: 'wine-editorial', name: 'Wine', bg: 'from-[#2D4B3A] via-[#20372A] to-[#1A2E23]' },
    { id: 'ember-wine', name: 'Ember Wine', bg: 'from-[#7D2A1B] via-[#2D4B3A] to-[#20372A]' },
    { id: 'deep-wine', name: 'Deep Wine', bg: 'from-[#20372A] via-[#2D4B3A] to-[#1A2E23]' },
    { id: 'coral-wine', name: 'Coral Wine', bg: 'from-[#7D2A1B] via-[#20372A] to-[#1A2E23]' },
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
        trackedMarkersCount: 0,
        computedStreak: 0,
        computedLevel: 1,
    })
    const [isLoading, setIsLoading] = useState(true)

    useEffect(() => {
        async function loadPublicProfile() {
            try {
                if (!decodedUsername) return

                const { data: userProfile } = await supabase
                    .from('profiles')
                    .select('id, username, display_name, bio, current_streak, xp, level')
                    .eq('username', decodedUsername)
                    .maybeSingle()

                if (userProfile) {
                    const typedProfile = userProfile as PublicProfile
                    setProfile(typedProfile)

                    const todayStr = getLocalDateString()
                    const sixtyDaysAgo = new Date()
                    sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60)
                    const startStr = getLocalDateString(sixtyDaysAgo)

                    const [logsCountRes, recentLogsRes, suppRes, bioRes] = await Promise.all([
                        supabase
                            .from('logs')
                            .select('id', { count: 'exact', head: true })
                            .eq('user_id', userProfile.id)
                            .eq('status', 'taken'),
                        supabase
                            .from('logs')
                            .select('log_date')
                            .eq('user_id', userProfile.id)
                            .eq('status', 'taken')
                            .gte('log_date', startStr),
                        supabase
                            .from('supplements')
                            .select('id', { count: 'exact', head: true })
                            .eq('user_id', userProfile.id),
                        supabase
                            .from('biomarkers')
                            .select('name')
                            .eq('user_id', userProfile.id),
                    ])

                    const takenDates = Array.isArray(recentLogsRes.data)
                        ? recentLogsRes.data.map((r: { log_date: string }) => r.log_date).filter(Boolean)
                        : []
                    const computedStreak =
                        takenDates.length > 0
                            ? computeCurrentStreak(takenDates, todayStr)
                            : Number(typedProfile.current_streak) || 0

                    const bioRows = Array.isArray(bioRes.data)
                        ? (bioRes.data as Array<{ name?: string | null }>)
                        : []
                    const trackedMarkersCount = new Set(
                        bioRows
                            .map((r) => (typeof r.name === 'string' ? r.name.toLowerCase().trim() : ''))
                            .filter(Boolean)
                    ).size

                    setStats({
                        totalLogsTaken: logsCountRes.count || 0,
                        supplementCount: suppRes.count || 0,
                        biomarkerCount: bioRows.length,
                        trackedMarkersCount,
                        computedStreak,
                        computedLevel: computeLevelFromXp(typedProfile.xp ?? 0).level,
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
                unlocked: stats.computedStreak >= 7,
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
        [stats]
    )

    if (isLoading) {
        return (
            <div className="w-full h-96 flex items-center justify-center">
                <div className="w-8 h-8 border-t-2 border-b-2 border-[#2D4B3A] rounded-full animate-spin" />
            </div>
        )
    }

    if (!profile) {
        return (
            <div className="max-w-md mx-auto px-6 py-24 text-center space-y-4">
                <Activity className="w-12 h-12 text-[#4A5D4D] mx-auto" />
                <h1 className="text-xl font-bold text-[#2D4B3A]">Profile Not Found</h1>
                <p className="text-xs text-[#4A5D4D]">
                    No public profile was found for &ldquo;@{decodedUsername || 'unknown'}&rdquo;.
                </p>
                <Link
                    href="/dashboard"
                    className="inline-block px-4 py-2 rounded-xl bg-[#2D4B3A] text-[#F6F1E5] text-xs font-semibold mt-4 hover:bg-[#20372A]"
                >
                    Return to dashboard
                </Link>
            </div>
        )
    }

    const identity = resolveProfileIdentity(profile, null)
    const safeUsername = profile.username || decodedUsername || identity.username
    const avatarInitial = (safeUsername || identity.displayName || '?').charAt(0).toUpperCase()

    return (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-10 text-[#2D4B3A]">
            <div className="relative rounded-3xl overflow-hidden border border-[#2D4B3A]/15 bg-[#FCF9F2] shadow-[0_12px_36px_rgba(45, 75, 58,0.08)]">
                <div className={cn('w-full h-44 bg-gradient-to-r relative overflow-hidden', activeTheme.bg)}>
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1A2E23]/40 via-transparent to-transparent pointer-events-none" />
                </div>

                <div className="px-6 sm:px-8 pb-8 pt-3 relative flex flex-col md:flex-row items-center md:items-end justify-between gap-6">
                    <div className="flex flex-col md:flex-row items-center md:items-end space-y-4 md:space-y-0 md:space-x-6">
                        <div className="relative -mt-12 w-24 h-24 rounded-full bg-[#FCF9F2] flex items-center justify-center p-1.5 border border-[#2D4B3A]/20 shadow-xl shrink-0 z-20">
                            <div className="w-full h-full rounded-full bg-[#2D4B3A] flex items-center justify-center text-3xl font-bold text-[#F6F1E5]">
                                {avatarInitial}
                            </div>
                        </div>

                        <div className="text-center md:text-left space-y-1">
                            <div className="flex flex-col md:flex-row items-center md:items-baseline md:space-x-3">
                                <h1 className="text-2xl font-bold text-[#2D4B3A]">
                                    {identity.displayName}
                                </h1>
                                <span className="text-xs text-[#4A5D4D] font-medium">@{safeUsername}</span>
                            </div>
                            <p className="text-xs text-[#4A5D4D] max-w-sm">
                                {identity.bio}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-4 bg-[#F6F1E5] border border-[#2D4B3A]/15 px-4 py-3 rounded-2xl">
                        <div className="text-center px-2">
                            <span className="text-[11px] text-[#4A5D4D] block">Streak</span>
                            <span className="text-lg font-bold text-[#7D2A1B]">
                                {stats.computedStreak}d
                            </span>
                        </div>
                        <div className="w-[1px] h-6 bg-[#2D4B3A]/15" />
                        <div className="text-center px-2">
                            <span className="text-[11px] text-[#4A5D4D] block">Level</span>
                            <span className="text-lg font-bold text-[#445642]">{stats.computedLevel}</span>
                        </div>
                        <div className="w-[1px] h-6 bg-[#2D4B3A]/15" />
                        <div className="text-center px-2">
                            <span className="text-[11px] text-[#4A5D4D] block">Doses</span>
                            <span className="text-lg font-bold text-[#2D4B3A]">{stats.totalLogsTaken}</span>
                        </div>
                        <div className="w-[1px] h-6 bg-[#2D4B3A]/15" />
                        <div className="text-center px-2">
                            <span className="text-[11px] text-[#4A5D4D] block">Lab Entries</span>
                            <span className="text-lg font-bold text-[#2D4B3A]">{stats.biomarkerCount}</span>
                            <span className="text-[10px] text-[#4A5D4D] block">
                                {stats.trackedMarkersCount} tracked markers
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="space-y-4">
                <h2 className="text-sm font-semibold text-[#2D4B3A]">Milestones</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {badges.map((badge) => (
                        <div
                            key={badge.id}
                            className={cn(
                                'p-4 rounded-2xl border transition-colors flex flex-col justify-between min-h-[110px]',
                                badge.unlocked
                                    ? 'bg-[#FCF9F2] border-[#2D4B3A]/15 shadow-xs'
                                    : 'bg-[#EFE2D6]/60 border-[#2D4B3A]/10'
                            )}
                        >
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-semibold text-[#4A5D4D]">{badge.rarity}</span>
                                    <Trophy
                                        className={cn(
                                            'w-3.5 h-3.5',
                                            badge.unlocked ? 'text-[#7D2A1B]' : 'text-[#825130]'
                                        )}
                                    />
                                </div>
                                <p className="text-xs font-bold text-[#2D4B3A]">{badge.name}</p>
                                <p className="text-[11px] text-[#4A5D4D]">{badge.description}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}
