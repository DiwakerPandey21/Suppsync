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
        const [recsRes, commsRes] = await Promise.all([
            supabase.from('feed_reactions').select('user_id, reaction_type').eq('activity_id', activity.id),
            supabase
                .from('feed_comments')
                .select('id, user_id, comment_text, created_at, profiles(username)')
                .eq('activity_id', activity.id)
                .order('created_at', { ascending: true }),
        ])

        if (recsRes.data) setReactions(recsRes.data as Reaction[])
        if (commsRes.data) {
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
                        comment_text: c.comment_text,
                        created_at: c.created_at,
                    }
                })
            )
        }
    }, [supabase, activity.id])

    useEffect(() => {
        loadInteractions()
    }, [loadInteractions])

    const toggleReaction = async (type: string) => {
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
        if (!newComment.trim() || isSubmitting) return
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
                border: 'border-yellow-500/20',
                line: 'bg-yellow-500',
                icon: Trophy,
                iconColor: 'text-yellow-400',
            }
        }
        if (activity.type === 'streak_milestone') {
            return {
                border: 'border-orange-500/20',
                line: 'bg-orange-500',
                icon: Flame,
                iconColor: 'text-orange-400',
            }
        }
        return {
            border: 'border-blue-500/20',
            line: 'bg-blue-500',
            icon: Zap,
            iconColor: 'text-blue-400',
        }
    }

    const getActivityText = () => {
        if (activity.type === 'badge_unlock') {
            return `unlocked the "${activity.payload?.badge || 'Achievement'}" badge.`
        }
        if (activity.type === 'streak_milestone') {
            return `reached a ${activity.payload?.days || 0}-day logging streak.`
        }
        if (activity.type === 'protocol_adopt') {
            return `adopted the "${activity.payload?.protocol || 'Stack'}" protocol.`
        }
        return 'logged recent supplement activity.'
    }

    const timeAgo = (dateStr: string) => {
        const diff = Math.max(0, nowMs - new Date(dateStr).getTime())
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

    return (
        <div
            className={cn(
                'p-5 rounded-2xl border bg-[#0f172a] transition-colors relative overflow-hidden',
                theme.border
            )}
        >
            <div className={cn('absolute left-0 top-0 bottom-0 w-1', theme.line)} />

            <div className="flex items-start space-x-3.5 pl-2 mb-3">
                <div className="w-10 h-10 rounded-full bg-slate-900 border border-white/[0.08] flex items-center justify-center text-sm font-bold text-white shrink-0">
                    {activity.display_name?.charAt(0).toUpperCase() || '?'}
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2">
                        <span className="text-xs font-bold text-white">{activity.display_name}</span>
                        <div className={cn('p-1 rounded-lg bg-slate-900 border border-white/[0.06]', theme.iconColor)}>
                            <IconComponent className="w-3.5 h-3.5" />
                        </div>
                    </div>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">{getActivityText()}</p>
                    <p className="text-[11px] text-slate-500 mt-1">{timeAgo(activity.created_at)}</p>
                </div>
            </div>

            <div className="flex items-center justify-between pt-3 pl-2 border-t border-white/[0.06]">
                <div className="flex items-center space-x-1.5">
                    <button
                        onClick={() => toggleReaction('fire')}
                        className={cn(
                            'flex items-center space-x-1 px-2.5 py-1 rounded-xl text-xs transition-colors cursor-pointer',
                            myReactions.fire
                                ? 'bg-orange-500/15 border border-orange-500/30 text-orange-400'
                                : 'bg-slate-900 border border-white/[0.06] text-slate-400 hover:text-white'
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
                                ? 'bg-amber-500/15 border border-amber-500/30 text-amber-400'
                                : 'bg-slate-900 border border-white/[0.06] text-slate-400 hover:text-white'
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
                                ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-400'
                                : 'bg-slate-900 border border-white/[0.06] text-slate-400 hover:text-white'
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
                            ? 'bg-blue-600/15 border border-blue-500/30 text-blue-400'
                            : 'text-slate-400 hover:text-white'
                    )}
                >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span className="font-semibold text-[11px]">{comments.length}</span>
                </button>
            </div>

            {showComments && (
                <div className="mt-3 pl-2 border-t border-white/[0.06] pt-3">
                    <div className="space-y-2 mb-3 max-h-[160px] overflow-y-auto pr-1">
                        {comments.map((c) => (
                            <div key={c.id} className="bg-slate-900/70 border border-white/[0.06] rounded-xl p-2.5">
                                <span className="text-[11px] font-semibold text-slate-300 block">
                                    {c.display_name}
                                </span>
                                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{c.comment_text}</p>
                            </div>
                        ))}
                        {comments.length === 0 && (
                            <p className="text-xs text-slate-500 py-1">No comments yet.</p>
                        )}
                    </div>

                    <div className="flex items-center space-x-2">
                        <input
                            value={newComment}
                            onChange={(e) => setNewComment(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && postComment()}
                            placeholder="Add a comment..."
                            className="flex-1 bg-slate-950 border border-white/[0.08] rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500/50"
                        />
                        <button
                            onClick={postComment}
                            disabled={!newComment.trim() || isSubmitting}
                            className="bg-blue-600 hover:bg-blue-500 text-white p-2 rounded-xl disabled:opacity-50 cursor-pointer"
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
