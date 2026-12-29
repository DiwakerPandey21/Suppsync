'use client'

import { createClient } from '@/utils/supabase/client'
import { Suspense, useEffect, useState, useMemo, useRef, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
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
    Pencil,
    NotebookPen,
} from 'lucide-react'
import { toPng } from 'html-to-image'
import Link from 'next/link'
import { AddSupplementDialog } from '@/components/library/add-supplement-dialog'
import { AddScheduleDialog } from '@/components/library/add-schedule-dialog'
import { AiAnalysisDialog } from '@/components/library/ai-analysis-dialog'
import { StackCoachDrawer } from '@/components/library/stack-coach-drawer'
import { PageContainer } from '@/components/ui/page-container'
import { PageHeader } from '@/components/ui/page-header'
import { SectionCard } from '@/components/ui/section-card'
import { StatTile } from '@/components/ui/stat-tile'
import { EmptyState } from '@/components/ui/empty-state'
import { Button } from '@/components/ui/button'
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
import { classifyTimeSlot } from '@/lib/schedule-helpers'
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

function ActionQueryWatcher({
    actionName,
    onTrigger,
}: {
    actionName: string
    onTrigger: () => void
}) {
    const searchParams = useSearchParams()
    const triggeredRef = useRef<string | null>(null)

    useEffect(() => {
        const action = searchParams.get('action')
        if (action === actionName && triggeredRef.current !== action) {
            triggeredRef.current = action
            onTrigger()
        } else if (!action) {
            triggeredRef.current = null
        }
    }, [searchParams, actionName, onTrigger])

    return null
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
        <div className="bg-[#F6F1E5] border border-[rgba(45, 75, 58,0.14)] p-3.5 rounded-2xl flex flex-col items-center justify-center">
            <div className="relative w-12 h-12 flex items-center justify-center mb-2">
                <svg className="w-full h-full transform -rotate-90" aria-hidden="true">
                    <circle cx="24" cy="24" r={r} className="stroke-[#D5DFCE]" strokeWidth="3.5" fill="transparent" />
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
                <span className="absolute text-[10px] font-bold text-[#2D4B3A]">{displayValue}</span>
            </div>
            <span className="text-[11px] font-semibold text-[#4A5D4D]">{label}</span>
        </div>
    )
}

function formatAmount(value: number): string {
    if (!Number.isFinite(value)) return '0'
    return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, '')
}

function formatSlotTotals(slotSchedules: readonly Schedule[]): string {
    if (slotSchedules.length === 0) return ''
    const byUnit = new Map<string, number>()
    for (const s of slotSchedules) {
        const unit = (s.dosage_unit || 'serving').trim()
        const amt = Number.isFinite(s.dosage_amount) ? s.dosage_amount : 0
        byUnit.set(unit, (byUnit.get(unit) ?? 0) + amt)
    }
    return Array.from(byUnit.entries())
        .slice(0, 3)
        .map(([unit, total]) => `${formatAmount(total)} ${unit}`)
        .join(' · ')
}

type GroupedSlotEntry = {
    key: string
    name: string
    colorHex: string
    totalAmount: number
    unit: string
    count: number
}

function groupSlotSchedules(slotSchedules: readonly Schedule[]): GroupedSlotEntry[] {
    const map = new Map<string, GroupedSlotEntry>()
    for (const s of slotSchedules) {
        const name = s.supplements?.name || 'Unnamed Supplement'
        const unit = (s.dosage_unit || 'serving').trim()
        const key = `${s.supplement_id || name}::${unit.toLowerCase()}`
        const amt = Number.isFinite(s.dosage_amount) ? s.dosage_amount : 0
        const existing = map.get(key)
        if (existing) {
            existing.totalAmount += amt
            existing.count += 1
        } else {
            map.set(key, {
                key,
                name,
                colorHex: safeColorHex(s.supplements?.color_hex, DEFAULT_SUPPLEMENT_COLOR),
                totalAmount: amt,
                unit,
                count: 1,
            })
        }
    }
    return Array.from(map.values())
}

function formatScheduleTimingLabel(sched: Schedule): string {
    if (sched.trigger_type && sched.trigger_type !== 'fixed') {
        const label = sched.trigger_type.replace('_', ' ')
        return label.charAt(0).toUpperCase() + label.slice(1)
    }
    const raw = (sched.time_of_day || '').trim()
    if (!raw) return classifyTimeSlot({ time_of_day: sched.time_of_day })
    return raw
        .split(/[-_\s]+/)
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join('-')
}

export default function LibraryPage() {
    const [supabase] = useState(() => createClient())
    const router = useRouter()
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
    const addSuppTriggerRef = useRef<HTMLDivElement>(null)
    const [pendingAddAction, setPendingAddAction] = useState(false)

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
    const [isCoachOpen, setIsCoachOpen] = useState(false)

    // Inline supplement edit / journal notes state
    const [editingSuppId, setEditingSuppId] = useState<string | null>(null)
    const [editName, setEditName] = useState('')
    const [editBrand, setEditBrand] = useState('')
    const [editCategory, setEditCategory] = useState('')
    const [editForm, setEditForm] = useState('Powder')
    const [editNotes, setEditNotes] = useState('')
    const [editReorderUrl, setEditReorderUrl] = useState('')
    const [isSavingEdit, setIsSavingEdit] = useState(false)
    const [editError, setEditError] = useState<string | null>(null)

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

    const handleAddQueryTrigger = useCallback(() => {
        setPendingAddAction(true)
    }, [])

    useEffect(() => {
        if (!pendingAddAction || isLoading) return
        const btn = addSuppTriggerRef.current?.querySelector<HTMLButtonElement>('button')
        if (btn) {
            btn.click()
            setPendingAddAction(false)
            router.replace('/library', { scroll: false })
        }
    }, [pendingAddAction, isLoading, router])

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

    const startEditSupplement = (sup: Supplement, e: React.MouseEvent) => {
        e.stopPropagation()
        setExpandedCard(sup.id)
        setEditingSuppId(sup.id)
        setEditName(sup.name)
        setEditBrand(sup.brand)
        setEditCategory(sup.category)
        setEditForm(sup.form || 'Powder')
        setEditNotes(sup.notes || '')
        setEditReorderUrl(sup.reorder_url || '')
        setEditError(null)
    }

    const cancelEditSupplement = (e: React.MouseEvent) => {
        e.stopPropagation()
        setEditingSuppId(null)
        setEditError(null)
    }

    const handleSaveEditSupplement = async (supId: string, e: React.FormEvent) => {
        e.preventDefault()
        e.stopPropagation()
        const trimmedName = editName.trim()
        if (!trimmedName) {
            setEditError('Supplement name is required.')
            return
        }
        const trimmedUrl = editReorderUrl.trim()
        if (trimmedUrl && !isSafeHttpUrl(trimmedUrl)) {
            setEditError('Reorder URL must start with http:// or https://')
            return
        }
        setIsSavingEdit(true)
        setEditError(null)
        try {
            const { error } = await supabase
                .from('supplements')
                .update({
                    name: trimmedName,
                    brand: editBrand.trim(),
                    category: editCategory.trim() || 'General',
                    form: editForm.trim() || 'Supplement',
                    notes: editNotes.trim() || null,
                    reorder_url: trimmedUrl || null,
                })
                .eq('id', supId)

            if (error) throw error
            setEditingSuppId(null)
            await loadData()
        } catch (err) {
            console.error('Failed to update supplement:', err)
            setEditError('Could not save supplement changes. Please try again.')
        } finally {
            setIsSavingEdit(false)
        }
    }

    const handleDeleteSupplement = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation()
        if (!confirm('Delete this supplement and its associated schedules and inventory?')) return
        try {
            setPageError(null)
            const { error } = await supabase.from('supplements').delete().eq('id', id)
            if (error) throw error
            if (editingSuppId === id) setEditingSuppId(null)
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

            const activeList = schedules.filter((s) => s.is_active)
            if (activeList.length === 0) {
                setVersionError('Add at least one active schedule before committing a stack snapshot.')
                return
            }

            const snapshot = {
                supplements: activeList.map((s) => ({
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
                    <Loader2 className="w-8 h-8 text-[#2D4B3A] animate-spin" />
                    <p className="text-xs text-[#4A5D4D] font-semibold">Loading library...</p>
                </div>
            </div>
        )
    }

    return (
        <PageContainer className="px-0 sm:px-0 lg:px-0 space-y-8 pb-24">
            <Suspense fallback={null}>
                <ActionQueryWatcher actionName="add-supplement" onTrigger={handleAddQueryTrigger} />
            </Suspense>

            <PageHeader
                title="Library"
                subtitle="Manage your supplement stack, daily schedule, inventory, and protocol versions."
                badges={
                    <>
                        <span className="bg-[#EFE2D6] border border-[rgba(45, 75, 58,0.18)] px-2.5 py-1 rounded-xl text-[11px] font-semibold text-[#2D4B3A]">
                            {supplements.length} supplements
                        </span>
                        <span className="bg-[#E4EBE0] border border-[#445642]/25 px-2.5 py-1 rounded-xl text-[11px] font-semibold text-[#445642]">
                            {statsSummary.adherencePct !== null
                                ? `${statsSummary.adherencePct}% 7d adherence`
                                : 'No recent logs'}
                        </span>
                        <span className="bg-[#FCF9F2] border border-[rgba(45, 75, 58,0.20)] px-2.5 py-1 rounded-xl text-[11px] font-semibold text-[#2D4B3A]">
                            {activeVersionName}
                        </span>
                        <span className="bg-[#D5DFCE]/70 border border-[rgba(45, 75, 58,0.22)] px-2.5 py-1 rounded-xl text-[11px] font-semibold text-[#1A2E23] inline-flex items-center space-x-1">
                            <Flame className="w-3 h-3 text-[#7D2A1B]" />
                            <span>{currentStreak}d streak</span>
                        </span>
                    </>
                }
                actions={
                    <div className="flex items-center flex-wrap gap-2.5 w-full md:w-auto">
                        <div className="relative flex-1 min-w-[180px] md:flex-none">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4A5D4D]" />
                            <input
                                type="text"
                                aria-label="Search supplement stack"
                                placeholder="Search stack..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="bg-[#FFFFFF] border border-[rgba(45, 75, 58,0.55)] rounded-xl pl-10 pr-4 h-9 text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:border-[#9A3422] w-full md:w-52"
                            />
                        </div>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setIsCoachOpen(true)}
                            className="bg-[#FCF9F2] hover:bg-[#E4EBE0] text-[#2D4B3A] border-[rgba(45, 75, 58,0.32)] rounded-xl h-9 px-3.5 font-semibold"
                        >
                            <Brain className="w-4 h-4 mr-1.5 text-[#445642]" />
                            <span>Stack Coach</span>
                        </Button>
                        <AiAnalysisDialog supplements={supplements} />
                        <div ref={addSuppTriggerRef}>
                            <AddSupplementDialog onSuccess={loadData} />
                        </div>
                    </div>
                }
            />

            {pageError && (
                <div
                    role="alert"
                    className="bg-[#9A3422]/10 border border-[#9A3422]/30 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                >
                    <div className="flex items-center gap-2.5 text-xs font-semibold text-[#7D2A1B]">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{pageError}</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => void loadData()}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2D4B3A] bg-[#FCF9F2] border border-[rgba(45, 75, 58,0.35)] px-2.5 py-1 rounded-lg hover:bg-[#E4EBE0] cursor-pointer"
                        >
                            <RefreshCw className="w-3 h-3" />
                            <span>Retry</span>
                        </button>
                        <button
                            type="button"
                            aria-label="Dismiss error"
                            onClick={() => setPageError(null)}
                            className="p-1 text-[#2D4B3A] hover:bg-[#EFE2D6] rounded-lg cursor-pointer"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Left Column */}
                <div className="lg:col-span-8 space-y-6 min-w-0">
                    {/* 7-Day Stack & Check-in Metrics */}
                    <SectionCard
                        title="7-Day Snapshot"
                        icon={<Activity className="w-4 h-4 text-[#445642]" />}
                        action={
                            <span className="text-xs font-medium text-[#4A5D4D]">
                                {statsSummary.activeSchedulesCount} active doses / day
                            </span>
                        }
                        className="space-y-4"
                    >
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                            <ProgressMiniRing
                                label="Adherence"
                                pct={statsSummary.adherencePct ?? 0}
                                displayValue={statsSummary.adherencePct !== null ? `${statsSummary.adherencePct}%` : '—'}
                                strokeClass="stroke-[#445642]"
                            />
                            <ProgressMiniRing
                                label="Sleep"
                                pct={(statsSummary.avgSleep ?? 0) * 10}
                                displayValue={statsSummary.avgSleep !== null ? statsSummary.avgSleep.toFixed(1) : '—'}
                                strokeClass="stroke-[#2D4B3A]"
                            />
                            <ProgressMiniRing
                                label="Focus"
                                pct={(statsSummary.avgFocus ?? 0) * 10}
                                displayValue={statsSummary.avgFocus !== null ? statsSummary.avgFocus.toFixed(1) : '—'}
                                strokeClass="stroke-[#7D2A1B]"
                            />
                            <ProgressMiniRing
                                label="Energy"
                                pct={(statsSummary.avgEnergy ?? 0) * 10}
                                displayValue={statsSummary.avgEnergy !== null ? statsSummary.avgEnergy.toFixed(1) : '—'}
                                strokeClass="stroke-[#825130]"
                            />
                        </div>

                        <div className="mt-4 bg-[#F6F1E5] border border-[rgba(45, 75, 58,0.14)] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <p className="text-xs font-bold text-[#2D4B3A]">Stack Overview</p>
                                <p className="text-xs text-[#4A5D4D] mt-0.5">
                                    {supplements.length === 0
                                        ? 'Add supplements to build your daily protocol and run interaction checks.'
                                        : `Tracking ${supplements.length} supplements across ${statsSummary.activeSchedulesCount} scheduled doses.`}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsCoachOpen(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E4EBE0] border border-[#445642]/25 text-xs font-semibold text-[#445642] hover:bg-[#2D4B3A] hover:text-[#F6F1E5] transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
                            >
                                <Brain className="w-3.5 h-3.5" />
                                <span>Ask Stack Coach</span>
                            </button>
                        </div>
                    </SectionCard>

                    {/* Supplement Grid */}
                    <SectionCard
                        title="Your Supplements"
                        icon={<Pill className="w-4 h-4 text-[#2D4B3A]" />}
                        action={
                            <span className="text-xs font-medium text-[#4A5D4D]">
                                {filteredSupplements.length} shown
                            </span>
                        }
                    >
                        {filteredSupplements.length === 0 ? (
                            <EmptyState
                                icon={<Pill className="w-5 h-5" />}
                                title="No supplements found"
                                description={
                                    supplements.length === 0
                                        ? 'Add your first supplement to track doses, timing, and inventory.'
                                        : 'No supplements match your current search or goal filter.'
                                }
                                action={
                                    supplements.length === 0 ? (
                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={() => {
                                                addSuppTriggerRef.current
                                                    ?.querySelector<HTMLButtonElement>('button')
                                                    ?.click()
                                            }}
                                            className="bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5]"
                                        >
                                            <Plus className="w-4 h-4 mr-1.5" />
                                            Add Supplement
                                        </Button>
                                    ) : (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() => {
                                                setSearchQuery('')
                                                setActiveGoal('All')
                                            }}
                                        >
                                            Reset Filters
                                        </Button>
                                    )
                                }
                            />
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                                {filteredSupplements.map((sup, idx) => {
                                    const supKey = sup.id || `supp-${idx}`
                                    const isExpanded = expandedCard === supKey
                                    const isEditingThis = editingSuppId === sup.id
                                    const isFav = favorites.includes(supKey)
                                    const hasInventory = inventory.find((i) => i.supplement_id === sup.id)
                                    const supSchedules = activeSchedules.filter((s) => s.supplement_id === sup.id)
                                    const primaryDose = supSchedules[0]
                                    const accentHex = safeColorHex(sup.color_hex, DEFAULT_SUPPLEMENT_COLOR)

                                    const hasRealBrand =
                                        Boolean(sup.brand) && sup.brand.trim().toLowerCase() !== 'generic'
                                    const doseAndTime = primaryDose
                                        ? `${formatAmount(primaryDose.dosage_amount)} ${primaryDose.dosage_unit} · ${formatScheduleTimingLabel(primaryDose)}${supSchedules.length > 1 ? ` (+${supSchedules.length - 1})` : ''}`
                                        : 'Unscheduled · Optional timing'
                                    const compactSubtitle = hasRealBrand
                                        ? `${sup.brand} · ${doseAndTime}`
                                        : doseAndTime

                                    return (
                                        <div
                                            key={supKey}
                                            onClick={() => {
                                                if (!isEditingThis) {
                                                    setExpandedCard(isExpanded ? null : supKey)
                                                }
                                            }}
                                            className={cn(
                                                'p-4 rounded-2xl border cursor-pointer transition-colors relative overflow-hidden flex flex-col justify-between bg-[#F6F1E5]/70',
                                                isExpanded
                                                    ? 'border-[#2D4B3A] bg-[#FCF9F2]'
                                                    : 'border-[rgba(45, 75, 58,0.16)] hover:border-[rgba(45, 75, 58,0.38)]'
                                            )}
                                        >
                                            <div
                                                className="absolute left-0 top-0 bottom-0 w-1.5"
                                                style={{ backgroundColor: accentHex }}
                                            />

                                            <div>
                                                <div className="flex justify-between items-start gap-2 pl-2">
                                                    <div className="min-w-0">
                                                        <span className="text-[11px] font-semibold text-[#445642] block truncate">
                                                            {compactSubtitle}
                                                        </span>
                                                        <h3 className="text-sm font-bold text-[#2D4B3A] leading-snug mt-0.5 break-words">
                                                            {sup.name}
                                                        </h3>
                                                    </div>
                                                    <div className="flex items-center space-x-0.5 shrink-0">
                                                        <button
                                                            type="button"
                                                            onClick={(e) => startEditSupplement(sup, e)}
                                                            className="p-1.5 rounded-lg text-[#4A5D4D] hover:text-[#2D4B3A] hover:bg-[#EFE2D6] transition-colors cursor-pointer"
                                                            title="Edit supplement & notes"
                                                            aria-label={`Edit ${sup.name}`}
                                                        >
                                                            <Pencil className="w-3.5 h-3.5" />
                                                        </button>
                                                        <Link
                                                            href={safeResearchHref(sup.name)}
                                                            onClick={(e) => e.stopPropagation()}
                                                            className="p-1.5 rounded-lg text-[#4A5D4D] hover:text-[#445642] hover:bg-[#E4EBE0]"
                                                            title="Research summary"
                                                            aria-label={`Research ${sup.name}`}
                                                        >
                                                            <BookOpen className="w-3.5 h-3.5" />
                                                        </Link>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => toggleFavorite(supKey, e)}
                                                            className={cn(
                                                                'p-1.5 rounded-lg transition-colors hover:bg-[#EFE2D6] cursor-pointer',
                                                                isFav ? 'text-[#7D2A1B]' : 'text-[#4A5D4D]'
                                                            )}
                                                            aria-label="Favorite"
                                                        >
                                                            <Star className={cn('w-3.5 h-3.5', isFav && 'fill-current')} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => handleDeleteSupplement(sup.id, e)}
                                                            className="p-1.5 rounded-lg text-[#4A5D4D] hover:text-[#7D2A1B] hover:bg-[#9A3422]/10 transition-colors cursor-pointer"
                                                            aria-label="Delete supplement"
                                                        >
                                                            <Trash className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </div>

                                                <div className="flex items-center flex-wrap gap-1.5 mt-2.5 pl-2">
                                                    <span className="text-[11px] font-semibold text-[#2D4B3A] bg-[#EFE2D6] px-2 py-0.5 rounded-md">
                                                        {sup.category}
                                                    </span>
                                                    {sup.form && sup.form.toLowerCase() !== 'supplement' && (
                                                        <span className="text-[11px] font-medium text-[#4A5D4D] bg-[#FCF9F2] border border-[rgba(45, 75, 58,0.14)] px-2 py-0.5 rounded-md">
                                                            {sup.form}
                                                        </span>
                                                    )}
                                                    {sup.notes && (
                                                        <span className="text-[11px] font-medium text-[#445642] bg-[#E4EBE0] px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                                                            <NotebookPen className="w-3 h-3" />
                                                            <span>Notes</span>
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            {isExpanded && (
                                                <div
                                                    className="mt-3.5 pt-3.5 border-t border-[rgba(45, 75, 58,0.12)] pl-2 space-y-3 text-xs"
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    {isEditingThis ? (
                                                        <form
                                                            onSubmit={(e) => void handleSaveEditSupplement(sup.id, e)}
                                                            className="space-y-2.5"
                                                        >
                                                            <div className="grid grid-cols-2 gap-2">
                                                                <input
                                                                    type="text"
                                                                    aria-label="Supplement name"
                                                                    value={editName}
                                                                    onChange={(e) => setEditName(e.target.value)}
                                                                    placeholder="Name"
                                                                    className="col-span-2 bg-[#FFFFFF] border border-[rgba(45, 75, 58,0.55)] rounded-lg px-2.5 py-1.5 text-xs text-[#2D4B3A] focus:outline-none focus:border-[#9A3422]"
                                                                    required
                                                                />
                                                                <input
                                                                    type="text"
                                                                    aria-label="Brand"
                                                                    value={editBrand}
                                                                    onChange={(e) => setEditBrand(e.target.value)}
                                                                    placeholder="Brand (optional)"
                                                                    className="bg-[#FFFFFF] border border-[rgba(45, 75, 58,0.55)] rounded-lg px-2.5 py-1.5 text-xs text-[#2D4B3A] focus:outline-none focus:border-[#9A3422]"
                                                                />
                                                                <input
                                                                    type="text"
                                                                    aria-label="Category"
                                                                    value={editCategory}
                                                                    onChange={(e) => setEditCategory(e.target.value)}
                                                                    placeholder="Category"
                                                                    className="bg-[#FFFFFF] border border-[rgba(45, 75, 58,0.55)] rounded-lg px-2.5 py-1.5 text-xs text-[#2D4B3A] focus:outline-none focus:border-[#9A3422]"
                                                                />
                                                                <select
                                                                    aria-label="Form"
                                                                    value={editForm}
                                                                    onChange={(e) => setEditForm(e.target.value)}
                                                                    className="bg-[#FFFFFF] border border-[rgba(45, 75, 58,0.55)] rounded-lg px-2.5 py-1.5 text-xs text-[#2D4B3A] [color-scheme:light] focus:outline-none"
                                                                >
                                                                    <option value="Powder">Powder</option>
                                                                    <option value="Pill">Pill</option>
                                                                    <option value="Liquid">Liquid</option>
                                                                    <option value="Gummy">Gummy</option>
                                                                    <option value="Supplement">Supplement</option>
                                                                </select>
                                                                <input
                                                                    type="url"
                                                                    aria-label="Reorder URL"
                                                                    value={editReorderUrl}
                                                                    onChange={(e) => setEditReorderUrl(e.target.value)}
                                                                    placeholder="Reorder URL (https://...)"
                                                                    className="bg-[#FFFFFF] border border-[rgba(45, 75, 58,0.55)] rounded-lg px-2.5 py-1.5 text-xs text-[#2D4B3A] focus:outline-none focus:border-[#9A3422]"
                                                                />
                                                            </div>
                                                            <textarea
                                                                aria-label="Journal and notes"
                                                                value={editNotes}
                                                                onChange={(e) => setEditNotes(e.target.value)}
                                                                placeholder="Journal / notes (e.g. take with fat-containing meal)..."
                                                                rows={2}
                                                                className="w-full bg-[#FFFFFF] border border-[rgba(45, 75, 58,0.55)] rounded-lg px-2.5 py-1.5 text-xs text-[#2D4B3A] focus:outline-none focus:border-[#9A3422]"
                                                            />
                                                            {editError && (
                                                                <p className="text-[11px] font-semibold text-[#7D2A1B]">
                                                                    {editError}
                                                                </p>
                                                            )}
                                                            <div className="flex justify-end gap-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={cancelEditSupplement}
                                                                    className="px-2.5 py-1 rounded-lg border border-[rgba(45, 75, 58,0.30)] text-[#2D4B3A] text-[11px] font-semibold hover:bg-[#EFE2D6] cursor-pointer"
                                                                >
                                                                    Cancel
                                                                </button>
                                                                <button
                                                                    type="submit"
                                                                    disabled={isSavingEdit}
                                                                    className="px-3 py-1 rounded-lg bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] text-[11px] font-semibold cursor-pointer"
                                                                >
                                                                    {isSavingEdit ? 'Saving...' : 'Save'}
                                                                </button>
                                                            </div>
                                                        </form>
                                                    ) : (
                                                        <>
                                                            <div className="flex flex-wrap justify-between items-center gap-2 text-[#4A5D4D]">
                                                                <div>
                                                                    <span className="block">Schedule:</span>
                                                                    <span className="font-bold text-[#2D4B3A]">
                                                                        {supSchedules.length > 0
                                                                            ? supSchedules
                                                                                  .map(
                                                                                      (s) =>
                                                                                          `${formatAmount(s.dosage_amount)} ${s.dosage_unit} · ${formatScheduleTimingLabel(s)}`
                                                                                  )
                                                                                  .join(', ')
                                                                            : 'Unscheduled'}
                                                                    </span>
                                                                </div>
                                                                <AddScheduleDialog
                                                                    supplementId={sup.id}
                                                                    supplementName={sup.name}
                                                                    supplementForm={sup.form}
                                                                    existingSchedules={schedules}
                                                                    onSuccess={loadData}
                                                                />
                                                            </div>

                                                            {hasInventory ? (
                                                                <div className="flex justify-between items-center text-[#4A5D4D]">
                                                                    <span>Remaining:</span>
                                                                    <span
                                                                        className={cn(
                                                                            'font-bold',
                                                                            hasInventory.amount_remaining <=
                                                                                (hasInventory.low_stock_threshold ?? 5)
                                                                                ? 'text-[#7D2A1B]'
                                                                                : 'text-[#445642]'
                                                                        )}
                                                                    >
                                                                        {hasInventory.amount_remaining}{' '}
                                                                        {hasInventory.unit || 'doses'}
                                                                    </span>
                                                                </div>
                                                            ) : (
                                                                <div className="text-[#4A5D4D]">Inventory not tracked</div>
                                                            )}

                                                            <div className="flex items-start justify-between gap-2 border-l-2 border-[#2D4B3A]/30 pl-2.5">
                                                                <p className="text-[#2D4B3A]">
                                                                    {sup.notes || 'No journal notes yet.'}
                                                                </p>
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => startEditSupplement(sup, e)}
                                                                    className="text-[11px] font-semibold text-[#445642] hover:underline shrink-0 cursor-pointer"
                                                                >
                                                                    Edit
                                                                </button>
                                                            </div>
                                                        </>
                                                    )}
                                                </div>
                                            )}

                                            <div className="flex justify-between items-center mt-3 pt-2.5 border-t border-[rgba(45, 75, 58,0.10)] pl-2">
                                                <span className="text-[11px] font-medium text-[#4A5D4D]">
                                                    {isExpanded ? 'Collapse' : 'Schedule & notes'}
                                                </span>
                                                <ChevronRight
                                                    className={cn(
                                                        'w-3.5 h-3.5 text-[#4A5D4D] transition-transform',
                                                        isExpanded && 'rotate-90'
                                                    )}
                                                />
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </SectionCard>

                    {/* Daily Schedule Timeline */}
                    <SectionCard
                        title="Daily Schedule Timeline"
                        subtitle={`${activeSchedules.length} active scheduled ${activeSchedules.length === 1 ? 'dose' : 'doses'} per day`}
                        icon={<Clock className="w-4 h-4 text-[#2D4B3A]" />}
                    >
                        {activeSchedules.length === 0 ? (
                            <EmptyState
                                icon={<Clock className="w-5 h-5" />}
                                title="No scheduled doses yet"
                                description="Open any supplement card above and choose Schedule to organize your daily timing."
                            />
                        ) : (
                            <div className="relative border-l-2 border-[rgba(45, 75, 58,0.20)] pl-6 ml-2 space-y-6">
                                {(['Morning', 'Afternoon', 'Evening', 'Night'] as const).map((slot) => {
                                    const slotSchedules = timelineSlots[slot]
                                    const groupedEntries = groupSlotSchedules(slotSchedules)
                                    const slotTotals = formatSlotTotals(slotSchedules)

                                    return (
                                        <div key={slot} className="relative">
                                            <div className="absolute -left-[31px] top-1 w-4 h-4 rounded-full bg-[#FCF9F2] border-2 border-[#2D4B3A] flex items-center justify-center">
                                                <div className="w-1.5 h-1.5 rounded-full bg-[#9A3422]" />
                                            </div>

                                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                                <h3 className="text-xs font-bold text-[#2D4B3A] flex items-center gap-1.5">
                                                    <span>{slot}</span>
                                                    <span className="text-[11px] text-[#4A5D4D] font-medium">
                                                        ({slotSchedules.length}{' '}
                                                        {slotSchedules.length === 1 ? 'dose' : 'doses'})
                                                    </span>
                                                </h3>
                                                {slotTotals && (
                                                    <span className="text-[11px] font-semibold text-[#445642] bg-[#E4EBE0] border border-[#445642]/20 px-2 py-0.5 rounded-full">
                                                        Daily total: {slotTotals}
                                                    </span>
                                                )}
                                            </div>

                                            {groupedEntries.length === 0 ? (
                                                <p className="text-xs text-[#4A5D4D]">No supplements scheduled.</p>
                                            ) : (
                                                <div className="flex flex-wrap gap-2">
                                                    {groupedEntries.map((entry) => (
                                                        <div
                                                            key={`${slot}-${entry.key}`}
                                                            className="px-3 py-1.5 rounded-xl bg-[#F6F1E5] border border-[rgba(45, 75, 58,0.18)] flex items-center space-x-2 text-xs text-[#2D4B3A]"
                                                        >
                                                            <div
                                                                className="w-2 h-2 rounded-full shrink-0"
                                                                style={{ backgroundColor: entry.colorHex }}
                                                            />
                                                            <span className="font-semibold">{entry.name}</span>
                                                            <span className="text-[11px] text-[#4A5D4D]">
                                                                {formatAmount(entry.totalAmount)} {entry.unit}
                                                            </span>
                                                            {entry.count > 1 && (
                                                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[#EFE2D6] text-[#2D4B3A]">
                                                                    &times;{entry.count}
                                                                </span>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </SectionCard>

                    {/* Stack Versions */}
                    <SectionCard
                        title="Stack Versions"
                        icon={<GitBranch className="w-4 h-4 text-[#2D4B3A]" />}
                        action={
                            <button
                                type="button"
                                onClick={() => {
                                    setVersionError(null)
                                    setShowCommitDialog(true)
                                }}
                                className="flex items-center space-x-1 text-xs font-bold text-[#2D4B3A] hover:text-[#7D2A1B] cursor-pointer"
                            >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Save Snapshot</span>
                            </button>
                        }
                    >
                        {showCommitDialog && (
                            <div className="bg-[#F6F1E5] border border-[rgba(45, 75, 58,0.20)] rounded-xl p-4 mb-4 space-y-3">
                                <div className="flex justify-between items-center">
                                    <h3 className="text-xs font-bold text-[#2D4B3A]">Save Stack Snapshot</h3>
                                    <button
                                        type="button"
                                        aria-label="Close snapshot dialog"
                                        onClick={() => setShowCommitDialog(false)}
                                        className="text-[#4A5D4D] hover:text-[#2D4B3A] cursor-pointer"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                                <input
                                    value={newVersionName}
                                    onChange={(e) => setNewVersionName(e.target.value)}
                                    placeholder="Version name (e.g. Hypertrophy Block v2)"
                                    className="w-full bg-[#FFFFFF] border border-[rgba(45, 75, 58,0.55)] rounded-xl px-3 py-2 text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:border-[#9A3422]"
                                />
                                {versionError && <p className="text-xs font-semibold text-[#7D2A1B]">{versionError}</p>}
                                <button
                                    type="button"
                                    onClick={handleCommitStack}
                                    disabled={isSavingVersion || !newVersionName.trim()}
                                    className="w-full bg-[#2D4B3A] hover:bg-[#20372A] disabled:opacity-50 text-[#F6F1E5] font-semibold text-xs h-9 rounded-xl transition-colors cursor-pointer"
                                >
                                    {isSavingVersion ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Save Snapshot'}
                                </button>
                            </div>
                        )}

                        {versions.length === 0 ? (
                            <EmptyState
                                icon={<GitBranch className="w-5 h-5" />}
                                title="No stack snapshots saved"
                                description="Save a snapshot of your current active schedule to compare or switch protocols later."
                            />
                        ) : (
                            <div className="space-y-3.5 relative before:absolute before:inset-y-0 before:left-3.5 before:w-0.5 before:bg-[rgba(45, 75, 58,0.16)]">
                                {versions.map((ver, idx) => (
                                    <div key={ver.id || `ver-${idx}`} className="relative pl-8 flex items-center justify-between gap-2">
                                        <div
                                            className={cn(
                                                'absolute left-[9px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border-2',
                                                ver.is_active
                                                    ? 'border-[#445642] bg-[#E4EBE0]'
                                                    : 'border-[#825130] bg-[#FCF9F2]'
                                            )}
                                        />
                                        <div className="min-w-0">
                                            <h3
                                                className={cn(
                                                    'text-xs font-bold truncate',
                                                    ver.is_active ? 'text-[#445642]' : 'text-[#2D4B3A]'
                                                )}
                                            >
                                                {ver.version_name}
                                            </h3>
                                            <span className="text-[11px] text-[#4A5D4D]">
                                                {formatStackVersionDate(ver.created_at)}
                                            </span>
                                        </div>

                                        {!ver.is_active && (
                                            <button
                                                type="button"
                                                onClick={() => handleRestoreVersion(ver.id, ver.version_name)}
                                                className="bg-[#F6F1E5] border border-[rgba(45, 75, 58,0.28)] hover:bg-[#E4EBE0] px-2.5 py-1 rounded-lg text-[#2D4B3A] text-[11px] font-semibold flex items-center space-x-1 cursor-pointer shrink-0"
                                            >
                                                <Undo2 className="w-3 h-3" />
                                                <span>Activate</span>
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </SectionCard>
                </div>

                {/* Right Column */}
                <div className="lg:col-span-4 space-y-6 min-w-0">
                    {/* Goal Filter */}
                    <SectionCard
                        title="Filter by Goal"
                        icon={<Trophy className="w-4 h-4 text-[#7D2A1B]" />}
                    >
                        <div className="flex flex-wrap gap-1.5">
                            {LIBRARY_GOALS.map((goal) => (
                                <button
                                    key={goal}
                                    type="button"
                                    onClick={() => setActiveGoal(goal)}
                                    className={cn(
                                        'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer',
                                        activeGoal === goal
                                            ? 'bg-[#2D4B3A] text-[#F6F1E5] border-[#2D4B3A]'
                                            : 'bg-[#F6F1E5] border-[rgba(45, 75, 58,0.20)] text-[#2D4B3A] hover:bg-[#E4EBE0]'
                                    )}
                                >
                                    {goal}
                                </button>
                            ))}
                        </div>
                    </SectionCard>

                    {/* Stack Metrics */}
                    <SectionCard
                        title="Stack Metrics"
                        icon={<TrendingUp className="w-4 h-4 text-[#445642]" />}
                    >
                        <div className="grid grid-cols-2 gap-3">
                            <StatTile
                                label="7d Adherence"
                                value={statsSummary.adherencePct !== null ? `${statsSummary.adherencePct}%` : '—'}
                                tone="teal"
                            />
                            <StatTile
                                label="Low Stock"
                                value={statsSummary.lowStockCount}
                                tone={statsSummary.lowStockCount > 0 ? 'ember' : 'default'}
                            />
                        </div>

                        <div className="space-y-1.5 pt-4">
                            <div className="flex justify-between text-xs font-medium text-[#4A5D4D]">
                                <span>Inventory Capacity</span>
                                <span className="text-[#2D4B3A] font-semibold">
                                    {statsSummary.inventoryCapacityPct !== null
                                        ? `${statsSummary.inventoryCapacityPct}%`
                                        : 'No inventory'}
                                </span>
                            </div>
                            <div className="w-full h-2 bg-[#D5DFCE]/65 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-gradient-to-r from-[#2D4B3A] to-[#9A3422] transition-all"
                                    style={{ width: `${statsSummary.inventoryCapacityPct ?? 0}%` }}
                                />
                            </div>
                        </div>
                    </SectionCard>

                    {/* Inventory */}
                    <SectionCard
                        title="Inventory"
                        icon={<ShoppingCart className="w-4 h-4 text-[#2D4B3A]" />}
                    >
                        <div className="space-y-2.5">
                            {inventory.length === 0 ? (
                                <p className="text-xs text-[#4A5D4D] text-center py-2">No inventory tracked yet.</p>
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
                                            className="p-3 bg-[#F6F1E5] border border-[rgba(45, 75, 58,0.14)] rounded-xl flex items-center justify-between gap-2"
                                        >
                                            <div className="min-w-0">
                                                <h3 className="text-xs font-bold text-[#2D4B3A] truncate">
                                                    {suppName}
                                                </h3>
                                                <span
                                                    className={cn(
                                                        'text-[11px] block mt-0.5',
                                                        isLow ? 'text-[#7D2A1B] font-bold' : 'text-[#4A5D4D] font-medium'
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
                                                    className="bg-[#2D4B3A] hover:bg-[#20372A] p-2 rounded-lg text-[#F6F1E5] transition-colors shrink-0"
                                                    aria-label={`Reorder ${suppName}`}
                                                >
                                                    <ShoppingCart className="w-3.5 h-3.5" />
                                                </a>
                                            ) : (
                                                <span
                                                    className={cn(
                                                        'text-[11px] font-semibold px-2 py-0.5 rounded-md shrink-0',
                                                        isLow
                                                            ? 'bg-[#9A3422]/12 text-[#7D2A1B]'
                                                            : 'bg-[#E4EBE0] text-[#445642]'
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
                    </SectionCard>

                    {/* Stack Alerts */}
                    <SectionCard
                        title="Stack Alerts"
                        icon={<AlertTriangle className="w-4 h-4 text-[#7D2A1B]" />}
                    >
                        {realAlerts.length === 0 ? (
                            <p className="text-xs text-[#4A5D4D]">No inventory or scheduling alerts right now.</p>
                        ) : (
                            <div className="space-y-2.5 text-xs">
                                {realAlerts.map((alertItem, idx) => (
                                    <div
                                        key={idx}
                                        className={cn(
                                            'p-3 rounded-xl border',
                                            alertItem.tone === 'amber'
                                                ? 'bg-[#D5DFCE]/55 border-[#9A3422]/35 text-[#1A2E23]'
                                                : 'bg-[#E4EBE0] border-[#445642]/30 text-[#2D4B3A]'
                                        )}
                                    >
                                        <span className="font-bold block mb-0.5">{alertItem.title}</span>
                                        <span className="text-xs">{alertItem.body}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </SectionCard>

                    {/* Compact Share Stack Card */}
                    <SectionCard
                        title="Share Stack"
                        icon={<Share2 className="w-4 h-4 text-[#2D4B3A]" />}
                    >
                        <div className="space-y-3">
                            <div
                                ref={shareCardRef}
                                className="relative rounded-2xl overflow-hidden border border-[rgba(45, 75, 58,0.28)] p-4 space-y-3 shadow-lg bg-gradient-to-br from-[#2D4B3A] via-[#20372A] to-[#1A2E23]"
                            >
                                <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute -top-10 -right-10 w-32 h-32 rounded-full bg-[#C79672]/25 blur-2xl"
                                />
                                <div className="flex justify-between items-start relative z-10 gap-2">
                                    <div>
                                        <span className="text-[10px] font-bold tracking-wider text-[#E4EBE0] bg-[#E4EBE0]/15 border border-[#E4EBE0]/30 px-2 py-0.5 rounded-md uppercase">
                                            SuppSync Stack
                                        </span>
                                        <h3 className="text-xs font-bold text-[#F6F1E5] leading-none mt-2">
                                            @{resolvedUsername || profile?.username || 'member'}
                                        </h3>
                                    </div>
                                    <div className="bg-[#F6F1E5]/15 border border-[#F6F1E5]/30 px-2.5 py-0.5 rounded-full text-[10px] font-semibold text-[#F6F1E5] shrink-0">
                                        {statsSummary.adherencePct !== null
                                            ? `${statsSummary.adherencePct}% Adherence`
                                            : `${supplements.length} Items`}
                                    </div>
                                </div>

                                <div className="space-y-1.5 relative z-10">
                                    {supplements.length === 0 ? (
                                        <p className="text-[11px] text-[#D5DFCE] bg-[#1A2E23]/55 border border-[#F6F1E5]/15 px-3 py-2 rounded-xl text-center">
                                            Add supplements to generate your stack card.
                                        </p>
                                    ) : (
                                        <>
                                            {supplements.slice(0, 4).map((s, idx) => (
                                                <div
                                                    key={s.id || `share-${idx}`}
                                                    className="flex items-center justify-between gap-2 bg-[#1A2E23]/65 border border-[#F6F1E5]/18 px-3 py-1.5 rounded-xl"
                                                >
                                                    <div className="flex items-center space-x-2 min-w-0">
                                                        <div
                                                            className="w-2 h-2 rounded-full shrink-0 border border-[#F6F1E5]/40"
                                                            style={{
                                                                backgroundColor: safeColorHex(s.color_hex, '#C79672'),
                                                            }}
                                                        />
                                                        <span className="text-[11px] font-semibold text-[#F6F1E5] truncate">
                                                            {s.name}
                                                        </span>
                                                    </div>
                                                    <span className="text-[10px] font-medium text-[#D5DFCE] shrink-0">
                                                        {s.category || 'Supplement'}
                                                    </span>
                                                </div>
                                            ))}
                                            {supplements.length > 4 && (
                                                <p className="text-[10px] font-medium text-[#D5DFCE] text-center">
                                                    + {supplements.length - 4} more supplements
                                                </p>
                                            )}
                                        </>
                                    )}
                                </div>

                                <div className="flex justify-between items-center pt-2.5 border-t border-[#F6F1E5]/20 relative z-10">
                                    <span className="text-[10px] font-semibold text-[#F6F1E5] inline-flex items-center space-x-1">
                                        <Flame className="w-3 h-3 text-[#D5DFCE]" />
                                        <span>{currentStreak} Day Streak</span>
                                    </span>
                                    <span className="text-[10px] text-[#D5DFCE]">SuppSync</span>
                                </div>
                            </div>

                            <div className="space-y-2.5">
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={handleDownloadPng}
                                        disabled={isExporting}
                                        className="bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] font-semibold text-xs h-9 rounded-xl transition-colors flex items-center justify-center space-x-1.5 cursor-pointer"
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
                                        className="bg-[#F6F1E5] border border-[rgba(45, 75, 58,0.32)] hover:bg-[#E4EBE0] text-[#2D4B3A] font-semibold text-xs h-9 rounded-xl transition-colors flex items-center justify-center space-x-1.5 cursor-pointer"
                                    >
                                        <Share2 className="w-3.5 h-3.5 text-[#2D4B3A]" />
                                        <span>Share</span>
                                    </button>
                                </div>

                                {showShareModal && (
                                    <div className="bg-[#F6F1E5] border border-[rgba(45, 75, 58,0.18)] p-3 rounded-xl space-y-2 text-xs">
                                        <div className="grid grid-cols-4 gap-1.5 text-center">
                                            <a
                                                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                                                    `Check out my supplement stack on SuppSync (${supplements.length} supplements). ${shareOrigin}`
                                                )}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="p-2 rounded-lg hover:bg-[#E4EBE0] flex flex-col items-center justify-center text-[#2D4B3A] text-[10px] font-medium"
                                            >
                                                <MessageSquare className="w-3.5 h-3.5 mb-1 text-[#445642]" />
                                                WhatsApp
                                            </a>
                                            <a
                                                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                                                    `Tracking my daily supplement stack on SuppSync (${currentStreak}-day streak). ${shareOrigin}`
                                                )}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="p-2 rounded-lg hover:bg-[#E4EBE0] flex flex-col items-center justify-center text-[#2D4B3A] text-[10px] font-medium"
                                            >
                                                <Share2 className="w-3.5 h-3.5 mb-1 text-[#2D4B3A]" />
                                                X
                                            </a>
                                            <button
                                                type="button"
                                                onClick={() => void handleCopyLink()}
                                                className="p-2 rounded-lg hover:bg-[#E4EBE0] flex flex-col items-center justify-center text-[#2D4B3A] text-[10px] font-medium cursor-pointer"
                                            >
                                                {copiedLink ? (
                                                    <Check className="w-3.5 h-3.5 mb-1 text-[#445642]" />
                                                ) : (
                                                    <Copy className="w-3.5 h-3.5 mb-1 text-[#2D4B3A]" />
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
                                                className="p-2 rounded-lg hover:bg-[#E4EBE0] flex flex-col items-center justify-center text-[#2D4B3A] text-[10px] font-medium cursor-pointer"
                                            >
                                                <Smartphone className="w-3.5 h-3.5 mb-1 text-[#7D2A1B]" />
                                                Instagram
                                            </button>
                                        </div>
                                        {shareNotice && (
                                            <p className="text-[11px] font-medium text-[#4A5D4D] text-center pt-1">
                                                {shareNotice}
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </SectionCard>
                </div>
            </div>

            <StackCoachDrawer
                open={isCoachOpen}
                onClose={() => setIsCoachOpen(false)}
                supplements={supplements}
                recentScores={recentScores}
            />
        </PageContainer>
    )
}
