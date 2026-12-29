'use client'

import { createClient } from '@/utils/supabase/client'
import { useEffect, useState, useMemo, useCallback, useRef } from 'react'
import {
    Users,
    Search,
    Trophy,
    Flame,
    Loader2,
    Plus,
    X,
    Share2,
    Award,
    KeyRound,
    UserPlus,
    Activity,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PillTabs, Window } from '@/components/haven/haven-controls'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { PageHeader } from '@/components/ui/page-header'
import { SectionCard } from '@/components/ui/section-card'
import { StatTile } from '@/components/ui/stat-tile'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState, LoadingSkeleton } from '@/components/ui/haven-states'
import { Leaderboard } from '@/components/social/leaderboard'
import { CommunityChallenges } from '@/components/social/community-challenges'
import { SquadsTab } from '@/components/social/squads-tab'
import { InteractiveFeedItem } from '@/components/social/interactive-feed'
import { cn } from '@/lib/utils'
import {
    computeCurrentStreak,
    computeLevelFromXp,
    getLocalDateString,
    syncUserStatsToProfileAndLeaderboard,
} from '@/lib/stats-helpers'
import { ensureUserProfile, resolveProfileIdentity } from '@/lib/profile-helpers'

type ActivityPayload = {
    badge?: string
    days?: number
    protocol?: string
}

type Activity = {
    id: string
    user_id: string
    type: string
    payload: ActivityPayload | null
    created_at: string
    display_name?: string
}

type SearchResult = {
    id: string
    display_name: string
    bio: string
    is_following: boolean
}

type PartnerProfile = {
    id: string
    display_name: string
    current_streak: number
}

type SocialTab = 'feed' | 'leaderboard' | 'squads' | 'challenges'

function generateInviteCode(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()
    }
    return Math.floor(100000 + (Date.now() % 900000)).toString()
}

export default function SocialPage() {
    const [supabase] = useState(() => createClient())
    const { setTabs, showToast } = useHavenShell()

    const [activeTab, setActiveTab] = useState<SocialTab>('feed')
    const [activities, setActivities] = useState<Activity[]>([])
    const [searchQuery, setSearchQuery] = useState('')
    const [hasSearched, setHasSearched] = useState(false)
    const [searchResults, setSearchResults] = useState<SearchResult[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [loadError, setLoadError] = useState<string | null>(null)
    const [isSearching, setIsSearching] = useState(false)

    const [userId, setUserId] = useState<string | null>(null)
    const [userProfile, setUserProfile] = useState<{ xp: number; level: number } | null>(null)
    const [myStreak, setMyStreak] = useState(0)
    const [activeChallengesCount, setActiveChallengesCount] = useState(0)
    const [squadsCount, setSquadsCount] = useState(0)
    const [followedPartners, setFollowedPartners] = useState<PartnerProfile[]>([])

    const [feedFilter, setFeedFilter] = useState<
        'All' | 'Milestones' | 'Protocol Adopts' | 'Badge Unlocks'
    >('All')
    const [modalView, setModalView] = useState<
        'none' | 'squad-create' | 'squad-join' | 'challenge-create'
    >('none')

    const [newSquadName, setNewSquadName] = useState('')
    const [newSquadDesc, setNewSquadDesc] = useState('')
    const [joinCode, setJoinCode] = useState('')
    const [newChallengeTitle, setNewChallengeTitle] = useState('')
    const [newChallengeDesc, setNewChallengeDesc] = useState('')
    const [newChallengeDays, setNewChallengeDays] = useState(7)

    const [modalSaving, setModalSaving] = useState(false)
    const [modalError, setModalError] = useState('')

    const [squadsRefreshKey, setSquadsRefreshKey] = useState(0)
    const [challengesRefreshKey, setChallengesRefreshKey] = useState(0)

    const memberSearchInputRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        setTabs(
            <PillTabs
                label="Community sections"
                value={activeTab}
                onChange={(id) => setActiveTab(id as SocialTab)}
                items={[
                    {
                        id: 'feed',
                        label: 'Feed',
                        icon: <Activity className="w-4 h-4" aria-hidden="true" />,
                    },
                    {
                        id: 'leaderboard',
                        label: 'Leaderboard',
                        icon: <Award className="w-4 h-4" aria-hidden="true" />,
                    },
                    {
                        id: 'squads',
                        label: 'Squads',
                        icon: <Users className="w-4 h-4" aria-hidden="true" />,
                    },
                    {
                        id: 'challenges',
                        label: 'Challenges',
                        icon: <Trophy className="w-4 h-4" aria-hidden="true" />,
                    },
                ]}
            />
        )
        return () => setTabs(null)
    }, [activeTab, setTabs])

    const loadUserProfile = useCallback(async () => {
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return
            setUserId(user.id)

            const today = new Date()
            const todayStr = getLocalDateString(today)
            const sixtyDaysAgo = new Date(
                today.getFullYear(),
                today.getMonth(),
                today.getDate() - 60
            )
            const startStr = getLocalDateString(sixtyDaysAgo)

            const [profileRow, logsRes, activeChalRes, mySquadMembersRes, followsRes] =
                await Promise.all([
                    ensureUserProfile(supabase, user),
                    supabase
                        .from('logs')
                        .select('log_date')
                        .eq('user_id', user.id)
                        .eq('status', 'taken')
                        .gte('log_date', startStr),
                    supabase
                        .from('challenges')
                        .select('id', { count: 'exact', head: true })
                        .gte('end_date', todayStr),
                    supabase
                        .from('squad_members')
                        .select('squad_id')
                        .eq('user_id', user.id),
                    supabase
                        .from('follows')
                        .select('following_id')
                        .eq('follower_id', user.id),
                ])

            const takenDates = Array.isArray(logsRes.data)
                ? logsRes.data.map((r: { log_date: string }) => r.log_date).filter(Boolean)
                : []
            const streak = computeCurrentStreak(takenDates, todayStr)
            const levelSummary = computeLevelFromXp(profileRow?.xp ?? 0)
            const identity = resolveProfileIdentity(profileRow, user)

            setUserProfile({ xp: levelSummary.xp, level: levelSummary.level })
            setMyStreak(streak)

            void syncUserStatsToProfileAndLeaderboard(supabase, user.id, {
                xp: levelSummary.xp,
                streak,
                displayName: identity.displayName,
            })

            if (!activeChalRes.error) {
                setActiveChallengesCount(activeChalRes.count || 0)
            }

            if (Array.isArray(mySquadMembersRes.data)) {
                const squadIds = mySquadMembersRes.data.map((m) => m.squad_id).filter(Boolean)
                if (squadIds.length > 0) {
                    const { count: sqCount } = await supabase
                        .from('squads')
                        .select('id', { count: 'exact', head: true })
                        .in('id', squadIds)
                    setSquadsCount(sqCount || 0)
                } else {
                    setSquadsCount(0)
                }
            }

            const followIds = (followsRes.data || []).map((f) => f.following_id).filter(Boolean)

            if (followIds.length > 0) {
                const { data: followedProfiles } = await supabase
                    .from('profiles')
                    .select('id, display_name, username, current_streak')
                    .in('id', followIds)

                setFollowedPartners(
                    (followedProfiles || []).map((p) => ({
                        id: p.id,
                        display_name:
                            (typeof p.display_name === 'string' && p.display_name.trim()) ||
                            (typeof p.username === 'string' && p.username.trim()) ||
                            'Account',
                        current_streak: p.current_streak || 0,
                    }))
                )
            } else {
                setFollowedPartners([])
            }
        } catch (err) {
            console.error('Failed to load social profile:', err)
        }
    }, [supabase])

    const loadFeed = useCallback(async () => {
        setLoadError(null)
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const { data: following, error: followErr } = await supabase
                .from('follows')
                .select('following_id')
                .eq('follower_id', user.id)

            if (followErr) {
                setLoadError('Unable to load activity feed.')
                return
            }

            const followIds = (following || []).map((f) => f.following_id).filter(Boolean)
            followIds.push(user.id)

            if (followIds.length > 0) {
                const { data: acts, error: actsErr } = await supabase
                    .from('activities')
                    .select('*')
                    .in('user_id', followIds)
                    .order('created_at', { ascending: false })
                    .limit(30)

                if (actsErr) {
                    setLoadError('Unable to load activity feed.')
                    return
                }

                const safeActs = Array.isArray(acts) ? (acts as Activity[]) : []
                const userIds = [...new Set(safeActs.map((a) => a.user_id).filter(Boolean))]
                const { data: profiles } =
                    userIds.length > 0
                        ? await supabase
                              .from('profiles')
                              .select('id, display_name, username')
                              .in('id', userIds)
                        : { data: [] }

                const nameMap = new Map(
                    (profiles || []).map((p) => [
                        p.id as string,
                        (typeof p.display_name === 'string' && p.display_name.trim()) ||
                            (typeof p.username === 'string' && p.username.trim()) ||
                            'Account',
                    ])
                )

                setActivities(
                    safeActs.map((a) => ({
                        ...a,
                        payload: a.payload && typeof a.payload === 'object' ? a.payload : null,
                        display_name: nameMap.get(a.user_id) || 'Account',
                    }))
                )
            }
        } catch (err) {
            console.error('Failed to load social feed:', err)
            setLoadError('Failed to load social feed.')
        } finally {
            setIsLoading(false)
        }
    }, [supabase])

    useEffect(() => {
        loadFeed()
        loadUserProfile()
    }, [loadFeed, loadUserProfile])

    const searchUsers = async () => {
        const trimmed = searchQuery.trim()
        if (!trimmed) {
            setHasSearched(false)
            setSearchResults([])
            memberSearchInputRef.current?.focus()
            return
        }
        setIsSearching(true)
        setHasSearched(true)
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const { data: profiles } = await supabase
                .from('profiles')
                .select('id, display_name, username, bio')
                .eq('is_public', true)
                .or(`display_name.ilike.%${trimmed}%,username.ilike.%${trimmed}%`)
                .neq('id', user.id)
                .limit(10)

            const { data: myFollows } = await supabase
                .from('follows')
                .select('following_id')
                .eq('follower_id', user.id)

            const followSet = new Set((myFollows || []).map((f) => f.following_id))

            setSearchResults(
                (profiles || []).map((p) => ({
                    id: p.id,
                    display_name:
                        (typeof p.display_name === 'string' && p.display_name.trim()) ||
                        (typeof p.username === 'string' && p.username.trim()) ||
                        'Account',
                    bio: p.bio || '',
                    is_following: followSet.has(p.id),
                }))
            )
        } catch (err) {
            console.error('Failed to search users:', err)
            setSearchResults([])
        } finally {
            setIsSearching(false)
        }
    }

    const clearMemberSearch = () => {
        setSearchQuery('')
        setHasSearched(false)
        setSearchResults([])
        memberSearchInputRef.current?.focus()
    }

    const toggleFollow = async (targetId: string) => {
        if (!userId) return

        const result = (searchResults || []).find((r) => r.id === targetId)
        if (!result) return

        if (result.is_following) {
            await supabase
                .from('follows')
                .delete()
                .eq('follower_id', userId)
                .eq('following_id', targetId)
            showToast(`Unfollowed ${result.display_name}`)
        } else {
            await supabase
                .from('follows')
                .insert({ follower_id: userId, following_id: targetId })
            showToast(`Following ${result.display_name}`)
        }

        setSearchResults((prev) =>
            prev.map((r) => (r.id === targetId ? { ...r, is_following: !r.is_following } : r))
        )

        await loadFeed()
        await loadUserProfile()
    }

    const handleCreateSquad = async () => {
        if (!newSquadName.trim() || !userId) return
        setModalSaving(true)
        setModalError('')
        try {
            const inviteCode = generateInviteCode()

            const { data, error } = await supabase
                .from('squads')
                .insert({
                    name: newSquadName.trim(),
                    description: newSquadDesc.trim(),
                    invite_code: inviteCode,
                    created_by: userId,
                })
                .select()
                .maybeSingle()

            if (error) {
                setModalError(error.message)
                return
            }

            if (data) {
                await supabase.from('squad_members').insert({ squad_id: data.id, user_id: userId })
                setNewSquadName('')
                setNewSquadDesc('')
                setSquadsRefreshKey((prev) => prev + 1)
                setModalView('none')
                setActiveTab('squads')
                showToast(`Squad "${data.name}" created`)
                await loadUserProfile()
            }
        } finally {
            setModalSaving(false)
        }
    }

    const handleJoinSquad = async () => {
        if (!joinCode.trim() || !userId) return
        setModalSaving(true)
        setModalError('')
        try {
            const { data: squad, error: fetchErr } = await supabase
                .from('squads')
                .select('id, name')
                .eq('invite_code', joinCode.trim().toUpperCase())
                .maybeSingle()

            if (fetchErr || !squad) {
                setModalError('Invalid invite code.')
                return
            }

            const { error: joinErr } = await supabase
                .from('squad_members')
                .insert({ squad_id: squad.id, user_id: userId })

            if (joinErr) {
                setModalError('You may already be in this squad.')
            } else {
                setJoinCode('')
                setSquadsRefreshKey((prev) => prev + 1)
                setModalView('none')
                setActiveTab('squads')
                showToast(`Joined "${squad.name}"`)
                await loadUserProfile()
            }
        } finally {
            setModalSaving(false)
        }
    }

    const handleCreateChallenge = async () => {
        if (!newChallengeTitle.trim() || !userId) return
        setModalSaving(true)
        setModalError('')
        try {
            const start = new Date()
            const end = new Date(
                start.getFullYear(),
                start.getMonth(),
                start.getDate() + newChallengeDays
            )

            const { error } = await supabase.from('challenges').insert({
                creator_id: userId,
                title: newChallengeTitle.trim(),
                description: newChallengeDesc.trim(),
                goal_type: 'consistency',
                goal_value: newChallengeDays,
                start_date: getLocalDateString(start),
                end_date: getLocalDateString(end),
            })

            if (error) {
                setModalError(error.message)
                return
            }

            setNewChallengeTitle('')
            setNewChallengeDesc('')
            setChallengesRefreshKey((prev) => prev + 1)
            setModalView('none')
            setActiveTab('challenges')
            showToast('Challenge created')
            await loadUserProfile()
        } finally {
            setModalSaving(false)
        }
    }

    const handleInviteFriend = async () => {
        try {
            const inviteUrl = `${window.location.origin}/register`
            if (navigator?.clipboard?.writeText) {
                await navigator.clipboard.writeText(inviteUrl)
                showToast('Invite link copied')
            } else {
                showToast('Share /register to invite a partner')
            }
        } catch {
            showToast('Share /register to invite a partner')
        }
    }

    const filteredActivities = useMemo(() => {
        return activities.filter((act) => {
            if (feedFilter === 'All') return true
            if (feedFilter === 'Milestones') return act.type === 'streak_milestone'
            if (feedFilter === 'Protocol Adopts') return act.type === 'protocol_adopt'
            if (feedFilter === 'Badge Unlocks') return act.type === 'badge_unlock'
            return true
        })
    }, [activities, feedFilter])

    const onlineCount = useMemo(() => {
        return followedPartners.filter((p) => p.current_streak > 0).length
    }, [followedPartners])

    const findMembersCard = (
        <SectionCard
            title="Find People"
            icon={<Search className="w-4 h-4" />}
            action={
                hasSearched ? (
                    <span className="text-xs font-medium text-[var(--hv-mute)] tabular-nums">
                        {searchResults.length}
                    </span>
                ) : undefined
            }
        >
            <div className="space-y-4">
                <div className="flex space-x-2">
                    <Input
                        ref={memberSearchInputRef}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search usernames..."
                        aria-label="Search usernames"
                        className="text-xs h-9"
                        onKeyDown={(e) => e.key === 'Enter' && searchUsers()}
                    />
                    <button
                        type="button"
                        onClick={searchUsers}
                        disabled={isSearching}
                        className="bg-[var(--hv-btn-bg)] hover:opacity-90 text-[var(--hv-btn-ink)] p-2 rounded-full h-9 w-9 flex items-center justify-center shrink-0 cursor-pointer transition-opacity"
                        aria-label="Search users"
                    >
                        {isSearching ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                            <Search className="w-4 h-4" />
                        )}
                    </button>
                </div>

                {isSearching ? (
                    <LoadingSkeleton rows={1} />
                ) : searchResults.length === 0 ? (
                    <EmptyState
                        icon={<UserPlus className="w-5 h-5" />}
                        title={hasSearched ? 'No matching profiles' : 'Discover training partners'}
                        description={
                            hasSearched
                                ? 'No public profiles matched your search query.'
                                : 'Search by display name or username to follow public profiles and compare streaks.'
                        }
                        className="px-4 py-6"
                        action={
                            hasSearched ? (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={clearMemberSearch}
                                    className="text-xs"
                                >
                                    Clear search
                                </Button>
                            ) : (
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => memberSearchInputRef.current?.focus()}
                                    className="text-xs"
                                >
                                    Search profiles
                                </Button>
                            )
                        }
                    />
                ) : (
                    <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                        {searchResults.map((user) => (
                            <div
                                key={user.id}
                                className="flex items-center justify-between p-3 bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-2xl gap-2"
                            >
                                <div className="flex items-center space-x-2.5 min-w-0">
                                    <div className="w-8 h-8 rounded-full bg-[image:var(--hv-grad)] flex items-center justify-center text-xs font-bold text-[#1d3a35] shrink-0">
                                        {(user.display_name || '?').charAt(0).toUpperCase()}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold text-[var(--hv-text)] truncate">
                                            {user.display_name || 'Account'}
                                        </p>
                                        {user.bio && (
                                            <p className="text-[11px] text-[var(--hv-mute)] truncate max-w-[140px]">
                                                {user.bio}
                                            </p>
                                        )}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    className={cn(
                                        'h-7 px-3 rounded-full text-[11px] font-semibold cursor-pointer shrink-0 border transition-colors',
                                        user.is_following
                                            ? 'border-[var(--hv-badge-border)] text-[var(--hv-accent-ink)] bg-[var(--hv-badge-bg)]'
                                            : 'bg-[var(--hv-btn-bg)] hover:opacity-90 text-[var(--hv-btn-ink)] border-[var(--hv-btn-bg)]'
                                    )}
                                    onClick={() => toggleFollow(user.id)}
                                >
                                    {user.is_following ? 'Following' : 'Follow'}
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </SectionCard>
    )

    return (
        <Window strong className="space-y-6 relative">
            <PageHeader
                title="Community"
                subtitle="Stay accountable with friends, squads, and consistency challenges."
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                                setModalError('')
                                setModalView('challenge-create')
                            }}
                            className="rounded-full text-xs"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            <span>New challenge</span>
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                                setModalError('')
                                setModalView('squad-create')
                            }}
                            className="rounded-full text-xs"
                        >
                            <Users className="w-3.5 h-3.5 text-[var(--hv-accent-ink)]" />
                            <span>New squad</span>
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                                setModalError('')
                                setModalView('squad-join')
                            }}
                            className="rounded-full text-xs"
                        >
                            <KeyRound className="w-3.5 h-3.5 text-[var(--hv-accent-warm)]" />
                            <span>Join squad</span>
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={handleInviteFriend}
                            className="rounded-full text-xs"
                        >
                            <Share2 className="w-3.5 h-3.5 text-[var(--hv-accent-ink)]" />
                            <span>Invite</span>
                        </Button>
                    </div>
                }
            />

            {/* Summary Stats & Partner Streaks */}
            <div className="space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    <StatTile
                        label="Streak"
                        value={`${myStreak} ${myStreak === 1 ? 'Day' : 'Days'}`}
                        sublabel="Active logging streak"
                        icon={<Flame className="w-4 h-4" />}
                        tone="ember"
                    />
                    <StatTile
                        label={`Level ${userProfile?.level || 1}`}
                        value={`${userProfile?.xp || 0} XP`}
                        sublabel="Consistency experience"
                        icon={<Award className="w-4 h-4" />}
                    />
                    <StatTile
                        label="Active Challenges"
                        value={activeChallengesCount}
                        sublabel="Open & ongoing"
                        icon={<Trophy className="w-4 h-4" />}
                        tone="teal"
                    />
                    <StatTile
                        label="Your Squads"
                        value={squadsCount}
                        sublabel="Joined accountability groups"
                        icon={<Users className="w-4 h-4" />}
                    />
                </div>

                <SectionCard padding="sm">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs font-semibold text-[var(--hv-text)] shrink-0">
                            Partner Streaks ({followedPartners.length})
                        </span>

                        {followedPartners.length > 0 ? (
                            <div className="flex items-center space-x-3 overflow-x-auto py-0.5">
                                <div className="flex -space-x-2">
                                    {followedPartners.slice(0, 5).map((partner) => (
                                        <div
                                            key={partner.id}
                                            title={`${partner.display_name} • Streak: ${partner.current_streak}d`}
                                            className="w-7 h-7 rounded-full bg-[image:var(--hv-grad)] border border-[var(--hv-glass-strong)] flex items-center justify-center text-[11px] font-bold text-[#1d3a35] relative uppercase"
                                        >
                                            {(partner.display_name || '?').charAt(0)}
                                            {partner.current_streak > 0 && (
                                                <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-[#e3fbb0] border border-[var(--hv-glass-strong)]" />
                                            )}
                                        </div>
                                    ))}
                                </div>
                                <span className="text-xs text-[var(--hv-mute)] tabular-nums">
                                    {onlineCount} active &bull; {followedPartners.length} partners
                                </span>
                            </div>
                        ) : (
                            <span className="text-xs text-[var(--hv-mute)]">
                                0 partners followed yet &mdash; search usernames to connect
                            </span>
                        )}
                    </div>
                </SectionCard>
            </div>

            {activeTab === 'feed' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className="lg:col-span-8 min-w-0">
                        <SectionCard
                            title="Activity Feed"
                            action={
                                <span className="text-xs font-medium text-[var(--hv-mute)] tabular-nums">
                                    {filteredActivities.length}{' '}
                                    {filteredActivities.length === 1 ? 'update' : 'updates'}
                                </span>
                            }
                        >
                            <div className="space-y-5">
                                <div className="flex space-x-1.5 overflow-x-auto pb-1">
                                    {(
                                        ['All', 'Milestones', 'Protocol Adopts', 'Badge Unlocks'] as const
                                    ).map((filter) => (
                                        <button
                                            type="button"
                                            key={filter}
                                            onClick={() => setFeedFilter(filter)}
                                            className={cn(
                                                'px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer',
                                                feedFilter === filter
                                                    ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)] border-[var(--hv-btn-bg)]'
                                                    : 'bg-[var(--hv-pill-bg)] border-[var(--hv-pill-border)] text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)]'
                                            )}
                                        >
                                            {filter}
                                        </button>
                                    ))}
                                </div>

                                {isLoading ? (
                                    <LoadingSkeleton rows={3} />
                                ) : loadError ? (
                                    <ErrorState message={loadError} onRetry={loadFeed} />
                                ) : filteredActivities.length === 0 ? (
                                    <EmptyState
                                        icon={<Users className="w-5 h-5" />}
                                        title={
                                            feedFilter === 'All'
                                                ? 'No activity yet'
                                                : `No ${feedFilter.toLowerCase()} yet`
                                        }
                                        description={
                                            feedFilter === 'All'
                                                ? 'Follow training partners to see their streaks and milestones, or start a community challenge.'
                                                : 'Switch back to All to see other recent community updates.'
                                        }
                                        action={
                                            feedFilter === 'All' ? (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    onClick={() => {
                                                        setModalError('')
                                                        setModalView('challenge-create')
                                                    }}
                                                    className="text-xs"
                                                >
                                                    <Plus className="w-3.5 h-3.5" />
                                                    <span>New challenge</span>
                                                </Button>
                                            ) : (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => setFeedFilter('All')}
                                                    className="text-xs"
                                                >
                                                    Show all activity
                                                </Button>
                                            )
                                        }
                                    />
                                ) : (
                                    <div className="space-y-4">
                                        {filteredActivities.map((act) => (
                                            <InteractiveFeedItem
                                                key={act.id}
                                                activity={act}
                                                currentUserId={userId || ''}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>
                        </SectionCard>
                    </div>

                    <div className="lg:col-span-4 min-w-0 space-y-6">{findMembersCard}</div>
                </div>
            )}

            {activeTab === 'leaderboard' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className="lg:col-span-8 min-w-0">
                        <SectionCard>
                            <Leaderboard />
                        </SectionCard>
                    </div>
                    <div className="lg:col-span-4 min-w-0">{findMembersCard}</div>
                </div>
            )}

            {activeTab === 'squads' && (
                <SectionCard>
                    <SquadsTab
                        key={squadsRefreshKey}
                        onSquadsCountChange={setSquadsCount}
                    />
                </SectionCard>
            )}

            {activeTab === 'challenges' && (
                <SectionCard>
                    <CommunityChallenges
                        key={challengesRefreshKey}
                        onChallengeChange={loadUserProfile}
                        onCountChange={setActiveChallengesCount}
                    />
                </SectionCard>
            )}

            {/* Creation Modals */}
            {modalView !== 'none' && (
                <>
                    <div
                        onClick={() => setModalView('none')}
                        className="fixed inset-0 bg-[var(--hv-overlay)] z-50"
                    />
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Community action dialog"
                        className="hv-glass hv-strong fixed left-1/2 -translate-x-1/2 top-[18%] sm:top-[22%] w-[calc(100%-2rem)] max-w-md rounded-[28px] p-6 z-50 text-[var(--hv-text)]"
                    >
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-base font-semibold text-[var(--hv-text)]">
                                {modalView === 'squad-create' && 'Create Squad'}
                                {modalView === 'squad-join' && 'Join via Invite Code'}
                                {modalView === 'challenge-create' && 'Create Challenge'}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setModalView('none')}
                                className="text-[var(--hv-mute)] hover:text-[var(--hv-text)] cursor-pointer"
                                aria-label="Close modal"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {modalView === 'squad-create' && (
                            <div className="space-y-4">
                                <Input
                                    value={newSquadName}
                                    onChange={(e) => setNewSquadName(e.target.value)}
                                    placeholder="Squad Name"
                                    className="text-xs"
                                />
                                <Input
                                    value={newSquadDesc}
                                    onChange={(e) => setNewSquadDesc(e.target.value)}
                                    placeholder="Goal / Description"
                                    className="text-xs"
                                />
                                {modalError && (
                                    <p
                                        role="alert"
                                        className="text-xs text-[var(--hv-destructive-text)] bg-[var(--hv-destructive-bg)] border border-[var(--hv-destructive-border)] p-2.5 rounded-2xl text-center font-medium"
                                    >
                                        {modalError}
                                    </p>
                                )}
                                <Button
                                    type="button"
                                    onClick={handleCreateSquad}
                                    disabled={modalSaving || !newSquadName.trim()}
                                    className="w-full text-xs h-10"
                                >
                                    {modalSaving ? (
                                        <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                                    ) : (
                                        'Create squad'
                                    )}
                                </Button>
                            </div>
                        )}

                        {modalView === 'squad-join' && (
                            <div className="space-y-4">
                                <Input
                                    value={joinCode}
                                    onChange={(e) => setJoinCode(e.target.value)}
                                    placeholder="ENTER 6-CHARACTER CODE"
                                    className="text-xs font-mono uppercase tracking-widest text-center"
                                    maxLength={6}
                                />
                                {modalError && (
                                    <p
                                        role="alert"
                                        className="text-xs text-[var(--hv-destructive-text)] bg-[var(--hv-destructive-bg)] border border-[var(--hv-destructive-border)] p-2.5 rounded-2xl text-center font-medium"
                                    >
                                        {modalError}
                                    </p>
                                )}
                                <Button
                                    type="button"
                                    onClick={handleJoinSquad}
                                    disabled={modalSaving || joinCode.length < 6}
                                    className="w-full text-xs h-10"
                                >
                                    {modalSaving ? (
                                        <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                                    ) : (
                                        'Join squad'
                                    )}
                                </Button>
                            </div>
                        )}

                        {modalView === 'challenge-create' && (
                            <div className="space-y-4">
                                <Input
                                    value={newChallengeTitle}
                                    onChange={(e) => setNewChallengeTitle(e.target.value)}
                                    placeholder="Challenge Title"
                                    className="text-xs"
                                />
                                <Input
                                    value={newChallengeDesc}
                                    onChange={(e) => setNewChallengeDesc(e.target.value)}
                                    placeholder="Description / Requirements"
                                    className="text-xs"
                                />
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-[var(--hv-mute)] font-medium">Duration</span>
                                    <select
                                        value={newChallengeDays}
                                        onChange={(e) =>
                                            setNewChallengeDays(parseInt(e.target.value, 10))
                                        }
                                        className="bg-[var(--hv-input-bg)] border border-[var(--hv-input-border)] rounded-full px-3 py-1.5 text-xs text-[var(--hv-text)] focus:outline-none focus:border-[var(--hv-ring)]"
                                    >
                                        <option value={3} className="bg-[var(--popover)] text-[var(--popover-foreground)]">3 days</option>
                                        <option value={7} className="bg-[var(--popover)] text-[var(--popover-foreground)]">7 days</option>
                                        <option value={14} className="bg-[var(--popover)] text-[var(--popover-foreground)]">14 days</option>
                                        <option value={30} className="bg-[var(--popover)] text-[var(--popover-foreground)]">30 days</option>
                                    </select>
                                </div>
                                {modalError && (
                                    <p
                                        role="alert"
                                        className="text-xs text-[var(--hv-destructive-text)] bg-[var(--hv-destructive-bg)] border border-[var(--hv-destructive-border)] p-2.5 rounded-2xl text-center font-medium"
                                    >
                                        {modalError}
                                    </p>
                                )}
                                <Button
                                    type="button"
                                    onClick={handleCreateChallenge}
                                    disabled={modalSaving || !newChallengeTitle.trim()}
                                    className="w-full text-xs h-10"
                                >
                                    {modalSaving ? (
                                        <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                                    ) : (
                                        'Create challenge'
                                    )}
                                </Button>
                            </div>
                        )}
                    </div>
                </>
            )}
        </Window>
    )
}
