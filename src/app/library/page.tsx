'use client'

import { createClient } from '@/utils/supabase/client'
import { useEffect, useState, useMemo, useRef, useCallback } from 'react'
import {
    Pill,
    Trophy,
    Activity,
    Flame,
    Clock,
    Search,
    Plus,
    Trash,
    Brain,
    GitBranch,
    Undo2,
    Download,
    AlertTriangle,
    TrendingUp,
    ShoppingCart,
    Check,
    Star,
    MessageSquare,
    Share2,
    ChevronRight,
    X,
    Loader2,
    Copy,
    Smartphone,
    BookOpen,
    RefreshCw,
} from 'lucide-react'
import { toPng } from 'html-to-image'
import Link from 'next/link'
import { AddSupplementDialog } from '@/components/library/add-supplement-dialog'
import { AddScheduleDialog } from '@/components/library/add-schedule-dialog'
import { AiAnalysisDialog } from '@/components/library/ai-analysis-dialog'
import { cn } from '@/lib/utils'
import {
    DEFAULT_SUPPLEMENT_COLOR,
    LIBRARY_GOALS,
    type InventoryItem,
    type LibraryGoalFilter,
    type LogRow,
    type Schedule,
    type ScoreRow,
    type StackVersion,
    type Supplement,
    buildTimelineSlots,
    computeComplianceAlerts,
    computeLibraryStats,
    filterSupplements,
    formatStackVersionDate,
    isSafeHttpUrl,
    normalizeInventory,
    normalizeSchedules,
    normalizeStackVersions,
    normalizeSupplements,
    safeColorHex,
    safeResearchHref,
} from '@/lib/library-helpers'
import {
    computeCurrentStreak,
    getLocalDateString,
    syncUserStatsToProfileAndLeaderboard,
} from '@/lib/stats-helpers'
import { ensureUserProfile, resolveProfileIdentity } from '@/lib/profile-helpers'

type ProfileSummary = {
    username?: string | null
    current_streak?: number | null
}

function ProgressMiniRing({
    label,
    pct,
    displayValue,
    strokeClass,
}: {
    label: string
    pct: number
    displayValue: string
    strokeClass: string
}) {
    const r = 20
    const circ = 2 * Math.PI * r
    const clamped = Math.max(0, Math.min(100, Number.isFinite(pct) ? pct : 0))
    return (
        <div className="bg-[#F8ECE1] border border-[rgba(123,25,40,0.14)] p-3.5 rounded-2xl flex flex-col items-center justify-center">
            <div className="relative w-12 h-12 flex items-center justify-center mb-2">
                <svg className="w-full h-full transform -rotate-90" aria-hidden="true">
                    <circle cx="24" cy="24" r={r} className="stroke-[#E7BCAD]" strokeWidth="3.5" fill="transparent" />
                    <circle
                        cx="24"
                        cy="24"
                        r={r}
                        className={strokeClass}
                        strokeWidth="3.5"
                        fill="transparent"
                        strokeDasharray={circ}
                        strokeDashoffset={circ * (1 - clamped / 100)}
                        strokeLinecap="round"
                    />
                </svg>
                <span className="absolute text-[10px] font-bold text-[#7B1928]">{displayValue}</span>
            </div>
            <span className="text-[11px] font-semibold text-[#8B313C]">{label}</span>
        </div>
    )
}

export default function LibraryPage() {
    const [supabase] = useState(() => createClient())
    const [supplements, setSupplements] = useState<Supplement[]>([])
    const [schedules, setSchedules] = useState<Schedule[]>([])
    const [inventory, setInventory] = useState<InventoryItem[]>([])
    const [versions, setVersions] = useState<StackVersion[]>([])
    const [recentLogs, setRecentLogs] = useState<LogRow[]>([])
    const [recentScores, setRecentScores] = useState<ScoreRow[]>([])
    const [profile, setProfile] = useState<ProfileSummary | null>(null)
    const [resolvedUsername, setResolvedUsername] = useState('member')
    const [computedStreak, setComputedStreak] = useState(0)
    const [isLoading, setIsLoading] = useState(true)
    const [pageError, setPageError] = useState<string | null>(null)

    const shareCardRef = useRef<HTMLDivElement>(null)
    const [isExporting, setIsExporting] = useState(false)
    const [copiedLink, setCopiedLink] = useState(false)
    const [showShareModal, setShowShareModal] = useState(false)
    const [shareNotice, setShareNotice] = useState<string | null>(null)
    const [shareOrigin, setShareOrigin] = useState('')
    const [shareHref, setShareHref] = useState('')
    const [searchQuery, setSearchQuery] = useState('')
    const [activeGoal, setActiveGoal] = useState<LibraryGoalFilter>('All')
    const [expandedCard, setExpandedCard] = useState<string | null>(null)
    const [favorites, setFavorites] = useState<string[]>([])

    const [chatInput, setChatInput] = useState('')
    const [chatMessages, setChatMessages] = useState<Array<{ sender: 'user' | 'ai'; text: string }>>([
        {
            sender: 'ai',
            text: 'Ask about timing, dosage spacing, or how your current supplements fit your routine.',
        },
    ])
    const [isThinking, setIsThinking] = useState(false)

    const [showCommitDialog, setShowCommitDialog] = useState(false)
    const [newVersionName, setNewVersionName] = useState('')
    const [isSavingVersion, setIsSavingVersion] = useState(false)
    const [versionError, setVersionError] = useState<string | null>(null)

    useEffect(() => {
        if (typeof window !== 'undefined') {
            setShareOrigin(window.location.origin)
            setShareHref(window.location.href)
        }
    }, [])

    const loadData = useCallback(async () => {
        try {
            setPageError(null)
            const {
                data: { user },
                error: userError,
            } = await supabase.auth.getUser()

            if (userError) {
                throw userError
            }
            if (!user) return

            const today = new Date()
            const todayStr = getLocalDateString(today)
            const sevenDaysAgo = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 7)
            const sixtyDaysAgo = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 60)
            const sevenDaysStr = getLocalDateString(sevenDaysAgo)
            const sixtyDaysStr = getLocalDateString(sixtyDaysAgo)

            // Critical queries: errors surface the refresh error banner
            const [supps, scheds, inv, logsRes] = await Promise.all([
                supabase.from('supplements').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
                supabase.from('schedules').select('*, supplements(*)').eq('user_id', user.id),
                supabase.from('inventory').select('*, supplements(*)').eq('user_id', user.id),
                supabase
                    .from('logs')
                    .select('status, log_date')
                    .eq('user_id', user.id)
                    .gte('log_date', sixtyDaysStr),
            ])

            const criticalErrors = [supps.error, scheds.error, inv.error, logsRes.error].filter(Boolean)
            if (criticalErrors.length > 0) {
                console.error('Critical error loading library data:', criticalErrors)
                setPageError('Some library data could not be refreshed. You can retry below.')
            }

            const normalizedLogs = Array.isArray(logsRes.data) ? (logsRes.data as LogRow[]) : []
            const takenDates = normalizedLogs
                .filter((l) => l.status === 'taken' && typeof l.log_date === 'string')
                .map((l) => l.log_date as string)
            const streak = computeCurrentStreak(takenDates, todayStr)

            setSupplements(normalizeSupplements(supps.data))
            setSchedules(normalizeSchedules(scheds.data))
            setInventory(normalizeInventory(inv.data))
            setRecentLogs(normalizedLogs)
            setComputedStreak(streak)

            // Optional enhancements: degrade gracefully without triggering pageError
            const [versResult, scoresResult, profileResult] = await Promise.allSettled([
                supabase
                    .from('stack_versions')
                    .select('*')
                    .eq('user_id', user.id)
                    .order('created_at', { ascending: false }),
                supabase
                    .from('subjective_scores')
                    .select('energy_score, focus_score, sleep_score')
                    .eq('user_id', user.id)
                    .gte('record_date', sevenDaysStr),
                ensureUserProfile(supabase, user),
            ])

            if (versResult.status === 'fulfilled' && !versResult.value.error) {
                setVersions(normalizeStackVersions(versResult.value.data))
            } else {
                console.warn(
                    'Optional stack_versions query failed:',
                    versResult.status === 'fulfilled' ? versResult.value.error : versResult.reason
                )
                setVersions([])
            }

            if (scoresResult.status === 'fulfilled' && !scoresResult.value.error) {
                setRecentScores(
                    Array.isArray(scoresResult.value.data) ? (scoresResult.value.data as ScoreRow[]) : []
                )
            } else {
                console.warn(
                    'Optional subjective_scores query failed:',
                    scoresResult.status === 'fulfilled' ? scoresResult.value.error : scoresResult.reason
                )
                setRecentScores([])
            }

            const profileRow = profileResult.status === 'fulfilled' ? profileResult.value : null
            if (profileResult.status === 'rejected') {
                console.warn('Optional profile initialization failed:', profileResult.reason)
            }
            const identity = resolveProfileIdentity(profileRow, user)
            setProfile(profileRow ? (profileRow as ProfileSummary) : null)
            setResolvedUsername(identity.username)

            void syncUserStatsToProfileAndLeaderboard(supabase, user.id, {
                streak,
                displayName: identity.displayName,
            })
        } catch (err) {
            console.error('Failed to load library:', err)
            setPageError('Unable to load your supplement library right now. Please try again.')
        } finally {
            setIsLoading(false)
        }
    }, [supabase])

    useEffect(() => {
        loadData()
    }, [loadData])

    useEffect(() => {
        const handleUpdated = () => {
            void loadData()
        }
        window.addEventListener('suppsync:library-updated', handleUpdated)
        return () => window.removeEventListener('suppsync:library-updated', handleUpdated)
    }, [loadData])

    const toggleFavorite = (id: string, e: React.MouseEvent) => {
        e.stopPropagation()
        setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
    }

    const handleDeleteSupplement = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation()
        if (!confirm('Delete this supplement and its associated schedules and inventory?')) return
        try {
            setPageError(null)
            const { error } = await supabase.from('supplements').delete().eq('id', id)
            if (error) throw error
            await loadData()
        } catch (err) {
            console.error('Failed to delete supplement:', err)
            setPageError('Could not delete supplement. Please try again.')
        }
    }

    const handleDownloadPng = async () => {
        if (!shareCardRef.current) return
        setIsExporting(true)
        setShareNotice(null)

        try {
            const dataUrl = await toPng(shareCardRef.current, {
                pixelRatio: 3,
                cacheBust: true,
            })
            const link = document.createElement('a')
            link.download = 'suppsync-stack.png'
            link.href = dataUrl
            link.click()
        } catch (error) {
            console.error('Failed to export PNG:', error)
            setShareNotice('Unable to export PNG image on this browser.')
        } finally {
            setIsExporting(false)
        }
    }

    const handleCopyLink = async () => {
        const urlToCopy = shareHref || (typeof window !== 'undefined' ? window.location.href : '')
        if (!urlToCopy || !navigator?.clipboard?.writeText) {
            setShareNotice('Clipboard access is unavailable. Copy the URL from your browser address bar.')
            return
        }
        try {
            await navigator.clipboard.writeText(urlToCopy)
            setCopiedLink(true)
            setShareNotice(null)
            setTimeout(() => setCopiedLink(false), 2000)
        } catch (err) {
            console.error('Clipboard copy failed:', err)
            setShareNotice('Could not copy link automatically. Copy the URL from your address bar.')
        }
    }

    const handleCommitStack = async () => {
        if (!newVersionName.trim()) return
        setVersionError(null)
        setIsSavingVersion(true)
        try {
            const {
                data: { user },
                error: userError,
            } = await supabase.auth.getUser()
            if (userError) throw userError
            if (!user) throw new Error('Not authenticated')

            const activeSchedules = schedules.filter((s) => s.is_active)
            if (activeSchedules.length === 0) {
                setVersionError('Add at least one active schedule before committing a stack snapshot.')
                return
            }

            const snapshot = {
                supplements: activeSchedules.map((s) => ({
                    name: s.supplements?.name || 'Unnamed Supplement',
                    amount: `${s.dosage_amount} ${s.dosage_unit || 'serving'}`,
                    frequency: 'Daily',
                    time: s.time_of_day || 'morning',
                })),
            }

            const trimmedName = newVersionName.trim()
            const { error } = await supabase.from('stack_versions').insert({
                user_id: user.id,
                version_name: trimmedName,
                stack_snapshot_json: snapshot,
                is_active: true,
            })

            if (error) throw error

            const { error: deactivateError } = await supabase
                .from('stack_versions')
                .update({ is_active: false })
                .eq('user_id', user.id)
                .neq('version_name', trimmedName)

            if (deactivateError) {
                console.error('Failed to deactivate previous stack versions:', deactivateError)
            }

            setNewVersionName('')
            setShowCommitDialog(false)
            await loadData()
        } catch (err) {
            console.error('Failed to commit stack version:', err)
            setVersionError('Failed to save snapshot. Please try again.')
        } finally {
            setIsSavingVersion(false)
        }
    }

    const handleRestoreVersion = async (versionId: string, name: string) => {
        if (!confirm(`Set "${name}" as active version?`)) return
        try {
            setPageError(null)
            const {
                data: { user },
                error: userError,
            } = await supabase.auth.getUser()
            if (userError) throw userError
            if (!user) return

            const { error: resetError } = await supabase
                .from('stack_versions')
                .update({ is_active: false })
                .eq('user_id', user.id)
            if (resetError) throw resetError

            const { error: activateError } = await supabase
                .from('stack_versions')
                .update({ is_active: true })
                .eq('id', versionId)
            if (activateError) throw activateError

            await loadData()
        } catch (err) {
            console.error('Failed to restore version:', err)
            setPageError('Could not switch active stack version. Please try again.')
        }
    }

    const handleSendChatMessage = async (presetText?: string) => {
        const text = presetText || chatInput
        if (!text.trim() || isThinking) return

        const userMsg = { sender: 'user' as const, text }
        setChatMessages((prev) => [...prev, userMsg])
        if (!presetText) setChatInput('')
        setIsThinking(true)

        const prevMessages = chatMessages
            .filter((_, idx) => idx !== 0)
            .map((m) => ({
                role: m.sender === 'user' ? 'user' : 'assistant',
                content: m.text,
            }))

        const payload = {
            messages: [...prevMessages, { role: 'user', content: text }],
            context: {
                supplements: supplements.map((s) => ({ name: s.name })),
                recentScores: recentScores.slice(0, 1),
            },
        }

        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            })

            if (res.ok && res.body) {
                const reader = res.body.getReader()
                const decoder = new TextDecoder()
                let responseText = ''

                setChatMessages((prev) => [...prev, { sender: 'ai', text: '' }])
                while (true) {
                    const { done, value } = await reader.read()
                    if (done) break
                    const chunk = decoder.decode(value, { stream: true })
                    responseText += chunk
                    setChatMessages((prev) => {
                        const newMsgs = [...prev]
                        newMsgs[newMsgs.length - 1] = { sender: 'ai', text: responseText }
                        return newMsgs
                    })
                }
            } else {
                setChatMessages((prev) => [
                    ...prev,
                    { sender: 'ai', text: 'Unable to generate a response right now. Please try again.' },
                ])
            }
        } catch (err) {
            console.error('Error talking to chat API:', err)
            setChatMessages((prev) => [
                ...prev,
                { sender: 'ai', text: 'Network connection issue. Please try again.' },
            ])
        } finally {
            setIsThinking(false)
        }
    }

    const currentStreak = computedStreak
    const activeVersionName = versions.find((v) => v.is_active)?.version_name || 'v1.0 (Current)'

    const activeSchedules = useMemo(
        () => schedules.filter((s) => s.is_active !== false),
        [schedules]
    )

    const statsSummary = useMemo(
        () =>
            computeLibraryStats({
                schedules,
                inventory,
                recentLogs,
                recentScores,
                activeSchedulesCount: activeSchedules.length,
                windowDays: 7,
                todayStr: getLocalDateString(),
            }),
        [inventory, schedules, activeSchedules.length, recentLogs, recentScores]
    )

    const realAlerts = useMemo(
        () =>
            computeComplianceAlerts({
                inventory,
                schedules,
                supplements,
            }),
        [inventory, schedules, supplements]
    )

    const filteredSupplements = useMemo(
        () => filterSupplements(supplements, searchQuery, activeGoal),
        [supplements, searchQuery, activeGoal]
    )

    const timelineSlots = useMemo(() => buildTimelineSlots(activeSchedules), [activeSchedules])

    if (isLoading) {
        return (
            <div className="flex min-h-screen items-center justify-center">
                <div className="flex flex-col items-center space-y-4">
                    <Loader2 className="w-8 h-8 text-[#7B1928] animate-spin" />
                    <p className="text-xs text-[#8B313C] font-semibold">Loading library...</p>
                </div>
            </div>
        )
    }

    return (
        <div className="flex min-h-screen flex-col pt-6 pb-32 w-full relative">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8 pb-6 border-b border-[rgba(123,25,40,0.16)]">
                <div className="min-w-0">
                    <h1 className="text-3xl sm:text-4xl font-black text-[#7B1928] tracking-tight">Library</h1>
                    <p className="text-xs sm:text-sm text-[#8B313C] mt-1">
                        Manage your supplement stack, schedules, inventory, and protocol versions.
                    </p>
                    <div className="flex flex-wrap gap-2 mt-3">
                        <span className="bg-[#F3DDD4] border border-[rgba(123,25,40,0.18)] px-2.5 py-1 rounded-xl text-[11px] font-semibold text-[#7B1928]">
                            {supplements.length} supplements
                        </span>
                        <span className="bg-[#E5F9FC] border border-[#1B6B78]/25 px-2.5 py-1 rounded-xl text-[11px] font-semibold text-[#1B6B78]">
                            {statsSummary.adherencePct !== null
                                ? `${statsSummary.adherencePct}% 7d adherence`
                                : 'No recent logs'}
                        </span>
                        <span className="bg-[#FBF5EE] border border-[rgba(123,25,40,0.20)] px-2.5 py-1 rounded-xl text-[11px] font-semibold text-[#7B1928]">
                            {activeVersionName}
                        </span>
                        <span className="bg-[#E7BCAD]/70 border border-[rgba(123,25,40,0.22)] px-2.5 py-1 rounded-xl text-[11px] font-semibold text-[#3D0B13] flex items-center space-x-1">
                            <Flame className="w-3 h-3 text-[#A82117]" />
                            <span>{currentStreak}d streak</span>
                        </span>
                    </div>
                </div>

                <div className="flex items-center flex-wrap gap-2.5 w-full md:w-auto">
                    <div className="relative flex-1 min-w-[180px] md:flex-none">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8B313C]" />
                        <input
                            type="text"
                            aria-label="Search supplement stack"
                            placeholder="Search stack..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="bg-[#FFFFFF] border border-[rgba(123,25,40,0.55)] rounded-xl pl-10 pr-4 h-9 text-xs text-[#7B1928] placeholder:text-[#8B313C] focus:outline-none focus:border-[#CF2D20] w-full md:w-52"
                        />
                    </div>
                    <AiAnalysisDialog supplements={supplements} />
                    <AddSupplementDialog onSuccess={loadData} />
                </div>
            </div>

            {pageError && (
                <div
                    role="alert"
                    className="mb-6 bg-[#CF2D20]/10 border border-[#CF2D20]/30 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                >
                    <div className="flex items-center gap-2.5 text-xs font-semibold text-[#A82117]">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{pageError}</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => void loadData()}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#7B1928] bg-[#FBF5EE] border border-[rgba(123,25,40,0.35)] px-2.5 py-1 rounded-lg hover:bg-[#E5F9FC] cursor-pointer"
                        >
                            <RefreshCw className="w-3 h-3" />
                            <span>Retry</span>
                        </button>
                        <button
                            type="button"
                            aria-label="Dismiss error"
                            onClick={() => setPageError(null)}
                            className="p-1 text-[#7B1928] hover:bg-[#F3DDD4] rounded-lg cursor-pointer"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Left Column */}
                <div className="lg:col-span-8 space-y-8 min-w-0">
                    {/* 7-Day Stack & Check-in Metrics */}
                    <div className="bg-[#FBF5EE] border border-[rgba(123,25,40,0.16)] rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
                        <div className="flex items-center justify-between pb-3 border-b border-[rgba(123,25,40,0.12)]">
                            <div className="flex items-center space-x-2">
                                <Activity className="w-4 h-4 text-[#1B6B78]" />
                                <h2 className="text-sm font-bold text-[#7B1928]">7-Day Snapshot</h2>
                            </div>
                            <span className="text-xs font-medium text-[#8B313C]">
                                {statsSummary.activeSchedulesCount} active schedules
                            </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                            <ProgressMiniRing
                                label="Adherence"
                                pct={statsSummary.adherencePct ?? 0}
                                displayValue={statsSummary.adherencePct !== null ? `${statsSummary.adherencePct}%` : '—'}
                                strokeClass="stroke-[#1B6B78]"
                            />
                            <ProgressMiniRing
                                label="Sleep"
                                pct={(statsSummary.avgSleep ?? 0) * 10}
                                displayValue={statsSummary.avgSleep !== null ? statsSummary.avgSleep.toFixed(1) : '—'}
                                strokeClass="stroke-[#7B1928]"
                            />
                            <ProgressMiniRing
                                label="Focus"
                                pct={(statsSummary.avgFocus ?? 0) * 10}
                                displayValue={statsSummary.avgFocus !== null ? statsSummary.avgFocus.toFixed(1) : '—'}
                                strokeClass="stroke-[#C84B28]"
                            />
                            <ProgressMiniRing
                                label="Energy"
                                pct={(statsSummary.avgEnergy ?? 0) * 10}
                                displayValue={statsSummary.avgEnergy !== null ? statsSummary.avgEnergy.toFixed(1) : '—'}
                                strokeClass="stroke-[#A82117]"
                            />
                        </div>

                        <div className="bg-[#F8ECE1] border border-[rgba(123,25,40,0.14)] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <p className="text-xs font-bold text-[#7B1928]">Stack Overview</p>
                                <p className="text-xs text-[#8B313C] mt-1">
                                    {supplements.length === 0
                                        ? 'Add supplements to build your daily protocol and run interaction checks.'
                                        : `Tracking ${supplements.length} supplements across ${statsSummary.activeSchedulesCount} scheduled doses. Use AI Stack Analysis above to review synergies and timing.`}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Supplement Grid */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-[rgba(123,25,40,0.14)]">
                            <div className="flex items-center space-x-2">
                                <Pill className="w-4 h-4 text-[#7B1928]" />
                                <h2 className="text-sm font-bold text-[#7B1928]">Your Supplements</h2>
                            </div>
                            <span className="text-xs font-medium text-[#8B313C]">{filteredSupplements.length} shown</span>
                        </div>

                        {filteredSupplements.length === 0 ? (
                            <div className="text-center py-12 border border-[rgba(123,25,40,0.16)] bg-[#FBF5EE] rounded-2xl px-4">
                                <Pill className="w-8 h-8 text-[#8B313C] mx-auto mb-3" />
                                <h3 className="text-sm font-bold text-[#7B1928]">No supplements found</h3>
                                <p className="text-xs text-[#8B313C] mt-1">
                                    Reset filters or add a supplement to get started.
                                </p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {filteredSupplements.map((sup, idx) => {
                                    const supKey = sup.id || `supp-${idx}`
                                    const isExpanded = expandedCard === supKey
                                    const isFav = favorites.includes(supKey)
                                    const hasInventory = inventory.find((i) => i.supplement_id === sup.id)
                                    const nextDose = schedules.find((s) => s.supplement_id === sup.id)
                                    const accentHex = safeColorHex(sup.color_hex, DEFAULT_SUPPLEMENT_COLOR)

                                    return (
                                        <div
                                            key={supKey}
                                            onClick={() => setExpandedCard(isExpanded ? null : supKey)}
                                            className={cn(
                                                'p-5 rounded-2xl border cursor-pointer transition-colors relative overflow-hidden flex flex-col justify-between bg-[#FBF5EE] shadow-xs',
                                                isExpanded
                                                    ? 'border-[#7B1928]'
                                                    : 'border-[rgba(123,25,40,0.16)] hover:border-[rgba(123,25,40,0.38)]'
                                            )}
                                        >
                                            <div
                                                className="absolute left-0 top-0 bottom-0 w-1.5"
                                                style={{ backgroundColor: accentHex }}
                                            />

                                            <div>
                                                <div className="flex justify-between items-start gap-2 pl-2">
                                                    <div className="min-w-0">
                                                        <span className="text-[11px] font-medium text-[#8B313C] block truncate">
                                                            {sup.brand || 'Unbranded'}
                                                        </span>
                                                        <h3 className="text-sm font-bold text-[#7B1928] leading-snug mt-0.5 break-words">
                                                            {sup.name}
                                                        </h3>
                                                    </div>
                                                    <div className="flex items-center space-x-1 shrink-0">
                                                        <Link
                                                            href={safeResearchHref(sup.name)}
                                                            onClick={(e) => e.stopPropagation()}
                                                            className="p-1.5 rounded-lg text-[#8B313C] hover:text-[#1B6B78] hover:bg-[#E5F9FC]"
                                                            title="Research summary"
                                                            aria-label={`Research ${sup.name}`}
                                                        >
                                                            <BookOpen className="w-3.5 h-3.5" />
                                                        </Link>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => toggleFavorite(supKey, e)}
                                                            className={cn(
                                                                'p-1.5 rounded-lg transition-colors hover:bg-[#F3DDD4] cursor-pointer',
                                                                isFav ? 'text-[#C84B28]' : 'text-[#8B313C]'
                                                            )}
                                                            aria-label="Favorite"
                                                        >
                                                            <Star className={cn('w-3.5 h-3.5', isFav && 'fill-current')} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => handleDeleteSupplement(sup.id, e)}
                                                            className="p-1.5 rounded-lg text-[#8B313C] hover:text-[#A82117] hover:bg-[#CF2D20]/10 transition-colors cursor-pointer"
                                                            aria-label="Delete supplement"
                                                        >
                                                            <Trash className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </div>

                                                <div className="flex items-center flex-wrap gap-2 mt-3 pl-2">
                                                    <span className="text-[11px] font-semibold text-[#7B1928] bg-[#F3DDD4] px-2 py-0.5 rounded-md">
                                                        {sup.category}
                                                    </span>
                                                    <span className="text-[11px] font-medium text-[#8B313C]">{sup.form}</span>
                                                </div>
                                            </div>

                                            {isExpanded && (
                                                <div className="mt-4 pt-4 border-t border-[rgba(123,25,40,0.12)] pl-2 space-y-3 text-xs">
                                                    {nextDose ? (
                                                        <div className="flex justify-between items-center gap-2 text-[#8B313C]">
                                                            <span>Schedule:</span>
                                                            <span className="font-bold text-[#7B1928] capitalize text-right">
                                                                {nextDose.time_of_day} &bull; {nextDose.dosage_amount}{' '}
                                                                {nextDose.dosage_unit}
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <div
                                                            className="flex justify-between items-center gap-2 text-[#8B313C]"
                                                            onClick={(e) => e.stopPropagation()}
                                                        >
                                                            <span>No schedule yet:</span>
                                                            <AddScheduleDialog
                                                                supplementId={sup.id}
                                                                supplementName={sup.name}
                                                                supplementForm={sup.form}
                                                                existingSchedules={schedules}
                                                                onSuccess={loadData}
                                                            />
                                                        </div>
                                                    )}

                                                    {hasInventory ? (
                                                        <div className="flex justify-between items-center text-[#8B313C]">
                                                            <span>Remaining:</span>
                                                            <span
                                                                className={cn(
                                                                    'font-bold',
                                                                    hasInventory.amount_remaining <=
                                                                        (hasInventory.low_stock_threshold ?? 5)
                                                                        ? 'text-[#A82117]'
                                                                        : 'text-[#1B6B78]'
                                                                )}
                                                            >
                                                                {hasInventory.amount_remaining} {hasInventory.unit || 'doses'}
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <div className="text-[#8B313C]">Inventory not tracked</div>
                                                    )}

                                                    {sup.notes && (
                                                        <p className="text-[#7B1928] border-l-2 border-[#7B1928]/30 pl-2.5">
                                                            {sup.notes}
                                                        </p>
                                                    )}
                                                </div>
                                            )}

                                            <div className="flex justify-between items-center mt-4 pt-3 border-t border-[rgba(123,25,40,0.10)] pl-2">
                                                <span className="text-[11px] font-medium text-[#8B313C]">
                                                    {isExpanded ? 'Collapse' : 'Details'}
                                                </span>
                                                <ChevronRight
                                                    className={cn(
                                                        'w-3.5 h-3.5 text-[#8B313C] transition-transform',
                                                        isExpanded && 'rotate-90'
                                                    )}
                                                />
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>

                    {/* Daily Schedule Timeline */}
                    <div className="bg-[#FBF5EE] border border-[rgba(123,25,40,0.16)] rounded-2xl p-5 sm:p-6 shadow-xs">
                        <div className="flex items-center justify-between pb-3 border-b border-[rgba(123,25,40,0.12)] mb-6">
                            <div className="flex items-center space-x-2">
                                <Clock className="w-4 h-4 text-[#7B1928]" />
                                <h2 className="text-sm font-bold text-[#7B1928]">Daily Schedule Timeline</h2>
                            </div>
                        </div>

                        <div className="relative border-l-2 border-[rgba(123,25,40,0.20)] pl-6 ml-2 space-y-6">
                            {(['Morning', 'Afternoon', 'Evening', 'Night'] as const).map((slot) => {
                                const slotSchedules = timelineSlots[slot]
                                return (
                                    <div key={slot} className="relative">
                                        <div className="absolute -left-[31px] top-1 w-4 h-4 rounded-full bg-[#FBF5EE] border-2 border-[#7B1928] flex items-center justify-center">
                                            <div className="w-1.5 h-1.5 rounded-full bg-[#CF2D20]" />
                                        </div>

                                        <h3 className="text-xs font-bold text-[#7B1928] mb-2 flex items-center">
                                            {slot}{' '}
                                            <span className="text-[11px] text-[#8B313C] font-medium ml-1.5">
                                                ({slotSchedules.length})
                                            </span>
                                        </h3>

                                        {slotSchedules.length === 0 ? (
                                            <p className="text-xs text-[#8B313C]">No supplements scheduled.</p>
                                        ) : (
                                            <div className="flex flex-wrap gap-2">
                                                {slotSchedules.map((s, idx) => (
                                                    <div
                                                        key={s.id || `sched-${slot}-${idx}`}
                                                        className="px-3 py-1.5 rounded-xl bg-[#F8ECE1] border border-[rgba(123,25,40,0.18)] flex items-center space-x-2 text-xs text-[#7B1928]"
                                                    >
                                                        <div
                                                            className="w-2 h-2 rounded-full shrink-0"
                                                            style={{
                                                                backgroundColor: safeColorHex(
                                                                    s.supplements?.color_hex,
                                                                    DEFAULT_SUPPLEMENT_COLOR
                                                                ),
                                                            }}
                                                        />
                                                        <span className="font-semibold">
                                                            {s.supplements?.name || 'Unnamed Supplement'}
                                                        </span>
                                                        <span className="text-[11px] text-[#8B313C]">
                                                            {s.dosage_amount} {s.dosage_unit}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )
                            })}
                        </div>
                    </div>

                    {/* Stack Coach Q&A */}
                    <div className="bg-[#FBF5EE] border border-[rgba(123,25,40,0.16)] rounded-2xl p-5 sm:p-6 flex flex-col h-[390px] shadow-xs">
                        <div className="flex items-center justify-between pb-3 border-b border-[rgba(123,25,40,0.12)] mb-4">
                            <div className="flex items-center space-x-2">
                                <Brain className="w-4 h-4 text-[#7B1928]" />
                                <h2 className="text-sm font-bold text-[#7B1928]">Stack Coach</h2>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-3 pr-1 mb-4 text-xs">
                            {chatMessages.map((msg, index) => (
                                <div
                                    key={index}
                                    className={cn(
                                        'p-3 rounded-2xl max-w-[85%] leading-relaxed',
                                        msg.sender === 'user'
                                            ? 'bg-[#7B1928] text-[#F8ECE1] ml-auto'
                                            : 'bg-[#F8ECE1] border border-[rgba(123,25,40,0.16)] text-[#7B1928] mr-auto'
                                    )}
                                >
                                    <p
                                        className={cn(
                                            'font-bold text-[10px] uppercase tracking-wider mb-1',
                                            msg.sender === 'user' ? 'text-[#E7BCAD]' : 'text-[#8B313C]'
                                        )}
                                    >
                                        {msg.sender === 'user' ? 'You' : 'Coach'}
                                    </p>
                                    <p className="whitespace-pre-wrap">{msg.text}</p>
                                </div>
                            ))}
                            {isThinking && (
                                <div className="bg-[#F8ECE1] border border-[rgba(123,25,40,0.16)] p-3 rounded-2xl mr-auto max-w-[130px] flex items-center space-x-1.5">
                                    <Loader2 className="w-3.5 h-3.5 text-[#CF2D20] animate-spin" />
                                    <span className="text-[11px] font-medium text-[#8B313C]">Thinking...</span>
                                </div>
                            )}
                        </div>

                        <div className="flex space-x-1.5 overflow-x-auto pb-3">
                            {['Optimize Sleep', 'Recovery Timing', 'Focus Stack', 'Check Interactions'].map((prompt) => (
                                <button
                                    key={prompt}
                                    type="button"
                                    onClick={() => handleSendChatMessage(prompt)}
                                    className="px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-[#E5F9FC] border border-[#1B6B78]/25 text-[#7B1928] hover:bg-[#E7BCAD]/60 transition-colors whitespace-nowrap cursor-pointer"
                                >
                                    {prompt}
                                </button>
                            ))}
                        </div>

                        <div className="flex space-x-2">
                            <input
                                type="text"
                                aria-label="Ask about your stack"
                                placeholder="Ask about your stack..."
                                value={chatInput}
                                onChange={(e) => setChatInput(e.target.value)}
                                className="flex-1 min-w-0 bg-[#FFFFFF] border border-[rgba(123,25,40,0.55)] rounded-xl px-4 py-2 text-xs text-[#7B1928] placeholder:text-[#8B313C] focus:outline-none focus:border-[#CF2D20]"
                                onKeyDown={(e) => e.key === 'Enter' && handleSendChatMessage()}
                            />
                            <button
                                type="button"
                                onClick={() => handleSendChatMessage()}
                                className="bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] px-4 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0"
                            >
                                Send
                            </button>
                        </div>
                    </div>

                    {/* Stack Versions */}
                    <div className="bg-[#FBF5EE] border border-[rgba(123,25,40,0.16)] rounded-2xl p-5 sm:p-6 shadow-xs">
                        <div className="flex justify-between items-center pb-3 border-b border-[rgba(123,25,40,0.12)] mb-5">
                            <div className="flex items-center space-x-2">
                                <GitBranch className="w-4 h-4 text-[#7B1928]" />
                                <h2 className="text-sm font-bold text-[#7B1928]">Stack Versions</h2>
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    setVersionError(null)
                                    setShowCommitDialog(true)
                                }}
                                className="flex items-center space-x-1 text-xs font-bold text-[#7B1928] hover:text-[#A82117] cursor-pointer"
                            >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Save Snapshot</span>
                            </button>
                        </div>

                        {showCommitDialog && (
                            <div className="bg-[#F8ECE1] border border-[rgba(123,25,40,0.20)] rounded-xl p-4 mb-4 space-y-3">
                                <div className="flex justify-between items-center">
                                    <h3 className="text-xs font-bold text-[#7B1928]">Save Stack Snapshot</h3>
                                    <button
                                        type="button"
                                        aria-label="Close snapshot dialog"
                                        onClick={() => setShowCommitDialog(false)}
                                        className="text-[#8B313C] hover:text-[#7B1928] cursor-pointer"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                                <input
                                    value={newVersionName}
                                    onChange={(e) => setNewVersionName(e.target.value)}
                                    placeholder="Version name (e.g. Hypertrophy Block v2)"
                                    className="w-full bg-[#FFFFFF] border border-[rgba(123,25,40,0.55)] rounded-xl px-3 py-2 text-xs text-[#7B1928] placeholder:text-[#8B313C] focus:outline-none focus:border-[#CF2D20]"
                                />
                                {versionError && <p className="text-xs font-semibold text-[#A82117]">{versionError}</p>}
                                <button
                                    type="button"
                                    onClick={handleCommitStack}
                                    disabled={isSavingVersion || !newVersionName.trim()}
                                    className="w-full bg-[#7B1928] hover:bg-[#54101B] disabled:opacity-50 text-[#F8ECE1] font-semibold text-xs h-9 rounded-xl transition-colors cursor-pointer"
                                >
                                    {isSavingVersion ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Save Snapshot'}
                                </button>
                            </div>
                        )}

                        {versions.length === 0 ? (
                            <p className="text-xs text-[#8B313C] text-center py-4">No stack snapshots saved yet.</p>
                        ) : (
                            <div className="space-y-3.5 relative before:absolute before:inset-y-0 before:left-3.5 before:w-0.5 before:bg-[rgba(123,25,40,0.16)]">
                                {versions.map((ver, idx) => (
                                    <div key={ver.id || `ver-${idx}`} className="relative pl-8 flex items-center justify-between gap-2">
                                        <div
                                            className={cn(
                                                'absolute left-[9px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border-2',
                                                ver.is_active
                                                    ? 'border-[#1B6B78] bg-[#E5F9FC]'
                                                    : 'border-[#9E5847] bg-[#FBF5EE]'
                                            )}
                                        />
                                        <div className="min-w-0">
                                            <h3
                                                className={cn(
                                                    'text-xs font-bold truncate',
                                                    ver.is_active ? 'text-[#1B6B78]' : 'text-[#7B1928]'
                                                )}
                                            >
                                                {ver.version_name}
                                            </h3>
                                            <span className="text-[11px] text-[#8B313C]">
                                                {formatStackVersionDate(ver.created_at)}
                                            </span>
                                        </div>

                                        {!ver.is_active && (
                                            <button
                                                type="button"
                                                onClick={() => handleRestoreVersion(ver.id, ver.version_name)}
                                                className="bg-[#F8ECE1] border border-[rgba(123,25,40,0.28)] hover:bg-[#E5F9FC] px-2.5 py-1 rounded-lg text-[#7B1928] text-[11px] font-semibold flex items-center space-x-1 cursor-pointer shrink-0"
                                            >
                                                <Undo2 className="w-3 h-3" />
                                                <span>Activate</span>
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Right Column */}
                <div className="lg:col-span-4 space-y-6 min-w-0">
                    {/* Goal Filter */}
                    <div className="bg-[#FBF5EE] border border-[rgba(123,25,40,0.16)] rounded-2xl p-5 space-y-4 shadow-xs">
                        <div className="flex items-center space-x-2 pb-3 border-b border-[rgba(123,25,40,0.12)]">
                            <Trophy className="w-4 h-4 text-[#C84B28]" />
                            <h2 className="text-sm font-bold text-[#7B1928]">Filter by Goal</h2>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                            {LIBRARY_GOALS.map((goal) => (
                                <button
                                    key={goal}
                                    type="button"
                                    onClick={() => setActiveGoal(goal)}
                                    className={cn(
                                        'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer',
                                        activeGoal === goal
                                            ? 'bg-[#7B1928] text-[#F8ECE1] border-[#7B1928]'
                                            : 'bg-[#F8ECE1] border-[rgba(123,25,40,0.20)] text-[#7B1928] hover:bg-[#E5F9FC]'
                                    )}
                                >
                                    {goal}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Stack Metrics */}
                    <div className="bg-[#FBF5EE] border border-[rgba(123,25,40,0.16)] rounded-2xl p-5 space-y-4 shadow-xs">
                        <div className="flex items-center space-x-2 pb-3 border-b border-[rgba(123,25,40,0.12)]">
                            <TrendingUp className="w-4 h-4 text-[#1B6B78]" />
                            <h2 className="text-sm font-bold text-[#7B1928]">Stack Metrics</h2>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="bg-[#F8ECE1] border border-[rgba(123,25,40,0.14)] p-3 rounded-xl">
                                <span className="text-[11px] font-medium text-[#8B313C] block">7d Adherence</span>
                                <span className="text-lg font-black text-[#7B1928] mt-0.5 block">
                                    {statsSummary.adherencePct !== null ? `${statsSummary.adherencePct}%` : '—'}
                                </span>
                            </div>
                            <div className="bg-[#F8ECE1] border border-[rgba(123,25,40,0.14)] p-3 rounded-xl">
                                <span className="text-[11px] font-medium text-[#8B313C] block">Low Stock</span>
                                <span className="text-lg font-black text-[#7B1928] mt-0.5 block">
                                    {statsSummary.lowStockCount}
                                </span>
                            </div>
                        </div>

                        <div className="space-y-1.5 pt-1">
                            <div className="flex justify-between text-xs font-medium text-[#8B313C]">
                                <span>Inventory Capacity</span>
                                <span className="text-[#7B1928] font-semibold">
                                    {statsSummary.inventoryCapacityPct !== null
                                        ? `${statsSummary.inventoryCapacityPct}%`
                                        : 'No inventory'}
                                </span>
                            </div>
                            <div className="w-full h-2 bg-[#E7BCAD]/65 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-gradient-to-r from-[#7B1928] to-[#CF2D20] transition-all"
                                    style={{ width: `${statsSummary.inventoryCapacityPct ?? 0}%` }}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Inventory */}
                    <div className="bg-[#FBF5EE] border border-[rgba(123,25,40,0.16)] rounded-2xl p-5 space-y-4 shadow-xs">
                        <div className="flex items-center space-x-2 pb-3 border-b border-[rgba(123,25,40,0.12)]">
                            <ShoppingCart className="w-4 h-4 text-[#7B1928]" />
                            <h2 className="text-sm font-bold text-[#7B1928]">Inventory</h2>
                        </div>

                        <div className="space-y-3">
                            {inventory.length === 0 ? (
                                <p className="text-xs text-[#8B313C] text-center py-2">No inventory tracked yet.</p>
                            ) : (
                                inventory.map((item, idx) => {
                                    const remaining = item.amount_remaining ?? 0
                                    const threshold = item.low_stock_threshold ?? 5
                                    const isLow = remaining <= threshold
                                    const reorderUrl = item.supplements?.reorder_url
                                    const canReorder = isSafeHttpUrl(reorderUrl)
                                    const suppName = item.supplements?.name || 'Unnamed Supplement'

                                    return (
                                        <div
                                            key={item.id || `inv-${idx}`}
                                            className="p-3 bg-[#F8ECE1] border border-[rgba(123,25,40,0.14)] rounded-xl flex items-center justify-between gap-2"
                                        >
                                            <div className="min-w-0">
                                                <h3 className="text-xs font-bold text-[#7B1928] truncate">
                                                    {suppName}
                                                </h3>
                                                <span
                                                    className={cn(
                                                        'text-[11px] block mt-0.5',
                                                        isLow ? 'text-[#A82117] font-bold' : 'text-[#8B313C] font-medium'
                                                    )}
                                                >
                                                    {remaining} {item.unit || 'servings'} left
                                                </span>
                                            </div>

                                            {canReorder && reorderUrl ? (
                                                <a
                                                    href={reorderUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="bg-[#7B1928] hover:bg-[#54101B] p-2 rounded-lg text-[#F8ECE1] transition-colors shrink-0"
                                                    aria-label={`Reorder ${suppName}`}
                                                >
                                                    <ShoppingCart className="w-3.5 h-3.5" />
                                                </a>
                                            ) : (
                                                <span
                                                    className={cn(
                                                        'text-[11px] font-semibold px-2 py-0.5 rounded-md shrink-0',
                                                        isLow
                                                            ? 'bg-[#CF2D20]/12 text-[#A82117]'
                                                            : 'bg-[#E5F9FC] text-[#1B6B78]'
                                                    )}
                                                >
                                                    {isLow ? 'Low' : 'Stocked'}
                                                </span>
                                            )}
                                        </div>
                                    )
                                })
                            )}
                        </div>
                    </div>

                    {/* Stack Alerts */}
                    <div className="bg-[#FBF5EE] border border-[rgba(123,25,40,0.16)] rounded-2xl p-5 space-y-4 shadow-xs">
                        <div className="flex items-center space-x-2 pb-3 border-b border-[rgba(123,25,40,0.12)]">
                            <AlertTriangle className="w-4 h-4 text-[#A82117]" />
                            <h2 className="text-sm font-bold text-[#7B1928]">Stack Alerts</h2>
                        </div>

                        {realAlerts.length === 0 ? (
                            <p className="text-xs text-[#8B313C]">No inventory or scheduling alerts right now.</p>
                        ) : (
                            <div className="space-y-2.5 text-xs">
                                {realAlerts.map((alertItem, idx) => (
                                    <div
                                        key={idx}
                                        className={cn(
                                            'p-3 rounded-xl border',
                                            alertItem.tone === 'amber'
                                                ? 'bg-[#E7BCAD]/55 border-[#CF2D20]/35 text-[#3D0B13]'
                                                : 'bg-[#E5F9FC] border-[#1B6B78]/30 text-[#7B1928]'
                                        )}
                                    >
                                        <span className="font-bold block mb-0.5">{alertItem.title}</span>
                                        <span className="text-xs">{alertItem.body}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Share Stack Card */}
                    <div className="bg-[#FBF5EE] border border-[rgba(123,25,40,0.16)] rounded-2xl p-5 space-y-4 shadow-xs">
                        <div className="flex items-center space-x-2 pb-3 border-b border-[rgba(123,25,40,0.12)]">
                            <Share2 className="w-4 h-4 text-[#7B1928]" />
                            <h2 className="text-sm font-bold text-[#7B1928]">Share Stack</h2>
                        </div>

                        <div
                            ref={shareCardRef}
                            className="relative rounded-2xl overflow-hidden aspect-[3/4] border border-[rgba(123,25,40,0.28)] p-5 flex flex-col justify-between shadow-lg bg-gradient-to-br from-[#7B1928] via-[#54101B] to-[#3D0B13]"
                        >
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute -top-12 -right-12 w-40 h-40 rounded-full bg-[#E6623D]/25 blur-2xl"
                            />
                            <div className="flex justify-between items-start relative z-10 gap-2">
                                <div>
                                    <span className="text-[10px] font-bold tracking-wider text-[#E5F9FC] bg-[#E5F9FC]/15 border border-[#E5F9FC]/30 px-2 py-0.5 rounded-md uppercase">
                                        SuppSync Stack
                                    </span>
                                    <h3 className="text-xs font-bold text-[#F8ECE1] leading-none mt-2">
                                        @{resolvedUsername || profile?.username || 'member'}
                                    </h3>
                                </div>
                                <div className="bg-[#F8ECE1]/15 border border-[#F8ECE1]/30 px-2.5 py-0.5 rounded-full text-[10px] font-semibold text-[#F8ECE1] shrink-0">
                                    {statsSummary.adherencePct !== null
                                        ? `${statsSummary.adherencePct}% Adherence`
                                        : `${supplements.length} Items`}
                                </div>
                            </div>

                            <div className="space-y-1.5 relative z-10 my-4">
                                {supplements.slice(0, 4).map((s, idx) => (
                                    <div
                                        key={s.id || `share-${idx}`}
                                        className="flex items-center justify-between gap-2 bg-[#3D0B13]/65 border border-[#F8ECE1]/18 px-3 py-2 rounded-xl"
                                    >
                                        <div className="flex items-center space-x-2 min-w-0">
                                            <div
                                                className="w-2 h-2 rounded-full shrink-0 border border-[#F8ECE1]/40"
                                                style={{
                                                    backgroundColor: safeColorHex(s.color_hex, '#E6623D'),
                                                }}
                                            />
                                            <span className="text-[11px] font-semibold text-[#F8ECE1] truncate">
                                                {s.name}
                                            </span>
                                        </div>
                                        <span className="text-[10px] font-medium text-[#E7BCAD] shrink-0">
                                            {s.category || 'Supplement'}
                                        </span>
                                    </div>
                                ))}
                                {supplements.length > 4 && (
                                    <p className="text-[10px] font-medium text-[#E7BCAD] text-center">
                                        + {supplements.length - 4} more supplements
                                    </p>
                                )}
                            </div>

                            <div className="flex justify-between items-center pt-3 border-t border-[#F8ECE1]/20 relative z-10">
                                <div>
                                    <span className="text-[10px] font-semibold text-[#F8ECE1] flex items-center space-x-1">
                                        <Flame className="w-3 h-3 text-[#E7BCAD]" />
                                        <span>{currentStreak} Day Streak</span>
                                    </span>
                                    <span className="text-[10px] text-[#E7BCAD] block mt-0.5">SuppSync</span>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2.5">
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={handleDownloadPng}
                                    disabled={isExporting}
                                    className="bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] font-semibold text-xs h-9 rounded-xl transition-colors flex items-center justify-center space-x-1.5 cursor-pointer"
                                >
                                    {isExporting ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                        <>
                                            <Download className="w-3.5 h-3.5" />
                                            <span>Download PNG</span>
                                        </>
                                    )}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setShowShareModal(!showShareModal)}
                                    className="bg-[#F8ECE1] border border-[rgba(123,25,40,0.32)] hover:bg-[#E5F9FC] text-[#7B1928] font-semibold text-xs h-9 rounded-xl transition-colors flex items-center justify-center space-x-1.5 cursor-pointer"
                                >
                                    <Share2 className="w-3.5 h-3.5 text-[#7B1928]" />
                                    <span>Share</span>
                                </button>
                            </div>

                            {showShareModal && (
                                <div className="bg-[#F8ECE1] border border-[rgba(123,25,40,0.18)] p-3 rounded-xl space-y-2 text-xs">
                                    <div className="grid grid-cols-4 gap-1.5 text-center">
                                        <a
                                            href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                                                `Check out my supplement stack on SuppSync (${supplements.length} supplements). ${shareOrigin}`
                                            )}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="p-2 rounded-lg hover:bg-[#E5F9FC] flex flex-col items-center justify-center text-[#7B1928] text-[10px] font-medium"
                                        >
                                            <MessageSquare className="w-3.5 h-3.5 mb-1 text-[#1B6B78]" />
                                            WhatsApp
                                        </a>
                                        <a
                                            href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                                                `Tracking my daily supplement stack on SuppSync (${currentStreak}-day streak). ${shareOrigin}`
                                            )}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="p-2 rounded-lg hover:bg-[#E5F9FC] flex flex-col items-center justify-center text-[#7B1928] text-[10px] font-medium"
                                        >
                                            <Share2 className="w-3.5 h-3.5 mb-1 text-[#7B1928]" />
                                            X
                                        </a>
                                        <button
                                            type="button"
                                            onClick={() => void handleCopyLink()}
                                            className="p-2 rounded-lg hover:bg-[#E5F9FC] flex flex-col items-center justify-center text-[#7B1928] text-[10px] font-medium cursor-pointer"
                                        >
                                            {copiedLink ? (
                                                <Check className="w-3.5 h-3.5 mb-1 text-[#1B6B78]" />
                                            ) : (
                                                <Copy className="w-3.5 h-3.5 mb-1 text-[#7B1928]" />
                                            )}
                                            {copiedLink ? 'Copied' : 'Copy'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setShareNotice(
                                                    'Download the PNG above to share directly in Instagram Stories.'
                                                )
                                                setTimeout(() => setShareNotice(null), 4000)
                                            }}
                                            className="p-2 rounded-lg hover:bg-[#E5F9FC] flex flex-col items-center justify-center text-[#7B1928] text-[10px] font-medium cursor-pointer"
                                        >
                                            <Smartphone className="w-3.5 h-3.5 mb-1 text-[#A82117]" />
                                            Instagram
                                        </button>
                                    </div>
                                    {shareNotice && (
                                        <p className="text-[11px] font-medium text-[#8B313C] text-center pt-1">
                                            {shareNotice}
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
