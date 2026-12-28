'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Flame, MessageCircle, Send, Loader2, Trophy, Zap, Dumbbell, Award } from 'lucide-react'
import { cn } from '@/lib/utils'

type ActivityPayload = {
    badge?: string
    days?: number
    protocol?: string
}

type Activity = {
    id: string
    user_id: string
    display_name?: string
    type: string
    payload: ActivityPayload | null
    created_at: string
}

type Comment = {
    id: string
    user_id: string
    display_name: string
    comment_text: string
    created_at: string
}

type Reaction = {
    user_id: string
    reaction_type: string
}

export function InteractiveFeedItem({
    activity,
    currentUserId,
}: {
    activity: Activity
    currentUserId: string
}) {
    const [supabase] = useState(() => createClient())
    const [nowMs] = useState(() => Date.now())
    const [reactions, setReactions] = useState<Reaction[]>([])
    const [comments, setComments] = useState<Comment[]>([])
    const [showComments, setShowComments] = useState(false)
    const [newComment, setNewComment] = useState('')
    const [isSubmitting, setIsSubmitting] = useState(false)

    const loadInteractions = useCallback(async () => {
        try {
            const [recsRes, commsRes] = await Promise.all([
                supabase.from('feed_reactions').select('user_id, reaction_type').eq('activity_id', activity.id),
                supabase
                    .from('feed_comments')
                    .select('id, user_id, comment_text, created_at, profiles(username)')
                    .eq('activity_id', activity.id)
                    .order('created_at', { ascending: true }),
            ])

            if (Array.isArray(recsRes.data)) setReactions(recsRes.data as Reaction[])
            if (Array.isArray(commsRes.data)) {
                const rows = commsRes.data as Array<{
                    id: string
                    user_id: string
                    comment_text: string
                    created_at: string
                    profiles: { username?: string | null } | { username?: string | null }[] | null
                }>
                setComments(
                    rows.map((c) => {
                        const prof = Array.isArray(c.profiles) ? c.profiles[0] : c.profiles
                        return {
                            id: c.id,
                            user_id: c.user_id,
                            display_name: prof?.username || 'Member',
                            comment_text: c.comment_text || '',
                            created_at: c.created_at,
                        }
                    })
                )
            }
        } catch (err) {
            console.error('Failed to load interactions:', err)
        }
    }, [supabase, activity.id])

    useEffect(() => {
        loadInteractions()
    }, [loadInteractions])

    const toggleReaction = async (type: string) => {
        if (!currentUserId) return
        const existing = reactions.find((r) => r.user_id === currentUserId && r.reaction_type === type)

        if (existing) {
            setReactions((prev) =>
                prev.filter((r) => !(r.user_id === currentUserId && r.reaction_type === type))
            )
            await supabase
                .from('feed_reactions')
                .delete()
                .match({ activity_id: activity.id, user_id: currentUserId, reaction_type: type })
        } else {
            setReactions((prev) => [...prev, { user_id: currentUserId, reaction_type: type }])
            await supabase
                .from('feed_reactions')
                .insert({ activity_id: activity.id, user_id: currentUserId, reaction_type: type })
        }
    }

    const postComment = async () => {
        if (!newComment.trim() || isSubmitting || !currentUserId) return
        setIsSubmitting(true)
        try {
            const { data } = await supabase
                .from('feed_comments')
                .insert({
                    activity_id: activity.id,
                    user_id: currentUserId,
                    comment_text: newComment.trim(),
                })
                .select('id, created_at')
                .maybeSingle()

            if (data) {
                const { data: profile } = await supabase
                    .from('profiles')
                    .select('username')
                    .eq('id', currentUserId)
                    .maybeSingle()
                setComments((prev) => [
                    ...prev,
                    {
                        id: data.id,
                        user_id: currentUserId,
                        display_name: profile?.username || 'Me',
                        comment_text: newComment.trim(),
                        created_at: data.created_at,
                    },
                ])
                setNewComment('')
            }
        } finally {
            setIsSubmitting(false)
        }
    }

    const getActivityTheme = () => {
        if (activity.type === 'badge_unlock') {
            return {
                border: 'border-[#9E5847]/30',
                line: 'bg-[#E6623D]',
                icon: Trophy,
                iconColor: 'text-[#A82117]',
            }
        }
        if (activity.type === 'streak_milestone') {
            return {
                border: 'border-[#CF2D20]/25',
                line: 'bg-[#CF2D20]',
                icon: Flame,
                iconColor: 'text-[#A82117]',
            }
        }
        return {
            border: 'border-[#7B1928]/18',
            line: 'bg-[#7B1928]',
            icon: Zap,
            iconColor: 'text-[#1B6B78]',
        }
    }

    const getActivityText = () => {
        const payload = activity.payload || {}
        if (activity.type === 'badge_unlock') {
            return `unlocked the "${payload.badge || 'Achievement'}" badge.`
        }
        if (activity.type === 'streak_milestone') {
            return `reached a ${payload.days ?? 0}-day logging streak.`
        }
        if (activity.type === 'protocol_adopt') {
            return `adopted the "${payload.protocol || 'Stack'}" protocol.`
        }
        return 'logged recent supplement activity.'
    }

    const timeAgo = (dateStr: string) => {
        const parsed = new Date(dateStr).getTime()
        if (!Number.isFinite(parsed)) return 'recently'
        const diff = Math.max(0, nowMs - parsed)
        const mins = Math.floor(diff / 60000)
        if (mins < 60) return `${mins}m ago`
        const hrs = Math.floor(mins / 60)
        if (hrs < 24) return `${hrs}h ago`
        return `${Math.floor(hrs / 24)}d ago`
    }

    const reactionCounts = {
        fire: reactions.filter((r) => r.reaction_type === 'fire').length,
        muscle: reactions.filter((r) => r.reaction_type === 'muscle').length,
        hundred: reactions.filter((r) => r.reaction_type === '100').length,
    }

    const myReactions = {
        fire: reactions.some((r) => r.user_id === currentUserId && r.reaction_type === 'fire'),
        muscle: reactions.some((r) => r.user_id === currentUserId && r.reaction_type === 'muscle'),
        hundred: reactions.some((r) => r.user_id === currentUserId && r.reaction_type === '100'),
    }

    const theme = getActivityTheme()
    const IconComponent = theme.icon
    const safeDisplayName = activity.display_name || 'Member'

    return (
        <div
            className={cn(
                'p-5 rounded-2xl border bg-[#FBF5EE] transition-colors relative overflow-hidden shadow-[0_4px_16px_rgba(123,25,40,0.05)]',
                theme.border
            )}
        >
            <div className={cn('absolute left-0 top-0 bottom-0 w-1', theme.line)} />

            <div className="flex items-start space-x-3.5 pl-2 mb-3">
                <div className="w-10 h-10 rounded-full bg-[#7B1928] border border-[#7B1928]/20 flex items-center justify-center text-sm font-bold text-[#F8ECE1] shrink-0">
                    {safeDisplayName.charAt(0).toUpperCase() || '?'}
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2">
                        <span className="text-xs font-bold text-[#7B1928]">{safeDisplayName}</span>
                        <div className={cn('p-1 rounded-lg bg-[#F8ECE1] border border-[#7B1928]/15', theme.iconColor)}>
                            <IconComponent className="w-3.5 h-3.5" />
                        </div>
                    </div>
                    <p className="text-xs text-[#7B1928] mt-1 leading-relaxed">{getActivityText()}</p>
                    <p className="text-[11px] text-[#8B313C] mt-1">{timeAgo(activity.created_at)}</p>
                </div>
            </div>

            <div className="flex items-center justify-between pt-3 pl-2 border-t border-[#7B1928]/12">
                <div className="flex items-center space-x-1.5">
                    <button
                        onClick={() => toggleReaction('fire')}
                        className={cn(
                            'flex items-center space-x-1 px-2.5 py-1 rounded-xl text-xs transition-colors cursor-pointer',
                            myReactions.fire
                                ? 'bg-[#CF2D20] text-white border border-[#CF2D20]'
                                : 'bg-[#F8ECE1] border border-[#7B1928]/15 text-[#7B1928] hover:bg-[#E5F9FC]'
                        )}
                        aria-label="Streak reaction"
                    >
                        <Flame className="w-3.5 h-3.5" />
                        {reactionCounts.fire > 0 && (
                            <span className="font-semibold text-[11px]">{reactionCounts.fire}</span>
                        )}
                    </button>
                    <button
                        onClick={() => toggleReaction('muscle')}
                        className={cn(
                            'flex items-center space-x-1 px-2.5 py-1 rounded-xl text-xs transition-colors cursor-pointer',
                            myReactions.muscle
                                ? 'bg-[#E7BCAD] border border-[#7B1928]/30 text-[#3D0B13]'
                                : 'bg-[#F8ECE1] border border-[#7B1928]/15 text-[#7B1928] hover:bg-[#E5F9FC]'
                        )}
                        aria-label="Strength reaction"
                    >
                        <Dumbbell className="w-3.5 h-3.5" />
                        {reactionCounts.muscle > 0 && (
                            <span className="font-semibold text-[11px]">{reactionCounts.muscle}</span>
                        )}
                    </button>
                    <button
                        onClick={() => toggleReaction('100')}
                        className={cn(
                            'flex items-center space-x-1 px-2.5 py-1 rounded-xl text-xs transition-colors cursor-pointer',
                            myReactions.hundred
                                ? 'bg-[#E5F9FC] border border-[#1B6B78]/30 text-[#1B6B78]'
                                : 'bg-[#F8ECE1] border border-[#7B1928]/15 text-[#7B1928] hover:bg-[#E5F9FC]'
                        )}
                        aria-label="100 percent reaction"
                    >
                        <Award className="w-3.5 h-3.5" />
                        {reactionCounts.hundred > 0 && (
                            <span className="font-semibold text-[11px]">{reactionCounts.hundred}</span>
                        )}
                    </button>
                </div>

                <button
                    onClick={() => setShowComments(!showComments)}
                    className={cn(
                        'flex items-center space-x-1.5 px-3 py-1 rounded-xl text-xs transition-colors cursor-pointer',
                        showComments
                            ? 'bg-[#7B1928] text-[#F8ECE1] border border-[#7B1928]'
                            : 'text-[#8B313C] hover:text-[#7B1928] hover:bg-[#E5F9FC]'
                    )}
                >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span className="font-semibold text-[11px]">{comments.length}</span>
                </button>
            </div>

            {showComments && (
                <div className="mt-3 pl-2 border-t border-[#7B1928]/12 pt-3">
                    <div className="space-y-2 mb-3 max-h-[160px] overflow-y-auto pr-1">
                        {comments.map((c) => (
                            <div key={c.id} className="bg-[#F8ECE1] border border-[#7B1928]/12 rounded-xl p-2.5">
                                <span className="text-[11px] font-semibold text-[#7B1928] block">
                                    {c.display_name || 'Member'}
                                </span>
                                <p className="text-xs text-[#8B313C] mt-0.5 leading-relaxed">{c.comment_text}</p>
                            </div>
                        ))}
                        {comments.length === 0 && (
                            <p className="text-xs text-[#8B313C] py-1">No comments yet.</p>
                        )}
                    </div>

                    <div className="flex items-center space-x-2">
                        <input
                            value={newComment}
                            onChange={(e) => setNewComment(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && postComment()}
                            placeholder="Add a comment..."
                            className="flex-1 bg-white border border-[rgba(123,25,40,0.55)] rounded-xl px-3.5 py-2 text-xs text-[#7B1928] placeholder:text-[#8B313C] focus:outline-none focus:ring-2 focus:ring-[#CF2D20]/40"
                        />
                        <button
                            onClick={postComment}
                            disabled={!newComment.trim() || isSubmitting}
                            className="bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] p-2 rounded-xl disabled:opacity-50 cursor-pointer"
                            aria-label="Send comment"
                        >
                            {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
