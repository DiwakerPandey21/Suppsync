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
    Pencil,
    NotebookPen,
    Moon,
    Dumbbell,
    Sparkles,
    Wind,
    HeartPulse,
    Layers,
} from 'lucide-react'
import { toPng } from 'html-to-image'
import Link from 'next/link'
import { AddSupplementDialog } from '@/components/library/add-supplement-dialog'
import { AddScheduleDialog } from '@/components/library/add-schedule-dialog'
import { AiAnalysisDialog } from '@/components/library/ai-analysis-dialog'
import { StackCoachDrawer } from '@/components/library/stack-coach-drawer'
import { PillTabs, Window, type Item as TabItem } from '@/components/haven/haven-controls'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { PageHeader } from '@/components/ui/page-header'
import { SectionCard } from '@/components/ui/section-card'
import { StatTile } from '@/components/ui/stat-tile'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState, LoadingSkeleton } from '@/components/ui/haven-states'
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
import { classifyTimeSlot, groupDuplicateSlotSchedules } from '@/lib/schedule-helpers'
import {
    computeCurrentStreak,
    computeWindowAdherencePct,
    getLocalDateString,
    syncUserStatsToProfileAndLeaderboard,
    type ScheduleAdherenceInput,
} from '@/lib/stats-helpers'
import { ensureUserProfile, resolveProfileIdentity } from '@/lib/profile-helpers'

const LIBRARY_TAB_ITEMS: TabItem[] = [
    { id: 'All', label: 'All stack', icon: <Layers className="w-4 h-4" /> },
    { id: 'Sleep', label: 'Sleep', icon: <Moon className="w-4 h-4" /> },
    { id: 'Recovery', label: 'Recovery', icon: <Dumbbell className="w-4 h-4" /> },
    { id: 'Focus', label: 'Focus', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'Stress', label: 'Stress', icon: <Wind className="w-4 h-4" /> },
    { id: 'Longevity', label: 'Longevity', icon: <HeartPulse className="w-4 h-4" /> },
]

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
        <div className="bg-white/[0.06] border border-white/14 p-3.5 rounded-2xl flex flex-col items-center justify-center">
            <div className="relative w-12 h-12 flex items-center justify-center mb-2">
                <svg className="w-full h-full transform -rotate-90" aria-hidden="true">
                    <circle cx="24" cy="24" r={r} className="stroke-white/20" strokeWidth="3.5" fill="transparent" />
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
                <span className="absolute text-[10px] font-bold text-white tabular-nums">{displayValue}</span>
            </div>
            <span className="text-[11px] font-semibold text-white/80">{label}</span>
        </div>
    )
}

function formatAmount(value: number): string {
    if (!Number.isFinite(value)) return '0'
    return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, '')
}

/** Shows daily total per slot ONLY when every schedule in that slot uses the same unit. */
function formatSlotTotals(slotSchedules: readonly Schedule[]): string | null {
    if (slotSchedules.length === 0) return null
    let sharedUnitLower: string | null = null
    let sharedUnitDisplay = ''
    let totalAmount = 0

    for (const s of slotSchedules) {
        const unit = (s.dosage_unit || '').trim()
        const amt = Number.isFinite(s.dosage_amount) ? s.dosage_amount : 0
        if (!unit || amt <= 0) return null

        const lower = unit.toLowerCase()
        if (sharedUnitLower === null) {
            sharedUnitLower = lower
            sharedUnitDisplay = unit
        } else if (sharedUnitLower !== lower) {
            return null
        }
        totalAmount += amt
    }

    if (!sharedUnitDisplay) return null
    return `${formatAmount(totalAmount)} ${sharedUnitDisplay}`
}

type GroupedSlotEntry = {
    key: string
    supplementId: string
    name: string
    colorHex: string
    totalAmount: number | null
    unitLabel: string
    count: number
}

function groupSlotSchedules(slotSchedules: readonly Schedule[]): GroupedSlotEntry[] {
    const map = new Map<string, {
        supplementId: string
        name: string
        colorHex: string
        schedules: Schedule[]
    }>()

    for (const s of slotSchedules) {
        const supplementId = s.supplement_id || s.supplements?.id || s.id
        const name = s.supplements?.name || 'Unnamed Supplement'
        const existing = map.get(supplementId)
        if (existing) {
            existing.schedules.push(s)
        } else {
            map.set(supplementId, {
                supplementId,
                name,
                colorHex: safeColorHex(s.supplements?.color_hex, DEFAULT_SUPPLEMENT_COLOR),
                schedules: [s],
            })
        }
    }

    const entries: GroupedSlotEntry[] = []
    for (const [key, item] of map.entries()) {
        let sharedUnitLower: string | null = null
        let sharedUnitDisplay = ''
        let total = 0
        let unitsMatch = item.schedules.length > 0

        for (const s of item.schedules) {
            const unit = (s.dosage_unit || 'serving').trim()
            const amt = Number.isFinite(s.dosage_amount) ? s.dosage_amount : 0
            if (amt <= 0 || !unit) {
                unitsMatch = false
                break
            }
            const lower = unit.toLowerCase()
            if (sharedUnitLower === null) {
                sharedUnitLower = lower
                sharedUnitDisplay = unit
            } else if (sharedUnitLower !== lower) {
                unitsMatch = false
                break
            }
            total += amt
        }

        entries.push({
            key,
            supplementId: item.supplementId,
            name: item.name,
            colorHex: item.colorHex,
            totalAmount: unitsMatch ? total : null,
            unitLabel: unitsMatch ? sharedUnitDisplay : 'mixed units',
            count: item.schedules.length,
        })
    }

    return entries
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
    const { setTabs, showToast } = useHavenShell()

    const [supplements, setSupplements] = useState<Supplement[]>([])
    const [schedules, setSchedules] = useState<Schedule[]>([])
    const [scheduleAdherenceInputs, setScheduleAdherenceInputs] = useState<ScheduleAdherenceInput[]>([])
    const [inventory, setInventory] = useState<InventoryItem[]>([])
    const [versions, setVersions] = useState<StackVersion[]>([])
    const [recentLogs, setRecentLogs] = useState<LogRow[]>([])
    const [recentScores, setRecentScores] = useState<ScoreRow[]>([])
    const [resolvedUsername, setResolvedUsername] = useState('')
    const [resolvedDisplayName, setResolvedDisplayName] = useState('')
    const [computedStreak, setComputedStreak] = useState(0)
    const [isLoading, setIsLoading] = useState(true)
    const [pageError, setPageError] = useState<string | null>(null)

    const shareCardRef = useRef<HTMLDivElement>(null)
    const addSuppTriggerRef = useRef<HTMLDivElement>(null)
    const supplementCardRefs = useRef<Record<string, HTMLDivElement | null>>({})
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

    // Register Haven PillTabs synced with activeGoal
    useEffect(() => {
        setTabs(
            <PillTabs
                label="Filter library by goal"
                items={LIBRARY_TAB_ITEMS}
                value={activeGoal}
                onChange={(id) => setActiveGoal(id as LibraryGoalFilter)}
            />
        )
    }, [activeGoal, setTabs])

    useEffect(() => {
        return () => setTabs(null)
    }, [setTabs])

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

            // Core queries strictly separated from optional tables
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
                setPageError('Core library records could not be loaded right now. You can retry below.')
            }

            const normalizedLogs = Array.isArray(logsRes.data) ? (logsRes.data as LogRow[]) : []
            const takenDates = normalizedLogs
                .filter((l) => l.status === 'taken' && typeof l.log_date === 'string')
                .map((l) => l.log_date as string)
            const streak = computeCurrentStreak(takenDates, todayStr)

            const rawSchedules = Array.isArray(scheds.data)
                ? (scheds.data as Array<{ created_at?: string | null; is_active?: boolean | null }>)
                : []
            setScheduleAdherenceInputs(
                rawSchedules.map((s) => ({
                    created_at: s?.created_at ?? null,
                    is_active: s?.is_active ?? true,
                }))
            )

            setSupplements(normalizeSupplements(supps.data))
            setSchedules(normalizeSchedules(scheds.data))
            setInventory(normalizeInventory(inv.data))
            setRecentLogs(normalizedLogs)
            setComputedStreak(streak)

            // Optional queries never fail the core library view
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
                setVersions([])
            }

            if (scoresResult.status === 'fulfilled' && !scoresResult.value.error) {
                setRecentScores(
                    Array.isArray(scoresResult.value.data) ? (scoresResult.value.data as ScoreRow[]) : []
                )
            } else {
                setRecentScores([])
            }

            const profileRow = profileResult.status === 'fulfilled' ? profileResult.value : null
            const identity = resolveProfileIdentity(profileRow, user)
            setResolvedUsername(identity.username)
            setResolvedDisplayName(identity.displayName)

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
            showToast(`${trimmedName} saved`)
            await loadData()
        } catch (err) {
            console.error('Failed to update supplement:', err)
            setEditError('Could not save supplement changes. Please try again.')
        } finally {
            setIsSavingEdit(false)
        }
    }

    const handleDeleteSupplement = async (id: string, name: string, e: React.MouseEvent) => {
        e.stopPropagation()
        if (!confirm(`Delete "${name}" and its associated schedules and inventory?`)) return
        try {
            setPageError(null)
            const { error } = await supabase.from('supplements').delete().eq('id', id)
            if (error) throw error
            if (editingSuppId === id) setEditingSuppId(null)
            showToast(`${name} deleted`)
            await loadData()
        } catch (err) {
            console.error('Failed to delete supplement:', err)
            setPageError('Could not delete supplement. Please try again.')
        }
    }

    const handleDeleteSchedule = async (scheduleId: string, label: string) => {
        if (!confirm(`Remove this scheduled dose (${label})?`)) return
        try {
            const { error } = await supabase.from('schedules').delete().eq('id', scheduleId)
            if (error) throw error
            showToast('Schedule removed')
            await loadData()
        } catch (err) {
            console.error('Failed to remove schedule:', err)
            setPageError('Could not remove schedule. Please try again.')
        }
    }

    const handleReviewDuplicate = (supplementId: string) => {
        setSearchQuery('')
        setActiveGoal('All')
        setExpandedCard(supplementId)
        window.setTimeout(() => {
            const cardEl = supplementCardRefs.current[supplementId]
            cardEl?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }, 60)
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
            showToast('Stack card exported')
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
            showToast('Link copied')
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
            showToast(`Snapshot "${trimmedName}" saved`)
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

            showToast(`Activated "${name}"`)
            await loadData()
        } catch (err) {
            console.error('Failed to restore version:', err)
            setPageError('Could not switch active stack version. Please try again.')
        }
    }

    const currentStreak = computedStreak
    const activeVersionName = versions.find((v) => v.is_active)?.version_name || 'v1.0 (Current)'
    const todayStr = getLocalDateString()

    const activeSchedules = useMemo(
        () => schedules.filter((s) => s.is_active !== false),
        [schedules]
    )

    const adherence7dPct = useMemo(() => {
        const takenLogs = recentLogs
            .filter((l): l is LogRow & { log_date: string } => l.status === 'taken' && typeof l.log_date === 'string' && l.log_date.trim().length > 0)
            .map((l) => ({ log_date: l.log_date }))
        const scheduleInput =
            scheduleAdherenceInputs.length > 0 ? scheduleAdherenceInputs : activeSchedules.length
        return computeWindowAdherencePct(takenLogs, scheduleInput, 7, todayStr)
    }, [recentLogs, scheduleAdherenceInputs, activeSchedules.length, todayStr])

    const statsSummary = useMemo(
        () =>
            computeLibraryStats({
                schedules,
                inventory,
                recentLogs,
                recentScores,
                activeSchedulesCount: activeSchedules.length,
                windowDays: 7,
                todayStr,
            }),
        [inventory, schedules, activeSchedules.length, recentLogs, recentScores, todayStr]
    )

    const duplicateScheduleGroups = useMemo(
        () => groupDuplicateSlotSchedules(activeSchedules).filter((group) => group.hasDuplicates),
        [activeSchedules]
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

    const shareHandle = resolvedUsername
        ? `@${resolvedUsername}`
        : resolvedDisplayName || 'Account'

    if (isLoading) {
        return (
            <Window strong>
                <LoadingSkeleton rows={4} />
            </Window>
        )
    }

    return (
        <Window strong>
            <div className="space-y-8">
                <Suspense fallback={null}>
                    <ActionQueryWatcher actionName="add-supplement" onTrigger={handleAddQueryTrigger} />
                </Suspense>

                <PageHeader
                    title="Library"
                    subtitle="Manage your supplement stack, daily schedule, inventory, and protocol versions."
                    badges={
                        <>
                            <span className="bg-white/10 border border-white/16 px-2.5 py-1 rounded-full text-[11px] font-semibold text-white tabular-nums">
                                {supplements.length} supplements
                            </span>
                            <span className="bg-[#3cc4b4]/20 border border-[#7ee8d0]/30 px-2.5 py-1 rounded-full text-[11px] font-semibold text-[#7ee8d0] tabular-nums">
                                {adherence7dPct !== null
                                    ? `${adherence7dPct}% 7d adherence`
                                    : 'No recent logs'}
                            </span>
                            <span className="bg-white/10 border border-white/16 px-2.5 py-1 rounded-full text-[11px] font-semibold text-white">
                                {activeVersionName}
                            </span>
                            <span className="bg-[#e3fbb0]/18 border border-[#e3fbb0]/30 px-2.5 py-1 rounded-full text-[11px] font-semibold text-[#e3fbb0] inline-flex items-center space-x-1 tabular-nums">
                                <Flame className="w-3 h-3" />
                                <span>{currentStreak}d streak</span>
                            </span>
                        </>
                    }
                    actions={
                        <div className="flex items-center flex-wrap gap-2.5 w-full md:w-auto">
                            <div className="relative flex-1 min-w-[180px] md:flex-none">
                                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/70" />
                                <input
                                    type="text"
                                    aria-label="Search supplement stack"
                                    placeholder="Search stack..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="bg-white/10 border border-white/24 rounded-full pl-10 pr-4 h-9 text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-[#e3fbb0] w-full md:w-52"
                                />
                            </div>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setIsCoachOpen(true)}
                                className="h-9 px-3.5 font-semibold"
                            >
                                <Brain className="w-4 h-4 mr-1.5 text-[#7ee8d0]" />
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
                    <ErrorState
                        title="Library refresh issue"
                        message={pageError}
                        onRetry={() => {
                            setIsLoading(true)
                            void loadData()
                        }}
                    />
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    {/* Left Column */}
                    <div className="lg:col-span-8 space-y-6 min-w-0">
                        {/* 7-Day Stack & Check-in Metrics */}
                        <SectionCard
                            title="7-Day Snapshot"
                            icon={<Activity className="w-4 h-4" />}
                            action={
                                <span className="text-xs font-medium text-white/80 tabular-nums">
                                    {statsSummary.activeSchedulesCount} active doses / day
                                </span>
                            }
                            className="space-y-4"
                        >
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                                <ProgressMiniRing
                                    label="Adherence"
                                    pct={adherence7dPct ?? 0}
                                    displayValue={adherence7dPct !== null ? `${adherence7dPct}%` : '—'}
                                    strokeClass="stroke-[#3cc4b4]"
                                />
                                <ProgressMiniRing
                                    label="Sleep"
                                    pct={(statsSummary.avgSleep ?? 0) * 10}
                                    displayValue={statsSummary.avgSleep !== null ? statsSummary.avgSleep.toFixed(1) : '—'}
                                    strokeClass="stroke-[#7ee8d0]"
                                />
                                <ProgressMiniRing
                                    label="Focus"
                                    pct={(statsSummary.avgFocus ?? 0) * 10}
                                    displayValue={statsSummary.avgFocus !== null ? statsSummary.avgFocus.toFixed(1) : '—'}
                                    strokeClass="stroke-[#8ef0d6]"
                                />
                                <ProgressMiniRing
                                    label="Energy"
                                    pct={(statsSummary.avgEnergy ?? 0) * 10}
                                    displayValue={statsSummary.avgEnergy !== null ? statsSummary.avgEnergy.toFixed(1) : '—'}
                                    strokeClass="stroke-[#e3fbb0]"
                                />
                            </div>

                            <div className="mt-4 bg-white/[0.06] border border-white/14 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <p className="text-xs font-semibold text-white">Stack Overview</p>
                                    <p className="text-xs text-white/80 mt-0.5">
                                        {supplements.length === 0
                                            ? 'Add supplements to build your daily protocol and run interaction checks.'
                                            : `Tracking ${supplements.length} supplements across ${statsSummary.activeSchedulesCount} scheduled doses.`}
                                    </p>
                                    <p className="text-[11px] text-white/70 mt-1">
                                        AI tools provide tracking guidance only.{' '}
                                        <Link href="/disclaimer" className="text-[#7ee8d0] underline underline-offset-2 hover:text-[#e3fbb0]">
                                            Health disclaimer
                                        </Link>
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsCoachOpen(true)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white text-[#1b1d19] hover:bg-[#e3fbb0] text-xs font-semibold transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
                                >
                                    <Brain className="w-3.5 h-3.5" />
                                    <span>Ask Stack Coach</span>
                                </button>
                            </div>
                        </SectionCard>

                        {/* Duplicate Same-Slot Schedules Warning */}
                        {duplicateScheduleGroups.length > 0 && (
                            <SectionCard
                                title="Repeated Same-Slot Schedules"
                                subtitle="Review overlapping schedules in the same time window. Nothing is removed automatically."
                                icon={<AlertTriangle className="w-4 h-4 text-[#e3fbb0]" />}
                                className="border-[#e3fbb0]/35 bg-[#e3fbb0]/[0.06]"
                            >
                                <div className="space-y-2.5">
                                    {duplicateScheduleGroups.map((group) => (
                                        <div
                                            key={group.key}
                                            className="rounded-2xl bg-white/[0.06] border border-white/14 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                        >
                                            <div className="min-w-0 space-y-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-sm font-semibold text-white">
                                                        {group.supplementName}
                                                    </span>
                                                    <span className="text-[11px] font-semibold bg-[#e3fbb0]/18 border border-[#e3fbb0]/30 text-[#e3fbb0] px-2 py-0.5 rounded-full">
                                                        {group.slot} · {group.schedules.length} schedules
                                                    </span>
                                                </div>
                                                <p className="text-xs text-white/80">
                                                    {group.matchingUnitTotal
                                                        ? `Combined ${group.slot.toLowerCase()} total: ${formatAmount(group.matchingUnitTotal.amount)} ${group.matchingUnitTotal.unit}`
                                                        : 'Schedules use different units — review individual doses.'}
                                                </p>
                                            </div>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() => handleReviewDuplicate(group.supplementId)}
                                                className="shrink-0"
                                            >
                                                Review
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            </SectionCard>
                        )}

                        {/* Supplement Grid */}
                        <SectionCard
                            title="Your Supplements"
                            icon={<Pill className="w-4 h-4" />}
                            action={
                                <span className="text-xs font-medium text-white/80 tabular-nums">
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
                                                ref={(el) => {
                                                    if (sup.id) supplementCardRefs.current[sup.id] = el
                                                }}
                                                onClick={() => {
                                                    if (!isEditingThis) {
                                                        setExpandedCard(isExpanded ? null : supKey)
                                                    }
                                                }}
                                                className={cn(
                                                    'p-4 rounded-2xl border cursor-pointer transition-colors relative overflow-hidden flex flex-col justify-between',
                                                    isExpanded
                                                        ? 'border-[#7ee8d0]/60 bg-white/[0.11]'
                                                        : 'bg-white/[0.06] border-white/14 hover:bg-white/[0.09] hover:border-white/24'
                                                )}
                                            >
                                                <div
                                                    className="absolute left-0 top-0 bottom-0 w-1.5"
                                                    style={{ backgroundColor: accentHex }}
                                                />

                                                <div>
                                                    <div className="flex justify-between items-start gap-2 pl-2">
                                                        <div className="min-w-0">
                                                            <span className="text-[11px] font-semibold text-[#7ee8d0] block truncate">
                                                                {compactSubtitle}
                                                            </span>
                                                            <h3 className="text-sm font-semibold text-white leading-snug mt-0.5 break-words">
                                                                {sup.name}
                                                            </h3>
                                                        </div>
                                                        <div className="flex items-center space-x-0.5 shrink-0">
                                                            <button
                                                                type="button"
                                                                onClick={(e) => startEditSupplement(sup, e)}
                                                                className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/14 transition-colors cursor-pointer"
                                                                title="Edit supplement & notes"
                                                                aria-label={`Edit ${sup.name}`}
                                                            >
                                                                <Pencil className="w-3.5 h-3.5" />
                                                            </button>
                                                            <Link
                                                                href={safeResearchHref(sup.name)}
                                                                onClick={(e) => e.stopPropagation()}
                                                                className="p-1.5 rounded-lg text-white/75 hover:text-[#7ee8d0] hover:bg-white/14"
                                                                title="Research summary"
                                                                aria-label={`Research ${sup.name}`}
                                                            >
                                                                <BookOpen className="w-3.5 h-3.5" />
                                                            </Link>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => toggleFavorite(supKey, e)}
                                                                className={cn(
                                                                    'p-1.5 rounded-lg transition-colors hover:bg-white/14 cursor-pointer',
                                                                    isFav ? 'text-[#e3fbb0]' : 'text-white/75'
                                                                )}
                                                                aria-label="Favorite"
                                                            >
                                                                <Star className={cn('w-3.5 h-3.5', isFav && 'fill-current')} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => handleDeleteSupplement(sup.id, sup.name, e)}
                                                                className="p-1.5 rounded-lg text-white/75 hover:text-[#ffd0ca] hover:bg-[#e56b5e]/20 transition-colors cursor-pointer"
                                                                aria-label="Delete supplement"
                                                            >
                                                                <Trash className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center flex-wrap gap-1.5 mt-2.5 pl-2">
                                                        <span className="text-[11px] font-semibold text-white bg-white/12 px-2.5 py-0.5 rounded-full">
                                                            {sup.category}
                                                        </span>
                                                        {sup.form && sup.form.toLowerCase() !== 'supplement' && (
                                                            <span className="text-[11px] font-medium text-white/85 bg-white/[0.06] border border-white/14 px-2.5 py-0.5 rounded-full">
                                                                {sup.form}
                                                            </span>
                                                        )}
                                                        {sup.notes && (
                                                            <span className="text-[11px] font-medium text-[#1d3a35] bg-[#8ef0d6] px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
                                                                <NotebookPen className="w-3 h-3" />
                                                                <span>Notes</span>
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>

                                                {isExpanded && (
                                                    <div
                                                        className="mt-3.5 pt-3.5 border-t border-white/14 pl-2 space-y-3 text-xs"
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
                                                                        className="col-span-2 bg-white/10 border border-white/24 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-[#e3fbb0]"
                                                                        required
                                                                    />
                                                                    <input
                                                                        type="text"
                                                                        aria-label="Brand"
                                                                        value={editBrand}
                                                                        onChange={(e) => setEditBrand(e.target.value)}
                                                                        placeholder="Brand (optional)"
                                                                        className="bg-white/10 border border-white/24 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-[#e3fbb0]"
                                                                    />
                                                                    <input
                                                                        type="text"
                                                                        aria-label="Category"
                                                                        value={editCategory}
                                                                        onChange={(e) => setEditCategory(e.target.value)}
                                                                        placeholder="Category"
                                                                        className="bg-white/10 border border-white/24 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-[#e3fbb0]"
                                                                    />
                                                                    <select
                                                                        aria-label="Form"
                                                                        value={editForm}
                                                                        onChange={(e) => setEditForm(e.target.value)}
                                                                        className="bg-[#2c2f29] border border-white/24 rounded-xl px-3 py-1.5 text-xs text-white [color-scheme:dark] focus:outline-none focus:border-[#e3fbb0]"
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
                                                                        className="bg-white/10 border border-white/24 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-[#e3fbb0]"
                                                                    />
                                                                </div>
                                                                <textarea
                                                                    aria-label="Journal and notes"
                                                                    value={editNotes}
                                                                    onChange={(e) => setEditNotes(e.target.value)}
                                                                    placeholder="Journal / notes (e.g. take with fat-containing meal)..."
                                                                    rows={2}
                                                                    className="w-full bg-white/10 border border-white/24 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-[#e3fbb0]"
                                                                />
                                                                {editError && (
                                                                    <p className="text-[11px] font-semibold text-[#ffd0ca]">
                                                                        {editError}
                                                                    </p>
                                                                )}
                                                                <div className="flex justify-end gap-2">
                                                                    <button
                                                                        type="button"
                                                                        onClick={cancelEditSupplement}
                                                                        className="px-3 py-1.5 rounded-full border border-white/24 text-white text-[11px] font-semibold hover:bg-white/14 cursor-pointer"
                                                                    >
                                                                        Cancel
                                                                    </button>
                                                                    <button
                                                                        type="submit"
                                                                        disabled={isSavingEdit}
                                                                        className="px-3.5 py-1.5 rounded-full bg-white hover:bg-[#e3fbb0] text-[#1b1d19] text-[11px] font-semibold cursor-pointer"
                                                                    >
                                                                        {isSavingEdit ? 'Saving...' : 'Save'}
                                                                    </button>
                                                                </div>
                                                            </form>
                                                        ) : (
                                                            <>
                                                                <div className="space-y-2">
                                                                    <div className="flex flex-wrap justify-between items-center gap-2 text-white/80">
                                                                        <span className="font-medium">Schedules:</span>
                                                                        <AddScheduleDialog
                                                                            supplementId={sup.id}
                                                                            supplementName={sup.name}
                                                                            supplementForm={sup.form}
                                                                            existingSchedules={schedules}
                                                                            onSuccess={loadData}
                                                                        />
                                                                    </div>
                                                                    {supSchedules.length > 0 ? (
                                                                        <div className="space-y-1.5">
                                                                            {supSchedules.map((s) => {
                                                                                const lbl = `${formatAmount(s.dosage_amount)} ${s.dosage_unit} · ${formatScheduleTimingLabel(s)}`
                                                                                return (
                                                                                    <div
                                                                                        key={s.id}
                                                                                        className="flex items-center justify-between gap-2 bg-white/[0.06] border border-white/12 rounded-xl px-2.5 py-1.5"
                                                                                    >
                                                                                        <span className="font-semibold text-white truncate">
                                                                                            {lbl}
                                                                                        </span>
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => void handleDeleteSchedule(s.id, lbl)}
                                                                                            className="text-[11px] font-semibold text-[#ffd0ca] hover:underline shrink-0 cursor-pointer"
                                                                                            aria-label={`Remove ${lbl}`}
                                                                                        >
                                                                                            Remove
                                                                                        </button>
                                                                                    </div>
                                                                                )
                                                                            })}
                                                                        </div>
                                                                    ) : (
                                                                        <span className="font-semibold text-white/80 block">Unscheduled</span>
                                                                    )}
                                                                </div>

                                                                {hasInventory ? (
                                                                    <div className="flex justify-between items-center text-white/80">
                                                                        <span>Remaining:</span>
                                                                        <span
                                                                            className={cn(
                                                                                'font-semibold tabular-nums',
                                                                                hasInventory.amount_remaining <=
                                                                                    (hasInventory.low_stock_threshold ?? 5)
                                                                                    ? 'text-[#ffd0ca]'
                                                                                    : 'text-[#8ef0d6]'
                                                                            )}
                                                                        >
                                                                            {hasInventory.amount_remaining}{' '}
                                                                            {hasInventory.unit || 'doses'}
                                                                        </span>
                                                                    </div>
                                                                ) : (
                                                                    <div className="text-white/75">Inventory not tracked</div>
                                                                )}

                                                                <div className="flex items-start justify-between gap-2 border-l-2 border-[#7ee8d0]/50 pl-2.5">
                                                                    <p className="text-white/85">
                                                                        {sup.notes || 'No journal notes yet.'}
                                                                    </p>
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => startEditSupplement(sup, e)}
                                                                        className="text-[11px] font-semibold text-[#7ee8d0] hover:underline shrink-0 cursor-pointer"
                                                                    >
                                                                        Edit
                                                                    </button>
                                                                </div>
                                                            </>
                                                        )}
                                                    </div>
                                                )}

                                                <div className="flex justify-between items-center mt-3 pt-2.5 border-t border-white/12 pl-2">
                                                    <span className="text-[11px] font-medium text-white/75">
                                                        {isExpanded ? 'Collapse' : 'Schedule & notes'}
                                                    </span>
                                                    <ChevronRight
                                                        className={cn(
                                                            'w-3.5 h-3.5 text-white/75 transition-transform',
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
                            icon={<Clock className="w-4 h-4" />}
                        >
                            {activeSchedules.length === 0 ? (
                                <EmptyState
                                    icon={<Clock className="w-5 h-5" />}
                                    title="No scheduled doses yet"
                                    description="Open any supplement card above and choose Schedule to organize your daily timing."
                                />
                            ) : (
                                <div className="relative border-l-2 border-white/20 pl-6 ml-2 space-y-6">
                                    {(['Morning', 'Afternoon', 'Evening', 'Night'] as const).map((slot) => {
                                        const slotSchedules = timelineSlots[slot]
                                        const groupedEntries = groupSlotSchedules(slotSchedules)
                                        const slotTotals = formatSlotTotals(slotSchedules)

                                        return (
                                            <div key={slot} className="relative">
                                                <div className="absolute -left-[31px] top-1 w-4 h-4 rounded-full bg-[#2c2f29] border-2 border-[#7ee8d0] flex items-center justify-center">
                                                    <div className="w-1.5 h-1.5 rounded-full bg-[#e3fbb0]" />
                                                </div>

                                                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                                    <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
                                                        <span>{slot}</span>
                                                        <span className="text-[11px] text-white/75 font-medium tabular-nums">
                                                            ({slotSchedules.length}{' '}
                                                            {slotSchedules.length === 1 ? 'dose' : 'doses'})
                                                        </span>
                                                    </h3>
                                                    {slotTotals && (
                                                        <span className="text-[11px] font-semibold text-[#1d3a35] bg-[#8ef0d6] px-2.5 py-0.5 rounded-full tabular-nums">
                                                            Daily total: {slotTotals}
                                                        </span>
                                                    )}
                                                </div>

                                                {groupedEntries.length === 0 ? (
                                                    <p className="text-xs text-white/75">No supplements scheduled.</p>
                                                ) : (
                                                    <div className="flex flex-wrap gap-2">
                                                        {groupedEntries.map((entry) => (
                                                            <div
                                                                key={`${slot}-${entry.key}`}
                                                                className="px-3 py-1.5 rounded-full bg-white/[0.08] border border-white/16 flex items-center space-x-2 text-xs text-white"
                                                            >
                                                                <div
                                                                    className="w-2 h-2 rounded-full shrink-0"
                                                                    style={{ backgroundColor: entry.colorHex }}
                                                                />
                                                                <span className="font-semibold">{entry.name}</span>
                                                                <span className="text-[11px] text-white/80 tabular-nums">
                                                                    {entry.totalAmount !== null
                                                                        ? `${formatAmount(entry.totalAmount)} ${entry.unitLabel}`
                                                                        : entry.unitLabel}
                                                                </span>
                                                                {entry.count > 1 && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleReviewDuplicate(entry.supplementId)}
                                                                        className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#e3fbb0] text-[#1d3a35] cursor-pointer"
                                                                        title="Review repeated schedule"
                                                                    >
                                                                        &times;{entry.count}
                                                                    </button>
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
                            icon={<GitBranch className="w-4 h-4" />}
                            action={
                                <button
                                    type="button"
                                    onClick={() => {
                                        setVersionError(null)
                                        setShowCommitDialog(true)
                                    }}
                                    className="flex items-center space-x-1 text-xs font-semibold text-[#7ee8d0] hover:text-[#e3fbb0] cursor-pointer"
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Save Snapshot</span>
                                </button>
                            }
                        >
                            {showCommitDialog && (
                                <div className="bg-white/[0.06] border border-white/16 rounded-2xl p-4 mb-4 space-y-3">
                                    <div className="flex justify-between items-center">
                                        <h3 className="text-xs font-semibold text-white">Save Stack Snapshot</h3>
                                        <button
                                            type="button"
                                            aria-label="Close snapshot dialog"
                                            onClick={() => setShowCommitDialog(false)}
                                            className="text-white/75 hover:text-white cursor-pointer"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                    <input
                                        value={newVersionName}
                                        onChange={(e) => setNewVersionName(e.target.value)}
                                        placeholder="Version name (e.g. Hypertrophy Block v2)"
                                        className="w-full bg-white/10 border border-white/24 rounded-full px-4 py-2 text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-[#e3fbb0]"
                                    />
                                    {versionError && <p className="text-xs font-semibold text-[#ffd0ca]">{versionError}</p>}
                                    <button
                                        type="button"
                                        onClick={handleCommitStack}
                                        disabled={isSavingVersion || !newVersionName.trim()}
                                        className="w-full bg-white hover:bg-[#e3fbb0] disabled:opacity-50 text-[#1b1d19] font-semibold text-xs h-9 rounded-full transition-colors cursor-pointer"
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
                                <div className="space-y-3.5 relative before:absolute before:inset-y-0 before:left-3.5 before:w-0.5 before:bg-white/20">
                                    {versions.map((ver, idx) => (
                                        <div key={ver.id || `ver-${idx}`} className="relative pl-8 flex items-center justify-between gap-2">
                                            <div
                                                className={cn(
                                                    'absolute left-[9px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border-2',
                                                    ver.is_active
                                                        ? 'border-[#7ee8d0] bg-[#7ee8d0]'
                                                        : 'border-white/50 bg-[#2c2f29]'
                                                )}
                                            />
                                            <div className="min-w-0">
                                                <h3
                                                    className={cn(
                                                        'text-xs font-semibold truncate',
                                                        ver.is_active ? 'text-[#e3fbb0]' : 'text-white'
                                                    )}
                                                >
                                                    {ver.version_name}
                                                </h3>
                                                <span className="text-[11px] text-white/75">
                                                    {formatStackVersionDate(ver.created_at)}
                                                </span>
                                            </div>

                                            {!ver.is_active && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleRestoreVersion(ver.id, ver.version_name)}
                                                    className="bg-white/10 border border-white/20 hover:bg-white/20 px-3 py-1 rounded-full text-white text-[11px] font-semibold flex items-center space-x-1 cursor-pointer shrink-0"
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
                            icon={<Trophy className="w-4 h-4 text-[#e3fbb0]" />}
                        >
                            <div className="flex flex-wrap gap-1.5">
                                {LIBRARY_GOALS.map((goal) => (
                                    <button
                                        key={goal}
                                        type="button"
                                        onClick={() => setActiveGoal(goal)}
                                        className={cn(
                                            'px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer',
                                            activeGoal === goal
                                                ? 'bg-white text-[#1b1d19] border-white'
                                                : 'bg-white/[0.08] border-white/16 text-white hover:bg-white/16'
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
                            icon={<TrendingUp className="w-4 h-4" />}
                        >
                            <div className="grid grid-cols-2 gap-3">
                                <StatTile
                                    label="7d Adherence"
                                    value={adherence7dPct !== null ? `${adherence7dPct}%` : '—'}
                                    tone="teal"
                                />
                                <StatTile
                                    label="Low Stock"
                                    value={statsSummary.lowStockCount}
                                    tone={statsSummary.lowStockCount > 0 ? 'ember' : 'default'}
                                />
                            </div>

                            <div className="space-y-1.5 pt-4">
                                <div className="flex justify-between text-xs font-medium text-white/80">
                                    <span>Inventory Capacity</span>
                                    <span className="text-white font-semibold tabular-nums">
                                        {statsSummary.inventoryCapacityPct !== null
                                            ? `${statsSummary.inventoryCapacityPct}%`
                                            : 'No inventory'}
                                    </span>
                                </div>
                                <div className="w-full h-2 bg-white/14 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-[image:var(--hv-grad)] transition-all"
                                        style={{ width: `${statsSummary.inventoryCapacityPct ?? 0}%` }}
                                    />
                                </div>
                            </div>
                        </SectionCard>

                        {/* Inventory */}
                        <SectionCard
                            title="Inventory"
                            icon={<ShoppingCart className="w-4 h-4" />}
                        >
                            <div className="space-y-2.5">
                                {inventory.length === 0 ? (
                                    <p className="text-xs text-white/75 text-center py-2">No inventory tracked yet.</p>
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
                                                className="p-3 bg-white/[0.06] border border-white/14 rounded-2xl flex items-center justify-between gap-2"
                                            >
                                                <div className="min-w-0">
                                                    <h3 className="text-xs font-semibold text-white truncate">
                                                        {suppName}
                                                    </h3>
                                                    <span
                                                        className={cn(
                                                            'text-[11px] block mt-0.5 tabular-nums',
                                                            isLow ? 'text-[#ffd0ca] font-semibold' : 'text-white/75 font-medium'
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
                                                        className="bg-white hover:bg-[#e3fbb0] p-2 rounded-full text-[#1b1d19] transition-colors shrink-0"
                                                        aria-label={`Reorder ${suppName}`}
                                                    >
                                                        <ShoppingCart className="w-3.5 h-3.5" />
                                                    </a>
                                                ) : (
                                                    <span
                                                        className={cn(
                                                            'text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0',
                                                            isLow
                                                                ? 'bg-[#e56b5e]/20 text-[#ffd0ca]'
                                                                : 'bg-[#8ef0d6] text-[#1d3a35]'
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
                            icon={<AlertTriangle className="w-4 h-4 text-[#e3fbb0]" />}
                        >
                            {realAlerts.length === 0 ? (
                                <p className="text-xs text-white/75">No inventory or scheduling alerts right now.</p>
                            ) : (
                                <div className="space-y-2.5 text-xs">
                                    {realAlerts.map((alertItem, idx) => (
                                        <div
                                            key={idx}
                                            className={cn(
                                                'p-3 rounded-2xl border',
                                                alertItem.tone === 'amber'
                                                    ? 'bg-[#e3fbb0]/12 border-[#e3fbb0]/30 text-white'
                                                    : 'bg-[#3cc4b4]/14 border-[#7ee8d0]/30 text-white'
                                            )}
                                        >
                                            <span className="font-semibold block mb-0.5">{alertItem.title}</span>
                                            <span className="text-xs text-white/82">{alertItem.body}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </SectionCard>

                        {/* Compact Share Stack Card */}
                        <SectionCard
                            title="Share Stack"
                            icon={<Share2 className="w-4 h-4" />}
                        >
                            <div className="space-y-3">
                                <div
                                    ref={shareCardRef}
                                    className="relative rounded-[24px] overflow-hidden border border-white/22 p-4 space-y-2.5 bg-gradient-to-br from-[#2c2f29] via-[#222a26] to-[#1d3a35] text-white"
                                >
                                    <div className="flex justify-between items-center gap-2">
                                        <div className="min-w-0">
                                            <span className="text-[10px] font-semibold tracking-wide text-[#1d3a35] bg-[#8ef0d6] px-2 py-0.5 rounded-full">
                                                SuppSync Stack
                                            </span>
                                            <h3 className="text-sm font-semibold text-white leading-tight mt-1.5 truncate">
                                                {shareHandle}
                                            </h3>
                                        </div>
                                        <div className="bg-white/12 border border-white/20 px-2.5 py-1 rounded-full text-[11px] font-semibold text-white shrink-0 tabular-nums">
                                            {adherence7dPct !== null
                                                ? `${adherence7dPct}% Adherence`
                                                : `${supplements.length} Items`}
                                        </div>
                                    </div>

                                    <div className="space-y-1.5">
                                        {supplements.length === 0 ? (
                                            <p className="text-[11px] text-white/80 bg-white/[0.06] border border-white/14 px-3 py-2 rounded-xl text-center">
                                                Add supplements to generate your stack card.
                                            </p>
                                        ) : (
                                            <>
                                                {supplements.slice(0, 4).map((s, idx) => (
                                                    <div
                                                        key={s.id || `share-${idx}`}
                                                        className="flex items-center justify-between gap-2 bg-white/[0.08] border border-white/14 px-3 py-1.5 rounded-xl"
                                                    >
                                                        <div className="flex items-center space-x-2 min-w-0">
                                                            <div
                                                                className="w-2 h-2 rounded-full shrink-0"
                                                                style={{
                                                                    backgroundColor: safeColorHex(s.color_hex, DEFAULT_SUPPLEMENT_COLOR),
                                                                }}
                                                            />
                                                            <span className="text-[11px] font-semibold text-white truncate">
                                                                {s.name}
                                                            </span>
                                                        </div>
                                                        <span className="text-[10px] font-medium text-white/75 shrink-0">
                                                            {s.category || 'Supplement'}
                                                        </span>
                                                    </div>
                                                ))}
                                                {supplements.length > 4 && (
                                                    <p className="text-[10px] font-medium text-white/75 text-center pt-0.5 tabular-nums">
                                                        + {supplements.length - 4} more supplements
                                                    </p>
                                                )}
                                            </>
                                        )}
                                    </div>

                                    <div className="flex justify-between items-center pt-2 border-t border-white/14">
                                        <span className="text-[10px] font-semibold text-[#e3fbb0] inline-flex items-center space-x-1 tabular-nums">
                                            <Flame className="w-3 h-3" />
                                            <span>{currentStreak} Day Streak</span>
                                        </span>
                                        <span className="text-[10px] text-white/75">SuppSync</span>
                                    </div>
                                </div>

                                <div className="space-y-2.5">
                                    <div className="grid grid-cols-2 gap-2">
                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={handleDownloadPng}
                                            disabled={isExporting}
                                            className="w-full"
                                        >
                                            {isExporting ? (
                                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                            ) : (
                                                <>
                                                    <Download className="w-3.5 h-3.5" />
                                                    <span>Download PNG</span>
                                                </>
                                            )}
                                        </Button>

                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() => setShowShareModal(!showShareModal)}
                                            className="w-full"
                                        >
                                            <Share2 className="w-3.5 h-3.5" />
                                            <span>Share</span>
                                        </Button>
                                    </div>

                                    {showShareModal && (
                                        <div className="bg-white/[0.06] border border-white/14 p-3 rounded-2xl space-y-2 text-xs">
                                            <div className="grid grid-cols-4 gap-1.5 text-center">
                                                <a
                                                    href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                                                        `Check out my supplement stack on SuppSync (${supplements.length} supplements). ${shareOrigin}`
                                                    )}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="p-2 rounded-xl hover:bg-white/12 flex flex-col items-center justify-center text-white text-[10px] font-medium"
                                                >
                                                    <MessageSquare className="w-3.5 h-3.5 mb-1 text-[#7ee8d0]" />
                                                    WhatsApp
                                                </a>
                                                <a
                                                    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                                                        `Tracking my daily supplement stack on SuppSync (${currentStreak}-day streak). ${shareOrigin}`
                                                    )}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="p-2 rounded-xl hover:bg-white/12 flex flex-col items-center justify-center text-white text-[10px] font-medium"
                                                >
                                                    <Share2 className="w-3.5 h-3.5 mb-1 text-white" />
                                                    X
                                                </a>
                                                <button
                                                    type="button"
                                                    onClick={() => void handleCopyLink()}
                                                    className="p-2 rounded-xl hover:bg-white/12 flex flex-col items-center justify-center text-white text-[10px] font-medium cursor-pointer"
                                                >
                                                    {copiedLink ? (
                                                        <Check className="w-3.5 h-3.5 mb-1 text-[#e3fbb0]" />
                                                    ) : (
                                                        <Copy className="w-3.5 h-3.5 mb-1 text-white" />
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
                                                    className="p-2 rounded-xl hover:bg-white/12 flex flex-col items-center justify-center text-white text-[10px] font-medium cursor-pointer"
                                                >
                                                    <Smartphone className="w-3.5 h-3.5 mb-1 text-[#7ee8d0]" />
                                                    Instagram
                                                </button>
                                            </div>
                                            {shareNotice && (
                                                <p className="text-[11px] font-medium text-white/80 text-center pt-1">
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
            </div>
        </Window>
    )
}
