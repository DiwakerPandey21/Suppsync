'use client'

import { createClient } from '@/utils/supabase/client'
import { useEffect, useState, useMemo, useCallback } from 'react'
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
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Leaderboard } from '@/components/social/leaderboard'
import { CommunityChallenges } from '@/components/social/community-challenges'
import { SquadsTab } from '@/components/social/squads-tab'
import { InteractiveFeedItem } from '@/components/social/interactive-feed'
import { cn } from '@/lib/utils'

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
    const [searchResults, setSearchResults] = useState<SearchResult[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [isSearching, setIsSearching] = useState(false)

    const [userId, setUserId] = useState<string | null>(null)
    const [userProfile, setUserProfile] = useState<{ xp: number; level: number } | null>(null)
    const [myStreak, setMyStreak] = useState(0)
    const [activeChallengesCount, setActiveChallengesCount] = useState(0)
    const [followedPartners, setFollowedPartners] = useState<PartnerProfile[]>([])

    const [feedFilter, setFeedFilter] = useState<'All' | 'Milestones' | 'Protocol Adopts' | 'Badge Unlocks'>('All')
    const [isFabOpen, setIsFabOpen] = useState(false)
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

    const loadUserProfile = useCallback(async () => {
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return
            setUserId(user.id)

            const { data: profile } = await supabase
                .from('profiles')
                .select('xp, level, current_streak')
                .eq('id', user.id)
                .maybeSingle()

            if (profile) {
                setUserProfile({ xp: profile.xp || 0, level: profile.level || 1 })
                setMyStreak(profile.current_streak || 0)
            }

            const { count } = await supabase
                .from('challenge_participants')
                .select('*', { count: 'exact', head: true })
                .eq('user_id', user.id)

            setActiveChallengesCount(count || 0)

            const { data: follows } = await supabase
                .from('follows')
                .select('following_id')
                .eq('follower_id', user.id)

            const followIds = follows?.map((f) => f.following_id) || []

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

            const followIds = following?.map((f) => f.following_id) || []
            followIds.push(user.id)

            if (followIds.length > 0) {
                const { data: acts } = await supabase
                    .from('activities')
                    .select('*')
                    .in('user_id', followIds)
                    .order('created_at', { ascending: false })
                    .limit(30)

                const userIds = [...new Set(acts?.map((a) => a.user_id) || [])]
                const { data: profiles } =
                    userIds.length > 0
                        ? await supabase.from('profiles').select('id, display_name').in('id', userIds)
                        : { data: [] }

                const nameMap = new Map(
                    (profiles || []).map((p) => [p.id as string, (p.display_name as string) || 'Member'])
                )

                setActivities(
                    ((acts as Activity[]) || []).map((a) => ({
                        ...a,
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
        if (!searchQuery.trim()) return
        setIsSearching(true)
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const { data: profiles } = await supabase
                .from('profiles')
                .select('id, display_name, bio')
                .eq('is_public', true)
                .ilike('display_name', `%${searchQuery}%`)
                .neq('id', user.id)
                .limit(10)

            const { data: myFollows } = await supabase
                .from('follows')
                .select('following_id')
                .eq('follower_id', user.id)

            const followSet = new Set(myFollows?.map((f) => f.following_id) || [])

            setSearchResults(
                (profiles || []).map((p) => ({
                    id: p.id,
                    display_name: p.display_name || 'Member',
                    bio: p.bio || '',
                    is_following: followSet.has(p.id),
                }))
            )
        } finally {
            setIsSearching(false)
        }
    }

    const toggleFollow = async (targetId: string) => {
        if (!userId) return

        const result = searchResults.find((r) => r.id === targetId)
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
            setTimeout(() => {
                setModalView('none')
                setModalSuccessMsg('')
            }, 1200)
        } finally {
            setModalSaving(false)
        }
    }

    const handleInviteFriend = () => {
        const inviteUrl = `${window.location.origin}/register`
        navigator.clipboard.writeText(inviteUrl)
        setInviteNotice('Invite link copied to clipboard.')
        setTimeout(() => setInviteNotice(null), 3500)
        setIsFabOpen(false)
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
        <div className="flex min-h-screen flex-col pt-8 pb-32 px-6 max-w-6xl mx-auto w-full relative">
            {inviteNotice && (
                <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 bg-slate-900 border border-emerald-500/30 px-4 py-2 rounded-xl text-xs text-emerald-300 flex items-center space-x-2 shadow-xl">
                    <Check className="w-4 h-4" />
                    <span>{inviteNotice}</span>
                </div>
            )}

            {/* Header */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#0f172a] p-6 mb-8">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                    <div>
                        <h1 className="text-2xl font-bold text-white tracking-tight">Community</h1>
                        <p className="text-xs text-slate-400 mt-1">
                            Stay accountable with friends, squads, and consistency challenges.
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-3 items-center">
                        <div className="bg-slate-900 border border-white/[0.06] rounded-xl p-3 flex items-center space-x-3">
                            <div className="w-9 h-9 rounded-full bg-orange-500/10 flex items-center justify-center border border-orange-500/25">
                                <Flame className="w-4 h-4 text-orange-400" />
                            </div>
                            <div>
                                <p className="text-[11px] text-slate-400">Streak</p>
                                <p className="text-sm font-bold text-white">{myStreak} Days</p>
                            </div>
                        </div>

                        <div className="bg-slate-900 border border-white/[0.06] rounded-xl p-3 flex items-center space-x-3">
                            <div className="w-9 h-9 rounded-full bg-amber-500/10 flex items-center justify-center border border-amber-500/25">
                                <Award className="w-4 h-4 text-yellow-400" />
                            </div>
                            <div>
                                <p className="text-[11px] text-slate-400">Level {userProfile?.level || 1}</p>
                                <p className="text-sm font-bold text-white">{userProfile?.xp || 0} XP</p>
                            </div>
                        </div>

                        <div className="bg-slate-900 border border-white/[0.06] rounded-xl p-3 flex items-center space-x-3">
                            <div className="w-9 h-9 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/25">
                                <Trophy className="w-4 h-4 text-blue-400" />
                            </div>
                            <div>
                                <p className="text-[11px] text-slate-400">Challenges</p>
                                <p className="text-sm font-bold text-white">{activeChallengesCount} Joined</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex items-center space-x-4 mt-5 pt-4 border-t border-white/[0.06]">
                    <span className="text-xs font-medium text-slate-400">Partner Streaks</span>

                    {followedPartners.length > 0 ? (
                        <div className="flex items-center space-x-3 overflow-x-auto py-0.5">
                            <div className="flex -space-x-2">
                                {followedPartners.slice(0, 5).map((partner) => (
                                    <div
                                        key={partner.id}
                                        title={`${partner.display_name} • Streak: ${partner.current_streak}d`}
                                        className="w-7 h-7 rounded-full bg-slate-800 border border-white/[0.12] flex items-center justify-center text-[11px] font-bold text-white relative uppercase"
                                    >
                                        {partner.display_name.charAt(0)}
                                        {partner.current_streak > 0 && (
                                            <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-500 border border-slate-950" />
                                        )}
                                    </div>
                                ))}
                            </div>
                            <span className="text-xs text-slate-400">
                                {onlineCount} active &bull; {followedPartners.length} partners
                            </span>
                        </div>
                    ) : (
                        <span className="text-xs text-slate-500">No partners followed yet</span>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column */}
                <div className="lg:col-span-3 space-y-6 md:order-1">
                    <div className="bg-[#0f172a] border border-white/[0.08] rounded-2xl p-5">
                        <Leaderboard />
                    </div>

                    <div className="bg-[#0f172a] border border-white/[0.08] rounded-2xl p-5 space-y-4">
                        <div className="flex items-center space-x-2 pb-2 border-b border-white/[0.06]">
                            <Search className="w-4 h-4 text-slate-400" />
                            <h3 className="text-sm font-semibold text-white">Find Members</h3>
                        </div>

                        <div className="flex space-x-2">
                            <Input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search usernames..."
                                className="bg-slate-950 border-white/[0.08] text-xs text-white placeholder:text-slate-500 rounded-xl h-9"
                                onKeyDown={(e) => e.key === 'Enter' && searchUsers()}
                            />
                            <button
                                onClick={searchUsers}
                                disabled={isSearching}
                                className="bg-blue-600 hover:bg-blue-500 text-white p-2 rounded-xl h-9 w-9 flex items-center justify-center shrink-0 cursor-pointer"
                                aria-label="Search members"
                            >
                                {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                            </button>
                        </div>

                        <div className="space-y-2.5 max-h-[250px] overflow-y-auto pr-1">
                            {searchResults.map((user) => (
                                <div
                                    key={user.id}
                                    className="flex items-center justify-between p-3 bg-slate-900/60 border border-white/[0.06] rounded-xl"
                                >
                                    <div className="flex items-center space-x-2.5 min-w-0">
                                        <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-xs font-bold text-white shrink-0">
                                            {user.display_name.charAt(0).toUpperCase()}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs font-semibold text-white truncate">
                                                {user.display_name}
                                            </p>
                                            {user.bio && (
                                                <p className="text-[11px] text-slate-400 truncate max-w-[100px]">
                                                    {user.bio}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    <button
                                        className={cn(
                                            'h-7 px-3 rounded-lg text-[11px] font-medium cursor-pointer',
                                            user.is_following
                                                ? 'border border-emerald-500/30 text-emerald-400 bg-emerald-500/10'
                                                : 'bg-blue-600 hover:bg-blue-500 text-white'
                                        )}
                                        onClick={() => toggleFollow(user.id)}
                                    >
                                        {user.is_following ? 'Following' : 'Follow'}
                                    </button>
                                </div>
                            ))}
                            {searchQuery && searchResults.length === 0 && !isSearching && (
                                <p className="text-xs text-slate-500 text-center py-4">No members matched your search.</p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Center Column */}
                <div className="lg:col-span-6 space-y-6 md:order-2">
                    <div className="flex space-x-1.5 overflow-x-auto pb-1">
                        {(['All', 'Milestones', 'Protocol Adopts', 'Badge Unlocks'] as const).map((filter) => (
                            <button
                                key={filter}
                                onClick={() => setFeedFilter(filter)}
                                className={cn(
                                    'px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer',
                                    feedFilter === filter
                                        ? 'bg-white text-black border-white'
                                        : 'bg-slate-900 border-white/[0.08] text-slate-400 hover:text-white'
                                )}
                            >
                                {filter}
                            </button>
                        ))}
                    </div>

                    <div className="space-y-4">
                        {isLoading ? (
                            <div className="flex justify-center py-16">
                                <Loader2 className="w-6 h-6 animate-spin text-slate-500" />
                            </div>
                        ) : filteredActivities.length === 0 ? (
                            <div className="text-center py-16 border border-white/[0.08] bg-[#0f172a] rounded-2xl p-6">
                                <Users className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                                <h4 className="text-sm font-semibold text-white">No activity yet</h4>
                                <p className="text-xs text-slate-400 mt-1.5 max-w-sm mx-auto">
                                    Follow other members to see their streaks and milestones, or join a squad.
                                </p>
                            </div>
                        ) : (
                            filteredActivities.map((act) => (
                                <InteractiveFeedItem
                                    key={act.id}
                                    activity={act}
                                    currentUserId={userId || ''}
                                />
                            ))
                        )}
                    </div>
                </div>

                {/* Right Column */}
                <div className="md:col-span-2 lg:col-span-3 space-y-6 md:order-3">
                    <div className="bg-[#0f172a] border border-white/[0.08] rounded-2xl p-5">
                        <SquadsTab key={squadsRefreshKey} />
                    </div>

                    <div className="bg-[#0f172a] border border-white/[0.08] rounded-2xl p-5">
                        <CommunityChallenges key={challengesRefreshKey} />
                    </div>
                </div>
            </div>

            {/* Creation Modals */}
            {modalView !== 'none' && (
                <>
                    <div
                        onClick={() => setModalView('none')}
                        className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50"
                    />
                    <div className="fixed inset-x-4 top-[20%] md:inset-auto md:top-[30%] md:left-1/2 md:-translate-x-1/2 bg-[#0f172a] border border-white/[0.1] rounded-2xl p-6 z-50 max-w-md w-full shadow-2xl mx-auto">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-base font-bold text-white">
                                {modalView === 'squad-create' && 'Create Squad'}
                                {modalView === 'squad-join' && 'Join via Invite Code'}
                                {modalView === 'challenge-create' && 'Create Challenge'}
                            </h3>
                            <button onClick={() => setModalView('none')} className="text-slate-400 hover:text-white">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {modalView === 'squad-create' && (
                            <div className="space-y-4">
                                <input
                                    value={newSquadName}
                                    onChange={(e) => setNewSquadName(e.target.value)}
                                    placeholder="Squad Name"
                                    className="w-full bg-slate-950 border border-white/[0.08] rounded-xl px-4 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500/50"
                                />
                                <input
                                    value={newSquadDesc}
                                    onChange={(e) => setNewSquadDesc(e.target.value)}
                                    placeholder="Goal / Description"
                                    className="w-full bg-slate-950 border border-white/[0.08] rounded-xl px-4 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500/50"
                                />
                                {modalError && (
                                    <p className="text-xs text-red-400 bg-red-950/30 p-2 rounded-xl text-center">
                                        {modalError}
                                    </p>
                                )}
                                {modalSuccessMsg && (
                                    <p className="text-xs text-emerald-400 bg-emerald-950/30 p-2 rounded-xl text-center">
                                        {modalSuccessMsg}
                                    </p>
                                )}
                                <Button
                                    onClick={handleCreateSquad}
                                    disabled={modalSaving || !newSquadName.trim()}
                                    className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs h-10 rounded-xl"
                                >
                                    {modalSaving ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Create Squad'}
                                </Button>
                            </div>
                        )}

                        {modalView === 'squad-join' && (
                            <div className="space-y-4">
                                <input
                                    value={joinCode}
                                    onChange={(e) => setJoinCode(e.target.value)}
                                    placeholder="ENTER 6-CHARACTER CODE"
                                    className="w-full bg-slate-950 border border-white/[0.08] rounded-xl px-4 py-3 text-xs text-white font-mono uppercase tracking-widest text-center focus:outline-none focus:border-purple-500/50"
                                    maxLength={6}
                                />
                                {modalError && (
                                    <p className="text-xs text-red-400 bg-red-950/30 p-2 rounded-xl text-center">
                                        {modalError}
                                    </p>
                                )}
                                {modalSuccessMsg && (
                                    <p className="text-xs text-emerald-400 bg-emerald-950/30 p-2 rounded-xl text-center">
                                        {modalSuccessMsg}
                                    </p>
                                )}
                                <Button
                                    onClick={handleJoinSquad}
                                    disabled={modalSaving || joinCode.length < 6}
                                    className="w-full bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs h-10 rounded-xl"
                                >
                                    {modalSaving ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Join Squad'}
                                </Button>
                            </div>
                        )}

                        {modalView === 'challenge-create' && (
                            <div className="space-y-4">
                                <input
                                    value={newChallengeTitle}
                                    onChange={(e) => setNewChallengeTitle(e.target.value)}
                                    placeholder="Challenge Title"
                                    className="w-full bg-slate-950 border border-white/[0.08] rounded-xl px-4 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500/50"
                                />
                                <input
                                    value={newChallengeDesc}
                                    onChange={(e) => setNewChallengeDesc(e.target.value)}
                                    placeholder="Description / Requirements"
                                    className="w-full bg-slate-950 border border-white/[0.08] rounded-xl px-4 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500/50"
                                />
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-slate-400">Duration</span>
                                    <select
                                        value={newChallengeDays}
                                        onChange={(e) => setNewChallengeDays(parseInt(e.target.value, 10))}
                                        className="bg-slate-950 border border-white/[0.08] rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none"
                                    >
                                        <option value={3}>3 days</option>
                                        <option value={7}>7 days</option>
                                        <option value={14}>14 days</option>
                                        <option value={30}>30 days</option>
                                    </select>
                                </div>
                                {modalError && (
                                    <p className="text-xs text-red-400 bg-red-950/30 p-2 rounded-xl text-center">
                                        {modalError}
                                    </p>
                                )}
                                {modalSuccessMsg && (
                                    <p className="text-xs text-emerald-400 bg-emerald-950/30 p-2 rounded-xl text-center">
                                        {modalSuccessMsg}
                                    </p>
                                )}
                                <Button
                                    onClick={handleCreateChallenge}
                                    disabled={modalSaving || !newChallengeTitle.trim()}
                                    className="w-full bg-amber-500 hover:bg-amber-600 text-white font-semibold text-xs h-10 rounded-xl"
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

            {/* Floating Action Button */}
            <div className="fixed bottom-24 right-6 z-40">
                <div className="relative">
                    {isFabOpen && (
                        <div className="absolute bottom-16 right-0 bg-[#0f172a] border border-white/[0.1] rounded-2xl p-2 shadow-2xl flex flex-col space-y-1 w-44">
                            <button
                                onClick={() => {
                                    setModalView('squad-create')
                                    setIsFabOpen(false)
                                }}
                                className="flex items-center space-x-2.5 px-3 py-2 rounded-xl hover:bg-white/[0.05] text-left text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                            >
                                <Users className="w-4 h-4 text-blue-400" />
                                <span>New Squad</span>
                            </button>

                            <button
                                onClick={() => {
                                    setModalView('squad-join')
                                    setIsFabOpen(false)
                                }}
                                className="flex items-center space-x-2.5 px-3 py-2 rounded-xl hover:bg-white/[0.05] text-left text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                            >
                                <KeyRound className="w-4 h-4 text-purple-400" />
                                <span>Join Squad</span>
                            </button>

                            <button
                                onClick={() => {
                                    setModalView('challenge-create')
                                    setIsFabOpen(false)
                                }}
                                className="flex items-center space-x-2.5 px-3 py-2 rounded-xl hover:bg-white/[0.05] text-left text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                            >
                                <Trophy className="w-4 h-4 text-amber-400" />
                                <span>New Challenge</span>
                            </button>

                            <button
                                onClick={handleInviteFriend}
                                className="flex items-center space-x-2.5 px-3 py-2 rounded-xl hover:bg-white/[0.05] text-left text-xs font-medium text-slate-300 hover:text-white border-t border-white/[0.06] pt-2.5 cursor-pointer"
                            >
                                <Share2 className="w-4 h-4 text-emerald-400" />
                                <span>Invite Link</span>
                            </button>
                        </div>
                    )}

                    <button
                        onClick={() => setIsFabOpen(!isFabOpen)}
                        className={cn(
                            'w-12 h-12 rounded-full flex items-center justify-center text-white shadow-xl transition-transform cursor-pointer',
                            isFabOpen ? 'bg-red-600 rotate-45' : 'bg-blue-600 hover:bg-blue-500'
                        )}
                        aria-label="Community actions"
                    >
                        <Plus className="w-6 h-6" />
                    </button>
                </div>
            </div>
        </div>
    )
}
