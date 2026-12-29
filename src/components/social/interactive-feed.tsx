'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Flame, MessageCircle, Send, Loader2, Trophy, Zap, Dumbbell, Award } from 'lucide-react'
import { Input } from '@/components/ui/input'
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
                supabase
                    .from('feed_reactions')
                    .select('user_id, reaction_type')
                    .eq('activity_id', activity.id),
                supabase
                    .from('feed_comments')
                    .select('id, user_id, comment_text, created_at, profiles(display_name, username)')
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
                    profiles:
                        | { display_name?: string | null; username?: string | null }
                        | { display_name?: string | null; username?: string | null }[]
                        | null
                }>
                setComments(
                    rows.map((c) => {
                        const prof = Array.isArray(c.profiles) ? c.profiles[0] : c.profiles
                        const resolved =
                            (prof?.display_name && prof.display_name.trim()) ||
                            (prof?.username && prof.username.trim()) ||
                            'Account'
                        return {
                            id: c.id,
                            user_id: c.user_id,
                            display_name: resolved,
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
        const existing = reactions.find(
            (r) => r.user_id === currentUserId && r.reaction_type === type
        )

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
                    .select('display_name, username')
                    .eq('id', currentUserId)
                    .maybeSingle()
                const resolved =
                    (profile?.display_name && profile.display_name.trim()) ||
                    (profile?.username && profile.username.trim()) ||
                    'You'
                setComments((prev) => [
                    ...prev,
                    {
                        id: data.id,
                        user_id: currentUserId,
                        display_name: resolved,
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
                border: 'border-[var(--hv-warm-border)]',
                line: 'bg-[var(--hv-accent-warm)]',
                icon: Trophy,
                iconColor: 'text-[var(--hv-accent-warm)]',
            }
        }
        if (activity.type === 'streak_milestone') {
            return {
                border: 'border-[var(--hv-badge-border)]',
                line: 'bg-[var(--hv-accent-ink)]',
                icon: Flame,
                iconColor: 'text-[var(--hv-accent-ink)]',
            }
        }
        return {
            border: 'border-[var(--hv-line)]',
            line: 'bg-[#3cc4b4]',
            icon: Zap,
            iconColor: 'text-[var(--hv-accent-ink)]',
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
    const safeDisplayName =
        (activity.display_name && activity.display_name.trim()) || 'Account'

    return (
        <div
            className={cn(
                'p-5 rounded-2xl border bg-[var(--hv-card)] transition-colors relative overflow-hidden',
                theme.border
            )}
        >
            <div className={cn('absolute left-0 top-0 bottom-0 w-1', theme.line)} />

            <div className="flex items-start space-x-3.5 pl-2 mb-3">
                <div className="w-10 h-10 rounded-full bg-[image:var(--hv-grad)] border border-[var(--hv-pill-border)] flex items-center justify-center text-sm font-bold text-[#1d3a35] shrink-0">
                    {safeDisplayName.charAt(0).toUpperCase() || '?'}
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2">
                        <span className="text-xs font-semibold text-[var(--hv-text)]">{safeDisplayName}</span>
                        <div className={cn('p-1 rounded-lg bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)]', theme.iconColor)}>
                            <IconComponent className="w-3.5 h-3.5" aria-hidden="true" />
                        </div>
                    </div>
                    <p className="text-xs text-[var(--hv-text)] mt-1 leading-relaxed">{getActivityText()}</p>
                    <p className="text-[11px] text-[var(--hv-mute)] mt-1">{timeAgo(activity.created_at)}</p>
                </div>
            </div>

            <div className="flex items-center justify-between pt-3 pl-2 border-t border-[var(--hv-line)]">
                <div className="flex items-center space-x-1.5">
                    <button
                        type="button"
                        onClick={() => toggleReaction('fire')}
                        className={cn(
                            'flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs transition-colors cursor-pointer border',
                            myReactions.fire
                                ? 'bg-[#e3fbb0] text-[#1b1d19] border-[#e3fbb0]'
                                : 'bg-[var(--hv-pill-bg)] border-[var(--hv-pill-border)] text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)]'
                        )}
                        aria-label="Streak reaction"
                    >
                        <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                        {reactionCounts.fire > 0 && (
                            <span className="font-semibold text-[11px] tabular-nums">
                                {reactionCounts.fire}
                            </span>
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={() => toggleReaction('muscle')}
                        className={cn(
                            'flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs transition-colors cursor-pointer border',
                            myReactions.muscle
                                ? 'bg-[#7ee8d0] border-[#7ee8d0] text-[#1d3a35]'
                                : 'bg-[var(--hv-pill-bg)] border-[var(--hv-pill-border)] text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)]'
                        )}
                        aria-label="Strength reaction"
                    >
                        <Dumbbell className="w-3.5 h-3.5" aria-hidden="true" />
                        {reactionCounts.muscle > 0 && (
                            <span className="font-semibold text-[11px] tabular-nums">
                                {reactionCounts.muscle}
                            </span>
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={() => toggleReaction('100')}
                        className={cn(
                            'flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs transition-colors cursor-pointer border',
                            myReactions.hundred
                                ? 'bg-[var(--hv-btn-bg)] border-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)]'
                                : 'bg-[var(--hv-pill-bg)] border-[var(--hv-pill-border)] text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)]'
                        )}
                        aria-label="100 percent reaction"
                    >
                        <Award className="w-3.5 h-3.5" aria-hidden="true" />
                        {reactionCounts.hundred > 0 && (
                            <span className="font-semibold text-[11px] tabular-nums">
                                {reactionCounts.hundred}
                            </span>
                        )}
                    </button>
                </div>

                <button
                    type="button"
                    onClick={() => setShowComments(!showComments)}
                    className={cn(
                        'flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs transition-colors cursor-pointer border',
                        showComments
                            ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)] border-[var(--hv-btn-bg)]'
                            : 'bg-[var(--hv-pill-bg)] border-[var(--hv-pill-border)] text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)]'
                    )}
                >
                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="font-semibold text-[11px] tabular-nums">{comments.length}</span>
                </button>
            </div>

            {showComments && (
                <div className="mt-3 pl-2 border-t border-[var(--hv-line)] pt-3">
                    <div className="space-y-2 mb-3 max-h-[160px] overflow-y-auto pr-1">
                        {comments.map((c) => (
                            <div
                                key={c.id}
                                className="bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-2xl p-2.5"
                            >
                                <span className="text-[11px] font-semibold text-[var(--hv-accent-ink)] block">
                                    {c.display_name || 'Account'}
                                </span>
                                <p className="text-xs text-[var(--hv-text)] mt-0.5 leading-relaxed">
                                    {c.comment_text}
                                </p>
                            </div>
                        ))}
                        {comments.length === 0 && (
                            <p className="text-xs text-[var(--hv-mute)] py-1">No comments yet.</p>
                        )}
                    </div>

                    <div className="flex items-center space-x-2">
                        <Input
                            value={newComment}
                            onChange={(e) => setNewComment(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && postComment()}
                            placeholder="Add a comment..."
                            className="flex-1 h-9 text-xs"
                        />
                        <button
                            type="button"
                            onClick={postComment}
                            disabled={!newComment.trim() || isSubmitting}
                            className="bg-[var(--hv-btn-bg)] hover:opacity-90 text-[var(--hv-btn-ink)] p-2 rounded-full disabled:opacity-50 cursor-pointer shrink-0"
                            aria-label="Send comment"
                        >
                            {isSubmitting ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <Send className="w-3.5 h-3.5" />
                            )}
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
