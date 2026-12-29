'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import {
    Activity,
    Calendar,
    Flame,
    FlaskConical,
    Pill,
    Shield,
    Target,
    Trophy,
} from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import { cn } from '@/lib/utils'
import { Window } from '@/components/haven/haven-controls'
import { PageContainer } from '@/components/ui/page-container'
import { SectionCard } from '@/components/ui/section-card'
import { StatTile } from '@/components/ui/stat-tile'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState, LoadingSkeleton } from '@/components/ui/haven-states'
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
    created_at?: string | null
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
    { id: 'haven-mint', name: 'Haven Mint', bg: 'from-[#1d3a35] via-[#2c4f46] to-[#3cc4b4]' },
    { id: 'deep-canopy', name: 'Deep Canopy', bg: 'from-[#2c2f29] via-[#1d3a35] to-[#2aa797]' },
    { id: 'glacial-aqua', name: 'Glacial Aqua', bg: 'from-[#1b1d19] via-[#26443d] to-[#7ee8d0]' },
    { id: 'evening-olive', name: 'Evening Olive', bg: 'from-[#2c2f29] via-[#3a4238] to-[#1d3a35]' },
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
    const [loadError, setLoadError] = useState<string | null>(null)

    const loadPublicProfile = useCallback(async () => {
        setIsLoading(true)
        setLoadError(null)
        try {
            if (!decodedUsername) {
                setProfile(null)
                return
            }

            const { data: userProfile, error: profileError } = await supabase
                .from('profiles')
                .select('id, username, display_name, bio, current_streak, xp, level, created_at')
                .eq('username', decodedUsername)
                .maybeSingle()

            if (profileError) throw profileError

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
            } else {
                setProfile(null)
            }
        } catch (err) {
            console.error('Failed to load public profile:', err)
            setLoadError('Unable to load this profile right now. Check your connection and try again.')
        } finally {
            setIsLoading(false)
        }
    }, [decodedUsername, supabase])

    useEffect(() => {
        void loadPublicProfile()
    }, [loadPublicProfile])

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
            <Window strong>
                <PageContainer>
                    <LoadingSkeleton rows={3} />
                </PageContainer>
            </Window>
        )
    }

    if (loadError) {
        return (
            <Window strong>
                <PageContainer>
                    <ErrorState
                        title="Could not load profile"
                        message={loadError}
                        onRetry={() => void loadPublicProfile()}
                    />
                </PageContainer>
            </Window>
        )
    }

    if (!profile) {
        return (
            <Window strong>
                <PageContainer className="py-10">
                    <EmptyState
                        icon={<Activity className="w-5 h-5" />}
                        title="Profile Not Found"
                        description={`No public profile was found for "${
                            decodedUsername ? `@${decodedUsername}` : 'this handle'
                        }".`}
                        action={
                            <Button asChild size="sm">
                                <Link href="/dashboard">Return to dashboard</Link>
                            </Button>
                        }
                    />
                </PageContainer>
            </Window>
        )
    }

    const identity = resolveProfileIdentity(profile, null)
    const safeUsername = profile.username || decodedUsername || identity.username
    const avatarInitial = (identity.displayName || safeUsername || 'A').charAt(0).toUpperCase()
    const biomarkerSublabel = `${stats.trackedMarkersCount} tracked ${
        stats.trackedMarkersCount === 1 ? 'marker' : 'markers'
    } · ${stats.biomarkerCount} ${stats.biomarkerCount === 1 ? 'entry' : 'entries'}`

    return (
        <Window strong>
            <PageContainer className="space-y-8">
                <SectionCard padding="none" className="overflow-hidden">
                    <div className={cn('w-full h-36 bg-gradient-to-r relative overflow-hidden', activeTheme.bg)}>
                        <div className="absolute inset-0 bg-gradient-to-t from-[#1b1d19]/60 via-transparent to-transparent pointer-events-none" />
                    </div>

                    <div className="px-6 sm:px-8 py-5 bg-[var(--hv-card)] border-t border-[var(--hv-line)] flex flex-col md:flex-row items-center md:items-end justify-between gap-6">
                        <div className="flex flex-col md:flex-row items-center md:items-end gap-4 md:gap-6">
                            <div className="relative -mt-12 w-22 h-22 rounded-full bg-[var(--hv-glass-strong)] flex items-center justify-center p-1.5 border border-[var(--hv-badge-border)] shadow-xl shrink-0 z-20">
                                <div
                                    className="w-full h-full rounded-full flex items-center justify-center text-3xl font-bold text-[#1d3a35]"
                                    style={{ background: 'var(--hv-grad)' }}
                                >
                                    {avatarInitial}
                                </div>
                            </div>

                            <div className="text-center md:text-left space-y-1.5">
                                <div className="flex flex-col md:flex-row items-center md:items-baseline gap-1.5 md:gap-3">
                                    <h1 className="text-2xl font-bold text-[var(--hv-text)]">
                                        {identity.displayName}
                                    </h1>
                                    {safeUsername ? (
                                        <span className="text-xs text-[var(--hv-accent-ink)] font-semibold">
                                            @{safeUsername}
                                        </span>
                                    ) : null}
                                </div>
                                <p className="text-xs text-[var(--hv-mute)] max-w-md leading-relaxed">
                                    {identity.bio}
                                </p>
                                {identity.memberSince !== '—' ? (
                                    <div className="inline-flex items-center gap-1.5 text-[11px] text-[var(--hv-mute)] pt-0.5">
                                        <Calendar className="w-3.5 h-3.5 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                                        <span>Member since {identity.memberSince}</span>
                                    </div>
                                ) : null}
                            </div>
                        </div>

                        <div className="flex items-center gap-4 bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] px-4 py-3 rounded-[22px] shrink-0">
                            <div className="text-center px-2">
                                <span className="text-[11px] text-[var(--hv-mute)] block">Streak</span>
                                <span className="text-lg font-bold text-[var(--hv-accent-warm)] tabular-nums">
                                    {stats.computedStreak}d
                                </span>
                            </div>
                            <div className="w-px h-7 bg-[var(--hv-line)]" aria-hidden="true" />
                            <div className="text-center px-2">
                                <span className="text-[11px] text-[var(--hv-mute)] block">Level</span>
                                <span className="text-lg font-bold text-[var(--hv-accent-ink)] tabular-nums">
                                    {stats.computedLevel}
                                </span>
                            </div>
                            <div className="w-px h-7 bg-[var(--hv-line)]" aria-hidden="true" />
                            <div className="text-center px-2">
                                <span className="text-[11px] text-[var(--hv-mute)] block">Doses</span>
                                <span className="text-lg font-bold text-[var(--hv-text)] tabular-nums">
                                    {stats.totalLogsTaken}
                                </span>
                            </div>
                        </div>
                    </div>
                </SectionCard>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <StatTile label="Doses Logged" value={stats.totalLogsTaken} />
                    <StatTile label="Supplements" value={stats.supplementCount} tone="teal" />
                    <StatTile
                        label="Lab Entries"
                        value={stats.biomarkerCount}
                        sublabel={biomarkerSublabel}
                        tone="ember"
                    />
                </div>

                <SectionCard
                    title="Milestones"
                    subtitle="Earned consistency and tracking badges."
                    icon={<Trophy className="w-4 h-4" />}
                    action={
                        <span className="hv-chip text-[var(--hv-text)] border border-[var(--hv-pill-border)]">
                            {badges.filter((b) => b.unlocked).length}/{badges.length} Unlocked
                        </span>
                    }
                >
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {badges.map((badge) => (
                            <div
                                key={badge.id}
                                className={cn(
                                    'p-4 rounded-[22px] border flex flex-col justify-between min-h-[115px]',
                                    badge.unlocked
                                        ? 'bg-[var(--hv-badge-bg)] border-[var(--hv-badge-border)]'
                                        : 'bg-[var(--hv-card)] border-[var(--hv-line)]'
                                )}
                            >
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <span
                                            className={cn(
                                                'text-[11px] font-semibold px-2.5 py-0.5 rounded-full',
                                                badge.unlocked
                                                    ? 'bg-[#e3fbb0] text-[#1d3a35]'
                                                    : 'bg-[var(--hv-pill-bg)] text-[var(--hv-mute)]'
                                            )}
                                        >
                                            {badge.rarity}
                                        </span>
                                        <Trophy
                                            className={cn(
                                                'w-3.5 h-3.5',
                                                badge.unlocked ? 'text-[var(--hv-accent-warm)]' : 'text-[var(--hv-mute)] opacity-60'
                                            )}
                                            aria-hidden="true"
                                        />
                                    </div>
                                    <p className="text-sm font-semibold text-[var(--hv-text)]">{badge.name}</p>
                                    <p className="text-xs text-[var(--hv-mute)]">{badge.description}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </SectionCard>
            </PageContainer>
        </Window>
    )
}
