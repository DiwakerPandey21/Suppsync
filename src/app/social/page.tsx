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
    Check,
    UserPlus,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PageContainer } from '@/components/ui/page-container'
import { PageHeader } from '@/components/ui/page-header'
import { SectionCard } from '@/components/ui/section-card'
import { StatTile } from '@/components/ui/stat-tile'
import { EmptyState } from '@/components/ui/empty-state'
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

function generateInviteCode(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()
    }
    return Math.floor(100000 + (Date.now() % 900000)).toString()
}

export default function SocialPage() {
    const [supabase] = useState(() => createClient())
    const [activities, setActivities] = useState<Activity[]>([])
    const [searchQuery, setSearchQuery] = useState('')
    const [hasSearched, setHasSearched] = useState(false)
    const [searchResults, setSearchResults] = useState<SearchResult[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [isSearching, setIsSearching] = useState(false)

    const [userId, setUserId] = useState<string | null>(null)
    const [userProfile, setUserProfile] = useState<{ xp: number; level: number } | null>(null)
    const [myStreak, setMyStreak] = useState(0)
    const [activeChallengesCount, setActiveChallengesCount] = useState(0)
    const [followedPartners, setFollowedPartners] = useState<PartnerProfile[]>([])

    const [feedFilter, setFeedFilter] = useState<'All' | 'Milestones' | 'Protocol Adopts' | 'Badge Unlocks'>('All')
    const [modalView, setModalView] = useState<'none' | 'squad-create' | 'squad-join' | 'challenge-create'>('none')

    const [newSquadName, setNewSquadName] = useState('')
    const [newSquadDesc, setNewSquadDesc] = useState('')
    const [joinCode, setJoinCode] = useState('')
    const [newChallengeTitle, setNewChallengeTitle] = useState('')
    const [newChallengeDesc, setNewChallengeDesc] = useState('')
    const [newChallengeDays, setNewChallengeDays] = useState(7)

    const [modalSaving, setModalSaving] = useState(false)
    const [modalError, setModalError] = useState('')
    const [modalSuccessMsg, setModalSuccessMsg] = useState('')
    const [inviteNotice, setInviteNotice] = useState<string | null>(null)

    const [squadsRefreshKey, setSquadsRefreshKey] = useState(0)
    const [challengesRefreshKey, setChallengesRefreshKey] = useState(0)

    const memberSearchInputRef = useRef<HTMLInputElement>(null)

    const loadUserProfile = useCallback(async () => {
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return
            setUserId(user.id)

            const today = new Date()
            const todayStr = getLocalDateString(today)
            const sixtyDaysAgo = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 60)
            const startStr = getLocalDateString(sixtyDaysAgo)

            const [profileRow, logsRes, activeChalRes, followsRes] = await Promise.all([
                ensureUserProfile(supabase, user),
                supabase
                    .from('logs')
                    .select('log_date')
                    .eq('user_id', user.id)
                    .eq('status', 'taken')
                    .gte('log_date', startStr),
                supabase
                    .from('challenge_participants')
                    .select('challenge_id, challenges!inner(id)', { count: 'exact', head: true })
                    .eq('user_id', user.id)
                    .gte('challenges.end_date', todayStr),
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

            if (activeChalRes.error) {
                console.warn('Could not count active challenges:', activeChalRes.error)
                setActiveChallengesCount(0)
            } else {
                setActiveChallengesCount(activeChalRes.count || 0)
            }

            const followIds = (followsRes.data || []).map((f) => f.following_id).filter(Boolean)

            if (followIds.length > 0) {
                const { data: followedProfiles } = await supabase
                    .from('profiles')
                    .select('id, display_name, current_streak')
                    .in('id', followIds)

                setFollowedPartners(
                    (followedProfiles || []).map((p) => ({
                        id: p.id,
                        display_name: p.display_name || 'Partner',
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
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const { data: following } = await supabase
                .from('follows')
                .select('following_id')
                .eq('follower_id', user.id)

            const followIds = (following || []).map((f) => f.following_id).filter(Boolean)
            followIds.push(user.id)

            if (followIds.length > 0) {
                const { data: acts } = await supabase
                    .from('activities')
                    .select('*')
                    .in('user_id', followIds)
                    .order('created_at', { ascending: false })
                    .limit(30)

                const safeActs = Array.isArray(acts) ? (acts as Activity[]) : []
                const userIds = [...new Set(safeActs.map((a) => a.user_id).filter(Boolean))]
                const { data: profiles } =
                    userIds.length > 0
                        ? await supabase.from('profiles').select('id, display_name').in('id', userIds)
                        : { data: [] }

                const nameMap = new Map(
                    (profiles || []).map((p) => [p.id as string, (p.display_name as string) || 'Member'])
                )

                setActivities(
                    safeActs.map((a) => ({
                        ...a,
                        payload: a.payload && typeof a.payload === 'object' ? a.payload : null,
                        display_name: nameMap.get(a.user_id) || 'Member',
                    }))
                )
            }
        } catch (err) {
            console.error('Failed to load social feed:', err)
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
                .select('id, display_name, bio')
                .eq('is_public', true)
                .ilike('display_name', `%${trimmed}%`)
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
                    display_name: p.display_name || 'Member',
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
            await supabase.from('follows').delete().eq('follower_id', userId).eq('following_id', targetId)
        } else {
            await supabase.from('follows').insert({ follower_id: userId, following_id: targetId })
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
                setModalSuccessMsg(`Squad "${data.name}" created.`)
                setSquadsRefreshKey((prev) => prev + 1)
                setTimeout(() => {
                    setModalView('none')
                    setModalSuccessMsg('')
                }, 1200)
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
                setModalSuccessMsg(`Joined "${squad.name}".`)
                setSquadsRefreshKey((prev) => prev + 1)
                setTimeout(() => {
                    setModalView('none')
                    setModalSuccessMsg('')
                }, 1200)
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
            const end = new Date()
            end.setDate(end.getDate() + newChallengeDays)

            const { error } = await supabase.from('challenges').insert({
                creator_id: userId,
                title: newChallengeTitle.trim(),
                description: newChallengeDesc.trim(),
                goal_type: 'consistency',
                goal_value: newChallengeDays,
                start_date: start.toLocaleDateString('en-CA'),
                end_date: end.toLocaleDateString('en-CA'),
            })

            if (error) {
                setModalError(error.message)
                return
            }

            setNewChallengeTitle('')
            setNewChallengeDesc('')
            setModalSuccessMsg('Challenge created.')
            setChallengesRefreshKey((prev) => prev + 1)
            await loadUserProfile()
            setTimeout(() => {
                setModalView('none')
                setModalSuccessMsg('')
            }, 1200)
        } finally {
            setModalSaving(false)
        }
    }

    const handleInviteFriend = async () => {
        try {
            const inviteUrl = `${window.location.origin}/register`
            if (navigator?.clipboard?.writeText) {
                await navigator.clipboard.writeText(inviteUrl)
                setInviteNotice('Invite link copied to clipboard.')
            } else {
                setInviteNotice('Share this link: /register')
            }
        } catch {
            setInviteNotice('Unable to access clipboard. Share /register directly.')
        } finally {
            setTimeout(() => setInviteNotice(null), 3500)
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

    return (
        <PageContainer className="px-0 sm:px-0 lg:px-0 space-y-6 pb-24 relative">
            {inviteNotice && (
                <div className="fixed bottom-28 lg:bottom-8 left-1/2 -translate-x-1/2 z-50 bg-[#2D4B3A] border border-[#1A2E23]/20 px-4 py-2 rounded-xl text-xs text-[#F6F1E5] flex items-center space-x-2 shadow-xl">
                    <Check className="w-4 h-4 text-[#E4EBE0] shrink-0" />
                    <span>{inviteNotice}</span>
                </div>
            )}

            <PageHeader
                title="Community"
                subtitle="Stay accountable with friends, squads, and consistency challenges."
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                setModalError('')
                                setModalSuccessMsg('')
                                setModalView('challenge-create')
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] text-xs font-semibold transition-colors cursor-pointer"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            <span>New Challenge</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setModalError('')
                                setModalSuccessMsg('')
                                setModalView('squad-create')
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FCF9F2] border border-[#2D4B3A]/25 hover:bg-[#E4EBE0] text-[#2D4B3A] text-xs font-semibold transition-colors cursor-pointer"
                        >
                            <Users className="w-3.5 h-3.5 text-[#445642]" />
                            <span>New Squad</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setModalError('')
                                setModalSuccessMsg('')
                                setModalView('squad-join')
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FCF9F2] border border-[#2D4B3A]/25 hover:bg-[#E4EBE0] text-[#2D4B3A] text-xs font-semibold transition-colors cursor-pointer"
                        >
                            <KeyRound className="w-3.5 h-3.5 text-[#2D4B3A]" />
                            <span>Join Squad</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleInviteFriend}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FCF9F2] border border-[#2D4B3A]/25 hover:bg-[#E4EBE0] text-[#2D4B3A] text-xs font-semibold transition-colors cursor-pointer"
                        >
                            <Share2 className="w-3.5 h-3.5 text-[#445642]" />
                            <span>Invite</span>
                        </button>
                    </div>
                }
            />

            {/* Summary Stats & Partner Streaks */}
            <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                        value={`${activeChallengesCount} Joined`}
                        sublabel="Ongoing challenge entries"
                        icon={<Trophy className="w-4 h-4" />}
                        tone="teal"
                    />
                </div>

                <SectionCard padding="sm">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs font-semibold text-[#2D4B3A] shrink-0">
                            Partner Streaks ({followedPartners.length})
                        </span>

                        {followedPartners.length > 0 ? (
                            <div className="flex items-center space-x-3 overflow-x-auto py-0.5">
                                <div className="flex -space-x-2">
                                    {followedPartners.slice(0, 5).map((partner) => (
                                        <div
                                            key={partner.id}
                                            title={`${partner.display_name} • Streak: ${partner.current_streak}d`}
                                            className="w-7 h-7 rounded-full bg-[#2D4B3A] border border-[#FCF9F2] flex items-center justify-center text-[11px] font-bold text-[#F6F1E5] relative uppercase"
                                        >
                                            {(partner.display_name || '?').charAt(0)}
                                            {partner.current_streak > 0 && (
                                                <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-[#C79672] border border-[#FCF9F2]" />
                                            )}
                                        </div>
                                    ))}
                                </div>
                                <span className="text-xs text-[#4A5D4D]">
                                    {onlineCount} active &bull; {followedPartners.length} partners
                                </span>
                            </div>
                        ) : (
                            <span className="text-xs text-[#4A5D4D]">
                                0 partners followed yet &mdash; search members below to connect
                            </span>
                        )}
                    </div>
                </SectionCard>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column */}
                <div className="lg:col-span-3 space-y-6 md:order-1 min-w-0">
                    <SectionCard>
                        <Leaderboard />
                    </SectionCard>

                    <SectionCard
                        title="Find Members"
                        icon={<Search className="w-4 h-4 text-[#4A5D4D]" />}
                        action={
                            hasSearched ? (
                                <span className="text-xs font-medium text-[#4A5D4D]">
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
                                    className="text-xs rounded-xl h-9"
                                    onKeyDown={(e) => e.key === 'Enter' && searchUsers()}
                                />
                                <button
                                    type="button"
                                    onClick={searchUsers}
                                    disabled={isSearching}
                                    className="bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] p-2 rounded-xl h-9 w-9 flex items-center justify-center shrink-0 cursor-pointer"
                                    aria-label="Search members"
                                >
                                    {isSearching ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <Search className="w-4 h-4" />
                                    )}
                                </button>
                            </div>

                            {isSearching ? (
                                <div className="flex justify-center py-6">
                                    <Loader2 className="w-5 h-5 animate-spin text-[#2D4B3A]" />
                                </div>
                            ) : searchResults.length === 0 ? (
                                <EmptyState
                                    icon={<UserPlus className="w-5 h-5" />}
                                    title={hasSearched ? 'No matching members' : 'Discover training partners'}
                                    description={
                                        hasSearched
                                            ? 'No public profiles matched your search query.'
                                            : 'Search by display name to follow public members and compare streaks.'
                                    }
                                    className="px-4 py-6 shadow-none bg-[#F6F1E5]/70"
                                    action={
                                        hasSearched ? (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={clearMemberSearch}
                                                className="text-xs"
                                            >
                                                Clear Search
                                            </Button>
                                        ) : (
                                            <Button
                                                type="button"
                                                size="sm"
                                                onClick={() => memberSearchInputRef.current?.focus()}
                                                className="bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] text-xs"
                                            >
                                                Search Members
                                            </Button>
                                        )
                                    }
                                />
                            ) : (
                                <div className="space-y-2.5 max-h-[250px] overflow-y-auto pr-1">
                                    {searchResults.map((user) => (
                                        <div
                                            key={user.id}
                                            className="flex items-center justify-between p-3 bg-[#F6F1E5] border border-[#2D4B3A]/15 rounded-xl gap-2"
                                        >
                                            <div className="flex items-center space-x-2.5 min-w-0">
                                                <div className="w-8 h-8 rounded-full bg-[#2D4B3A] flex items-center justify-center text-xs font-bold text-[#F6F1E5] shrink-0">
                                                    {(user.display_name || '?').charAt(0).toUpperCase()}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-xs font-semibold text-[#2D4B3A] truncate">
                                                        {user.display_name || 'Member'}
                                                    </p>
                                                    {user.bio && (
                                                        <p className="text-[11px] text-[#4A5D4D] truncate max-w-[100px]">
                                                            {user.bio}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                className={cn(
                                                    'h-7 px-3 rounded-lg text-[11px] font-semibold cursor-pointer shrink-0',
                                                    user.is_following
                                                        ? 'border border-[#445642]/30 text-[#445642] bg-[#E4EBE0]'
                                                        : 'bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5]'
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
                </div>

                {/* Center Column */}
                <div className="lg:col-span-6 md:order-2 min-w-0">
                    <SectionCard
                        title="Activity Feed"
                        action={
                            <span className="text-xs font-medium text-[#4A5D4D]">
                                {filteredActivities.length}{' '}
                                {filteredActivities.length === 1 ? 'update' : 'updates'}
                            </span>
                        }
                    >
                        <div className="space-y-5">
                            <div className="flex space-x-1.5 overflow-x-auto pb-1">
                                {(['All', 'Milestones', 'Protocol Adopts', 'Badge Unlocks'] as const).map(
                                    (filter) => (
                                        <button
                                            type="button"
                                            key={filter}
                                            onClick={() => setFeedFilter(filter)}
                                            className={cn(
                                                'px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer',
                                                feedFilter === filter
                                                    ? 'bg-[#2D4B3A] text-[#F6F1E5] border-[#2D4B3A]'
                                                    : 'bg-[#F6F1E5] border-[#2D4B3A]/15 text-[#2D4B3A] hover:bg-[#E4EBE0]'
                                            )}
                                        >
                                            {filter}
                                        </button>
                                    )
                                )}
                            </div>

                            {isLoading ? (
                                <div className="flex justify-center py-16">
                                    <Loader2 className="w-6 h-6 animate-spin text-[#2D4B3A]" />
                                </div>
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
                                            ? 'Follow other members to see their streaks and milestones, or start a community challenge.'
                                            : 'Switch back to All to see other recent community updates.'
                                    }
                                    action={
                                        feedFilter === 'All' ? (
                                            <Button
                                                type="button"
                                                size="sm"
                                                onClick={() => {
                                                    setModalError('')
                                                    setModalSuccessMsg('')
                                                    setModalView('challenge-create')
                                                }}
                                                className="bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] text-xs"
                                            >
                                                <Plus className="w-3.5 h-3.5 mr-1" />
                                                New Challenge
                                            </Button>
                                        ) : (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() => setFeedFilter('All')}
                                                className="text-xs"
                                            >
                                                Show All Activity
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

                {/* Right Column */}
                <div className="md:col-span-2 lg:col-span-3 space-y-6 md:order-3 min-w-0">
                    <SectionCard>
                        <SquadsTab key={squadsRefreshKey} />
                    </SectionCard>

                    <SectionCard>
                        <CommunityChallenges
                            key={challengesRefreshKey}
                            onChallengeChange={loadUserProfile}
                        />
                    </SectionCard>
                </div>
            </div>

            {/* Creation Modals */}
            {modalView !== 'none' && (
                <>
                    <div
                        onClick={() => setModalView('none')}
                        className="fixed inset-0 bg-[#1A2E23]/60 backdrop-blur-sm z-50"
                    />
                    <div className="fixed left-1/2 -translate-x-1/2 top-[18%] sm:top-[24%] w-[calc(100%-2rem)] max-w-md bg-[#FCF9F2] border border-[#2D4B3A]/20 rounded-2xl p-6 z-50 shadow-2xl">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-base font-bold text-[#2D4B3A]">
                                {modalView === 'squad-create' && 'Create Squad'}
                                {modalView === 'squad-join' && 'Join via Invite Code'}
                                {modalView === 'challenge-create' && 'Create Challenge'}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setModalView('none')}
                                className="text-[#4A5D4D] hover:text-[#2D4B3A] cursor-pointer"
                                aria-label="Close modal"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {modalView === 'squad-create' && (
                            <div className="space-y-4">
                                <input
                                    value={newSquadName}
                                    onChange={(e) => setNewSquadName(e.target.value)}
                                    placeholder="Squad Name"
                                    className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl px-4 py-2.5 text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/40"
                                />
                                <input
                                    value={newSquadDesc}
                                    onChange={(e) => setNewSquadDesc(e.target.value)}
                                    placeholder="Goal / Description"
                                    className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl px-4 py-2.5 text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/40"
                                />
                                {modalError && (
                                    <p className="text-xs text-[#7D2A1B] bg-[#9A3422]/10 border border-[#9A3422]/30 p-2 rounded-xl text-center font-medium">
                                        {modalError}
                                    </p>
                                )}
                                {modalSuccessMsg && (
                                    <p className="text-xs text-[#445642] bg-[#E4EBE0] border border-[#445642]/25 p-2 rounded-xl text-center font-medium">
                                        {modalSuccessMsg}
                                    </p>
                                )}
                                <Button
                                    type="button"
                                    onClick={handleCreateSquad}
                                    disabled={modalSaving || !newSquadName.trim()}
                                    className="w-full bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] font-semibold text-xs h-10 rounded-xl cursor-pointer"
                                >
                                    {modalSaving ? (
                                        <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                                    ) : (
                                        'Create Squad'
                                    )}
                                </Button>
                            </div>
                        )}

                        {modalView === 'squad-join' && (
                            <div className="space-y-4">
                                <input
                                    value={joinCode}
                                    onChange={(e) => setJoinCode(e.target.value)}
                                    placeholder="ENTER 6-CHARACTER CODE"
                                    className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl px-4 py-3 text-xs text-[#2D4B3A] font-mono uppercase tracking-widest text-center placeholder:text-[#4A5D4D] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/40"
                                    maxLength={6}
                                />
                                {modalError && (
                                    <p className="text-xs text-[#7D2A1B] bg-[#9A3422]/10 border border-[#9A3422]/30 p-2 rounded-xl text-center font-medium">
                                        {modalError}
                                    </p>
                                )}
                                {modalSuccessMsg && (
                                    <p className="text-xs text-[#445642] bg-[#E4EBE0] border border-[#445642]/25 p-2 rounded-xl text-center font-medium">
                                        {modalSuccessMsg}
                                    </p>
                                )}
                                <Button
                                    type="button"
                                    onClick={handleJoinSquad}
                                    disabled={modalSaving || joinCode.length < 6}
                                    className="w-full bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] font-semibold text-xs h-10 rounded-xl cursor-pointer"
                                >
                                    {modalSaving ? (
                                        <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                                    ) : (
                                        'Join Squad'
                                    )}
                                </Button>
                            </div>
                        )}

                        {modalView === 'challenge-create' && (
                            <div className="space-y-4">
                                <input
                                    value={newChallengeTitle}
                                    onChange={(e) => setNewChallengeTitle(e.target.value)}
                                    placeholder="Challenge Title"
                                    className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl px-4 py-2.5 text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/40"
                                />
                                <input
                                    value={newChallengeDesc}
                                    onChange={(e) => setNewChallengeDesc(e.target.value)}
                                    placeholder="Description / Requirements"
                                    className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl px-4 py-2.5 text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/40"
                                />
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-[#4A5D4D] font-medium">Duration</span>
                                    <select
                                        value={newChallengeDays}
                                        onChange={(e) => setNewChallengeDays(parseInt(e.target.value, 10))}
                                        className="bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl px-3 py-1.5 text-xs text-[#2D4B3A] [color-scheme:light] focus:outline-none"
                                    >
                                        <option value={3}>3 days</option>
                                        <option value={7}>7 days</option>
                                        <option value={14}>14 days</option>
                                        <option value={30}>30 days</option>
                                    </select>
                                </div>
                                {modalError && (
                                    <p className="text-xs text-[#7D2A1B] bg-[#9A3422]/10 border border-[#9A3422]/30 p-2 rounded-xl text-center font-medium">
                                        {modalError}
                                    </p>
                                )}
                                {modalSuccessMsg && (
                                    <p className="text-xs text-[#445642] bg-[#E4EBE0] border border-[#445642]/25 p-2 rounded-xl text-center font-medium">
                                        {modalSuccessMsg}
                                    </p>
                                )}
                                <Button
                                    type="button"
                                    onClick={handleCreateChallenge}
                                    disabled={modalSaving || !newChallengeTitle.trim()}
                                    className="w-full bg-[#9A3422] hover:bg-[#7D2A1B] text-white font-semibold text-xs h-10 rounded-xl cursor-pointer"
                                >
                                    {modalSaving ? (
                                        <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                                    ) : (
                                        'Create Challenge'
                                    )}
                                </Button>
                            </div>
                        )}
                    </div>
                </>
            )}
        </PageContainer>
    )
}
