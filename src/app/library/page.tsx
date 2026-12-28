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
} from 'lucide-react'
import html2canvas from 'html2canvas-pro'
import Link from 'next/link'
import { AddSupplementDialog } from '@/components/library/add-supplement-dialog'
import { AddScheduleDialog } from '@/components/library/add-schedule-dialog'
import { AiAnalysisDialog } from '@/components/library/ai-analysis-dialog'
import { cn } from '@/lib/utils'

type Supplement = {
    id: string
    name: string
    brand: string
    category: string
    color_hex: string
    form: string
    notes?: string
    reorder_url?: string
}

type Schedule = {
    id: string
    supplement_id: string
    time_of_day: string
    dosage_unit: string
    dosage_amount: number
    is_active: boolean
    supplements: Supplement
}

type Inventory = {
    id: string
    supplement_id: string
    amount_remaining: number
    total_capacity: number
    unit: string
    low_stock_threshold: number
    expiry_date?: string
    supplements: Supplement
}

type StackVersion = {
    id: string
    version_name: string
    is_active: boolean
    created_at: string
    stack_snapshot_json: {
        supplements: { name: string; amount: string; frequency: string; time: string }[]
    }
}

type ProfileSummary = {
    username?: string | null
    current_streak?: number | null
}

type LogRow = {
    status: string
}

type ScoreRow = {
    energy_score: number | null
    focus_score: number | null
    sleep_score: number | null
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
    const clamped = Math.max(0, Math.min(100, pct))
    return (
        <div className="bg-white/[0.02] border border-white/[0.06] p-3.5 rounded-2xl flex flex-col items-center justify-center">
            <div className="relative w-12 h-12 flex items-center justify-center mb-2">
                <svg className="w-full h-full transform -rotate-90">
                    <circle cx="24" cy="24" r={r} className="stroke-slate-800" strokeWidth="3" fill="transparent" />
                    <circle
                        cx="24"
                        cy="24"
                        r={r}
                        className={strokeClass}
                        strokeWidth="3"
                        fill="transparent"
                        strokeDasharray={circ}
                        strokeDashoffset={circ * (1 - clamped / 100)}
                        strokeLinecap="round"
                    />
                </svg>
                <span className="absolute text-[10px] font-bold text-white">{displayValue}</span>
            </div>
            <span className="text-[11px] font-medium text-slate-400">{label}</span>
        </div>
    )
}

export default function LibraryPage() {
    const [supabase] = useState(() => createClient())
    const [supplements, setSupplements] = useState<Supplement[]>([])
    const [schedules, setSchedules] = useState<Schedule[]>([])
    const [inventory, setInventory] = useState<Inventory[]>([])
    const [versions, setVersions] = useState<StackVersion[]>([])
    const [recentLogs, setRecentLogs] = useState<LogRow[]>([])
    const [recentScores, setRecentScores] = useState<ScoreRow[]>([])
    const [profile, setProfile] = useState<ProfileSummary | null>(null)
    const [isLoading, setIsLoading] = useState(true)

    const shareCardRef = useRef<HTMLDivElement>(null)
    const [isExporting, setIsExporting] = useState(false)
    const [copiedLink, setCopiedLink] = useState(false)
    const [showShareModal, setShowShareModal] = useState(false)
    const [shareNotice, setShareNotice] = useState<string | null>(null)
    const [searchQuery, setSearchQuery] = useState('')
    const [activeGoal, setActiveGoal] = useState<'All' | 'Sleep' | 'Recovery' | 'Focus' | 'Stress' | 'Longevity'>('All')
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

    const loadData = useCallback(async () => {
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const sevenDaysAgo = new Date()
            sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
            const startStr = sevenDaysAgo.toLocaleDateString('en-CA')

            const [supps, scheds, inv, prof, vers, logsRes, scoresRes] = await Promise.all([
                supabase.from('supplements').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
                supabase.from('schedules').select('*, supplements(*)').eq('user_id', user.id),
                supabase.from('inventory').select('*, supplements(*)').eq('user_id', user.id),
                supabase.from('profiles').select('username, current_streak').eq('id', user.id).maybeSingle(),
                supabase.from('stack_versions').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
                supabase.from('logs').select('status').eq('user_id', user.id).gte('log_date', startStr),
                supabase
                    .from('subjective_scores')
                    .select('energy_score, focus_score, sleep_score')
                    .eq('user_id', user.id)
                    .gte('record_date', startStr),
            ])

            if (supps.data) setSupplements(supps.data as Supplement[])
            if (scheds.data) setSchedules((scheds.data as Schedule[]).filter((s) => s.supplements))
            if (inv.data) setInventory((inv.data as Inventory[]).filter((i) => i.supplements))
            if (prof.data) setProfile(prof.data as ProfileSummary)
            if (vers.data) setVersions(vers.data as StackVersion[])
            if (logsRes.data) setRecentLogs(logsRes.data as LogRow[])
            if (scoresRes.data) setRecentScores(scoresRes.data as ScoreRow[])
        } catch (err) {
            console.error('Failed to load library:', err)
        } finally {
            setIsLoading(false)
        }
    }, [supabase])

    useEffect(() => {
        loadData()
    }, [loadData])

    const toggleFavorite = (id: string, e: React.MouseEvent) => {
        e.stopPropagation()
        setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
    }

    const handleDeleteSupplement = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation()
        if (!confirm('Delete this supplement and its associated schedules and inventory?')) return
        await supabase.from('supplements').delete().eq('id', id)
        await loadData()
    }

    const handleDownloadPng = async () => {
        if (!shareCardRef.current) return
        setIsExporting(true)

        const styleElements = Array.from(document.querySelectorAll('style'))
        const originalStyles = styleElements.map((el) => ({
            el,
            text: el.textContent,
        }))

        try {
            styleElements.forEach((el) => {
                if (el.textContent && (el.textContent.includes('oklch') || el.textContent.includes('oklab'))) {
                    el.textContent = el.textContent
                        .replace(/oklch\([^)]+\)/g, 'rgba(255,255,255,0.1)')
                        .replace(/oklab\([^)]+\)/g, 'rgba(255,255,255,0.1)')
                }
            })

            await new Promise((r) => setTimeout(r, 200))
            const canvas = await html2canvas(shareCardRef.current, {
                scale: 3,
                useCORS: true,
                backgroundColor: null,
            })
            const dataUrl = canvas.toDataURL('image/png')
            const link = document.createElement('a')
            link.download = 'suppsync-stack.png'
            link.href = dataUrl
            link.click()
        } catch (error) {
            console.error('Failed to compile PNG:', error)
        } finally {
            originalStyles.forEach(({ el, text }) => {
                el.textContent = text
            })
            setIsExporting(false)
        }
    }

    const handleCopyLink = () => {
        navigator.clipboard.writeText(window.location.href)
        setCopiedLink(true)
        setTimeout(() => setCopiedLink(false), 2000)
    }

    const handleCommitStack = async () => {
        if (!newVersionName.trim()) return
        setVersionError(null)
        setIsSavingVersion(true)
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return

            const activeSchedules = schedules.filter((s) => s.is_active)
            if (activeSchedules.length === 0) {
                setVersionError('Add at least one active schedule before committing a stack snapshot.')
                return
            }

            const snapshot = {
                supplements: activeSchedules.map((s) => ({
                    name: s.supplements.name,
                    amount: `${s.dosage_amount} ${s.dosage_unit}`,
                    frequency: 'Daily',
                    time: s.time_of_day,
                })),
            }

            const { error } = await supabase.from('stack_versions').insert({
                user_id: user.id,
                version_name: newVersionName.trim(),
                stack_snapshot_json: snapshot,
                is_active: true,
            })

            if (!error) {
                await supabase
                    .from('stack_versions')
                    .update({ is_active: false })
                    .eq('user_id', user.id)
                    .neq('version_name', newVersionName.trim())
                setNewVersionName('')
                setShowCommitDialog(false)
                await loadData()
            }
        } finally {
            setIsSavingVersion(false)
        }
    }

    const handleRestoreVersion = async (versionId: string, name: string) => {
        if (!confirm(`Set "${name}" as active version?`)) return
        const {
            data: { user },
        } = await supabase.auth.getUser()
        if (!user) return

        await supabase.from('stack_versions').update({ is_active: false }).eq('user_id', user.id)
        await supabase.from('stack_versions').update({ is_active: true }).eq('id', versionId)
        await loadData()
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

            if (res.ok) {
                const reader = res.body?.getReader()
                const decoder = new TextDecoder()
                let responseText = ''

                if (reader) {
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

    const currentStreak = profile?.current_streak || 0
    const activeVersionName = versions.find((v) => v.is_active)?.version_name || 'v1.0 (Current)'

    const statsSummary = useMemo(() => {
        const activeSchedulesCount = schedules.filter((s) => s.is_active).length
        const totalLogs = recentLogs.length
        const takenLogs = recentLogs.filter((l) => l.status === 'taken').length
        const adherencePct = totalLogs > 0 ? Math.round((takenLogs / totalLogs) * 100) : null

        const avgMetric = (key: keyof ScoreRow) => {
            const vals = recentScores.map((s) => s[key]).filter((v): v is number => typeof v === 'number' && v > 0)
            if (vals.length === 0) return null
            return vals.reduce((a, b) => a + b, 0) / vals.length
        }

        const avgEnergy = avgMetric('energy_score')
        const avgFocus = avgMetric('focus_score')
        const avgSleep = avgMetric('sleep_score')

        const totalRemaining = inventory.reduce((acc, item) => acc + (item.amount_remaining || 0), 0)
        const totalCapacity = inventory.reduce((acc, item) => acc + (item.total_capacity || 0), 0)
        const inventoryCapacityPct =
            totalCapacity > 0 ? Math.round((totalRemaining / totalCapacity) * 100) : null

        const lowStockCount = inventory.filter(
            (i) => (i.amount_remaining ?? 0) <= (i.low_stock_threshold ?? 5)
        ).length

        return {
            activeSchedulesCount,
            adherencePct,
            avgEnergy,
            avgFocus,
            avgSleep,
            inventoryCapacityPct,
            lowStockCount,
        }
    }, [inventory, schedules, recentLogs, recentScores])

    const realAlerts = useMemo(() => {
        const alerts: Array<{ title: string; body: string; tone: 'amber' | 'blue' }> = []

        inventory
            .filter((i) => (i.amount_remaining ?? 0) <= (i.low_stock_threshold ?? 5))
            .forEach((item) => {
                alerts.push({
                    title: `Low Stock: ${item.supplements.name}`,
                    body: `Only ${item.amount_remaining} ${item.unit || 'servings'} remaining.`,
                    tone: 'amber',
                })
            })

        const scheduledIds = new Set(schedules.map((s) => s.supplement_id))
        supplements
            .filter((s) => !scheduledIds.has(s.id))
            .slice(0, 3)
            .forEach((supp) => {
                alerts.push({
                    title: `Unscheduled: ${supp.name}`,
                    body: 'Add a daily schedule so it appears on your checklist.',
                    tone: 'blue',
                })
            })

        return alerts
    }, [inventory, schedules, supplements])

    const filteredSupplements = useMemo(() => {
        return supplements.filter((sup) => {
            const matchesSearch =
                sup.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (sup.brand || '').toLowerCase().includes(searchQuery.toLowerCase())
            const cat = (sup.category || '').toLowerCase()
            const matchesGoal =
                activeGoal === 'All' ||
                (activeGoal === 'Sleep' && cat.includes('sleep')) ||
                (activeGoal === 'Recovery' && (cat.includes('recovery') || cat.includes('amino'))) ||
                (activeGoal === 'Focus' && (cat.includes('nootropic') || cat.includes('cognitive'))) ||
                (activeGoal === 'Stress' && cat.includes('adaptogen')) ||
                (activeGoal === 'Longevity' && (cat.includes('vitamin') || cat.includes('antioxidant')))
            return matchesSearch && matchesGoal
        })
    }, [supplements, searchQuery, activeGoal])

    const timelineSlots = useMemo(() => {
        const groups: { Morning: Schedule[]; Afternoon: Schedule[]; Evening: Schedule[]; Night: Schedule[] } = {
            Morning: [],
            Afternoon: [],
            Evening: [],
            Night: [],
        }
        schedules.forEach((s) => {
            const timing = (s.time_of_day || 'morning').toLowerCase()
            if (timing.includes('morning') || timing.includes('breakfast') || timing.includes('am')) {
                groups.Morning.push(s)
            } else if (timing.includes('afternoon') || timing.includes('lunch') || timing.includes('noon') || timing.includes('pre') || timing.includes('intra')) {
                groups.Afternoon.push(s)
            } else if (timing.includes('evening') || timing.includes('dinner') || timing.includes('post') || timing.includes('pm')) {
                groups.Evening.push(s)
            } else {
                groups.Night.push(s)
            }
        })
        return groups
    }, [schedules])

    const shareOrigin = typeof window !== 'undefined' ? window.location.origin : ''

    if (isLoading) {
        return (
            <div className="flex min-h-screen items-center justify-center">
                <div className="flex flex-col items-center space-y-4">
                    <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                    <p className="text-xs text-slate-400 font-medium">Loading library...</p>
                </div>
            </div>
        )
    }

    return (
        <div className="flex min-h-screen flex-col pt-8 pb-32 px-6 max-w-6xl mx-auto w-full relative">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8 pb-6 border-b border-white/[0.08]">
                <div>
                    <h1 className="text-2xl font-bold text-white tracking-tight">Library</h1>
                    <p className="text-xs text-slate-400 mt-1">
                        Manage your supplement stack, schedules, inventory, and protocol versions.
                    </p>
                    <div className="flex flex-wrap gap-2 mt-3">
                        <span className="bg-white/[0.04] border border-white/[0.08] px-2.5 py-1 rounded-xl text-[11px] font-medium text-slate-300">
                            {supplements.length} supplements
                        </span>
                        <span className="bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 rounded-xl text-[11px] font-medium text-emerald-400">
                            {statsSummary.adherencePct !== null ? `${statsSummary.adherencePct}% 7d adherence` : 'No recent logs'}
                        </span>
                        <span className="bg-indigo-500/10 border border-indigo-500/25 px-2.5 py-1 rounded-xl text-[11px] font-medium text-indigo-300">
                            {activeVersionName}
                        </span>
                        <span className="bg-amber-500/10 border border-amber-500/25 px-2.5 py-1 rounded-xl text-[11px] font-medium text-amber-300 flex items-center space-x-1">
                            <Flame className="w-3 h-3" />
                            <span>{currentStreak}d streak</span>
                        </span>
                    </div>
                </div>

                <div className="flex items-center flex-wrap gap-3 w-full md:w-auto">
                    <div className="relative flex-1 md:flex-none">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                        <input
                            type="text"
                            placeholder="Search stack..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="bg-slate-950/60 border border-white/[0.08] rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500/50 w-full md:w-52"
                        />
                    </div>
                    <AiAnalysisDialog supplements={supplements} />
                    <AddSupplementDialog />
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Left Column */}
                <div className="lg:col-span-8 space-y-8">
                    {/* 7-Day Stack & Check-in Metrics */}
                    <div className="bg-[#0f172a] border border-white/[0.08] rounded-2xl p-6 space-y-5">
                        <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                            <div className="flex items-center space-x-2">
                                <Activity className="w-4 h-4 text-blue-400" />
                                <h2 className="text-sm font-semibold text-white">7-Day Snapshot</h2>
                            </div>
                            <span className="text-xs text-slate-400">
                                {statsSummary.activeSchedulesCount} active schedules
                            </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                            <ProgressMiniRing
                                label="Adherence"
                                pct={statsSummary.adherencePct ?? 0}
                                displayValue={statsSummary.adherencePct !== null ? `${statsSummary.adherencePct}%` : '—'}
                                strokeClass="stroke-emerald-500"
                            />
                            <ProgressMiniRing
                                label="Sleep"
                                pct={(statsSummary.avgSleep ?? 0) * 10}
                                displayValue={statsSummary.avgSleep !== null ? statsSummary.avgSleep.toFixed(1) : '—'}
                                strokeClass="stroke-indigo-500"
                            />
                            <ProgressMiniRing
                                label="Focus"
                                pct={(statsSummary.avgFocus ?? 0) * 10}
                                displayValue={statsSummary.avgFocus !== null ? statsSummary.avgFocus.toFixed(1) : '—'}
                                strokeClass="stroke-purple-500"
                            />
                            <ProgressMiniRing
                                label="Energy"
                                pct={(statsSummary.avgEnergy ?? 0) * 10}
                                displayValue={statsSummary.avgEnergy !== null ? statsSummary.avgEnergy.toFixed(1) : '—'}
                                strokeClass="stroke-amber-500"
                            />
                        </div>

                        <div className="bg-slate-900/60 border border-white/[0.06] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <p className="text-xs font-semibold text-white">Stack Overview</p>
                                <p className="text-xs text-slate-400 mt-1">
                                    {supplements.length === 0
                                        ? 'Add supplements to build your daily protocol and run interaction checks.'
                                        : `Tracking ${supplements.length} supplements across ${statsSummary.activeSchedulesCount} scheduled doses. Use AI Stack Analysis above to review synergies and timing.`}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Supplement Grid */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                            <div className="flex items-center space-x-2">
                                <Pill className="w-4 h-4 text-indigo-400" />
                                <h2 className="text-sm font-semibold text-white">Your Supplements</h2>
                            </div>
                            <span className="text-xs text-slate-400">{filteredSupplements.length} shown</span>
                        </div>

                        {filteredSupplements.length === 0 ? (
                            <div className="text-center py-12 border border-white/[0.06] bg-[#0f172a] rounded-2xl">
                                <Pill className="w-8 h-8 text-slate-600 mx-auto mb-3" />
                                <h3 className="text-sm font-semibold text-white">No supplements found</h3>
                                <p className="text-xs text-slate-400 mt-1">
                                    Reset filters or add a supplement to get started.
                                </p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {filteredSupplements.map((sup) => {
                                    const isExpanded = expandedCard === sup.id
                                    const isFav = favorites.includes(sup.id)
                                    const hasInventory = inventory.find((i) => i.supplement_id === sup.id)
                                    const nextDose = schedules.find((s) => s.supplement_id === sup.id)

                                    return (
                                        <div
                                            key={sup.id}
                                            onClick={() => setExpandedCard(isExpanded ? null : sup.id)}
                                            className={cn(
                                                'p-5 rounded-2xl border cursor-pointer transition-colors relative overflow-hidden flex flex-col justify-between bg-[#0f172a]',
                                                isExpanded ? 'border-blue-500/40' : 'border-white/[0.08] hover:border-white/20'
                                            )}
                                        >
                                            <div
                                                className="absolute left-0 top-0 bottom-0 w-1"
                                                style={{ backgroundColor: sup.color_hex || '#3b82f6' }}
                                            />

                                            <div>
                                                <div className="flex justify-between items-start pl-2">
                                                    <div>
                                                        <span className="text-[11px] font-medium text-slate-400">
                                                            {sup.brand || 'Unbranded'}
                                                        </span>
                                                        <h3 className="text-sm font-bold text-white leading-snug mt-0.5">
                                                            {sup.name}
                                                        </h3>
                                                    </div>
                                                    <div className="flex items-center space-x-1">
                                                        <Link
                                                            href={`/research/${encodeURIComponent(sup.name)}`}
                                                            onClick={(e) => e.stopPropagation()}
                                                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-400 hover:bg-white/[0.04]"
                                                            title="Research summary"
                                                        >
                                                            <BookOpen className="w-3.5 h-3.5" />
                                                        </Link>
                                                        <button
                                                            onClick={(e) => toggleFavorite(sup.id, e)}
                                                            className={cn(
                                                                'p-1.5 rounded-lg transition-colors hover:bg-white/[0.04] cursor-pointer',
                                                                isFav ? 'text-amber-400' : 'text-slate-600'
                                                            )}
                                                            aria-label="Favorite"
                                                        >
                                                            <Star className="w-3.5 h-3.5 fill-current" />
                                                        </button>
                                                        <button
                                                            onClick={(e) => handleDeleteSupplement(sup.id, e)}
                                                            className="p-1.5 rounded-lg text-slate-600 hover:text-red-400 hover:bg-white/[0.04] transition-colors cursor-pointer"
                                                            aria-label="Delete supplement"
                                                        >
                                                            <Trash className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </div>

                                                <div className="flex items-center space-x-2 mt-3 pl-2">
                                                    <span className="text-[11px] font-medium text-slate-300 bg-white/[0.06] px-2 py-0.5 rounded-md">
                                                        {sup.category}
                                                    </span>
                                                    <span className="text-[11px] text-slate-400">{sup.form}</span>
                                                </div>
                                            </div>

                                            {isExpanded && (
                                                <div className="mt-4 pt-4 border-t border-white/[0.06] pl-2 space-y-3 text-xs">
                                                    {nextDose ? (
                                                        <div className="flex justify-between items-center text-slate-400">
                                                            <span>Schedule:</span>
                                                            <span className="font-semibold text-white capitalize">
                                                                {nextDose.time_of_day} &bull; {nextDose.dosage_amount}{' '}
                                                                {nextDose.dosage_unit}
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <div
                                                            className="flex justify-between items-center text-slate-400"
                                                            onClick={(e) => e.stopPropagation()}
                                                        >
                                                            <span>No schedule yet:</span>
                                                            <AddScheduleDialog
                                                                supplementId={sup.id}
                                                                supplementName={sup.name}
                                                                supplementForm={sup.form}
                                                            />
                                                        </div>
                                                    )}

                                                    {hasInventory ? (
                                                        <div className="flex justify-between items-center text-slate-400">
                                                            <span>Remaining:</span>
                                                            <span
                                                                className={cn(
                                                                    'font-semibold',
                                                                    hasInventory.amount_remaining <= hasInventory.low_stock_threshold
                                                                        ? 'text-red-400'
                                                                        : 'text-emerald-400'
                                                                )}
                                                            >
                                                                {hasInventory.amount_remaining} {hasInventory.unit || 'doses'}
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <div className="text-slate-500">Inventory not tracked</div>
                                                    )}

                                                    {sup.notes && (
                                                        <p className="text-slate-400 border-l-2 border-white/10 pl-2">
                                                            {sup.notes}
                                                        </p>
                                                    )}
                                                </div>
                                            )}

                                            <div className="flex justify-between items-center mt-4 pt-3 border-t border-white/[0.05] pl-2">
                                                <span className="text-[11px] text-slate-500">
                                                    {isExpanded ? 'Collapse' : 'Details'}
                                                </span>
                                                <ChevronRight
                                                    className={cn(
                                                        'w-3.5 h-3.5 text-slate-500 transition-transform',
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
                    <div className="bg-[#0f172a] border border-white/[0.08] rounded-2xl p-6">
                        <div className="flex items-center justify-between pb-3 border-b border-white/[0.06] mb-6">
                            <div className="flex items-center space-x-2">
                                <Clock className="w-4 h-4 text-blue-400" />
                                <h2 className="text-sm font-semibold text-white">Daily Schedule Timeline</h2>
                            </div>
                        </div>

                        <div className="relative border-l-2 border-white/[0.08] pl-6 ml-2 space-y-6">
                            {(['Morning', 'Afternoon', 'Evening', 'Night'] as const).map((slot) => {
                                const slotSchedules = timelineSlots[slot]
                                return (
                                    <div key={slot} className="relative">
                                        <div className="absolute -left-[31px] top-1 w-4 h-4 rounded-full bg-slate-900 border-2 border-blue-500 flex items-center justify-center">
                                            <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                                        </div>

                                        <h3 className="text-xs font-semibold text-white mb-2 flex items-center">
                                            {slot}{' '}
                                            <span className="text-[11px] text-slate-500 font-normal ml-1.5">
                                                ({slotSchedules.length})
                                            </span>
                                        </h3>

                                        {slotSchedules.length === 0 ? (
                                            <p className="text-xs text-slate-500">No supplements scheduled.</p>
                                        ) : (
                                            <div className="flex flex-wrap gap-2">
                                                {slotSchedules.map((s) => (
                                                    <div
                                                        key={s.id}
                                                        className="px-3 py-1.5 rounded-xl bg-slate-900 border border-white/[0.08] flex items-center space-x-2 text-xs text-white"
                                                    >
                                                        <div
                                                            className="w-2 h-2 rounded-full"
                                                            style={{ backgroundColor: s.supplements.color_hex || '#3b82f6' }}
                                                        />
                                                        <span className="font-medium">{s.supplements.name}</span>
                                                        <span className="text-[11px] text-slate-400">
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
                    <div className="bg-[#0f172a] border border-white/[0.08] rounded-2xl p-6 flex flex-col h-[380px]">
                        <div className="flex items-center justify-between pb-3 border-b border-white/[0.06] mb-4">
                            <div className="flex items-center space-x-2">
                                <Brain className="w-4 h-4 text-purple-400" />
                                <h2 className="text-sm font-semibold text-white">Stack Coach</h2>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-3 pr-1 mb-4 text-xs">
                            {chatMessages.map((msg, index) => (
                                <div
                                    key={index}
                                    className={cn(
                                        'p-3 rounded-2xl max-w-[85%] leading-relaxed',
                                        msg.sender === 'user'
                                            ? 'bg-purple-600/15 border border-purple-500/25 text-white ml-auto'
                                            : 'bg-slate-900 border border-white/[0.06] text-slate-300 mr-auto'
                                    )}
                                >
                                    <p className="font-semibold text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                                        {msg.sender === 'user' ? 'You' : 'Coach'}
                                    </p>
                                    <p className="whitespace-pre-wrap">{msg.text}</p>
                                </div>
                            ))}
                            {isThinking && (
                                <div className="bg-slate-900 border border-white/[0.06] p-3 rounded-2xl mr-auto max-w-[120px] flex items-center space-x-1.5">
                                    <Loader2 className="w-3.5 h-3.5 text-purple-400 animate-spin" />
                                    <span className="text-[11px] text-slate-400">Thinking...</span>
                                </div>
                            )}
                        </div>

                        <div className="flex space-x-1.5 overflow-x-auto pb-3">
                            {['Optimize Sleep', 'Recovery Timing', 'Focus Stack', 'Check Interactions'].map((prompt) => (
                                <button
                                    key={prompt}
                                    onClick={() => handleSendChatMessage(prompt)}
                                    className="px-3 py-1.5 rounded-xl text-[11px] font-medium border border-purple-500/25 text-purple-300 hover:bg-purple-500/10 transition-colors whitespace-nowrap cursor-pointer"
                                >
                                    {prompt}
                                </button>
                            ))}
                        </div>

                        <div className="flex space-x-2">
                            <input
                                type="text"
                                placeholder="Ask about your stack..."
                                value={chatInput}
                                onChange={(e) => setChatInput(e.target.value)}
                                className="flex-1 bg-slate-900 border border-white/[0.08] rounded-xl px-4 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-500/50"
                                onKeyDown={(e) => e.key === 'Enter' && handleSendChatMessage()}
                            />
                            <button
                                onClick={() => handleSendChatMessage()}
                                className="bg-purple-600 hover:bg-purple-500 text-white px-4 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                            >
                                Send
                            </button>
                        </div>
                    </div>

                    {/* Stack Versions */}
                    <div className="bg-[#0f172a] border border-white/[0.08] rounded-2xl p-6">
                        <div className="flex justify-between items-center pb-3 border-b border-white/[0.06] mb-5">
                            <div className="flex items-center space-x-2">
                                <GitBranch className="w-4 h-4 text-indigo-400" />
                                <h2 className="text-sm font-semibold text-white">Stack Versions</h2>
                            </div>

                            <button
                                onClick={() => {
                                    setVersionError(null)
                                    setShowCommitDialog(true)
                                }}
                                className="flex items-center space-x-1 text-xs font-semibold text-indigo-400 hover:text-indigo-300 cursor-pointer"
                            >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Save Snapshot</span>
                            </button>
                        </div>

                        {showCommitDialog && (
                            <div className="bg-slate-900 border border-white/[0.08] rounded-xl p-4 mb-4 space-y-3">
                                <div className="flex justify-between items-center">
                                    <h3 className="text-xs font-semibold text-white">Save Stack Snapshot</h3>
                                    <button onClick={() => setShowCommitDialog(false)} className="text-slate-400 hover:text-white">
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                                <input
                                    value={newVersionName}
                                    onChange={(e) => setNewVersionName(e.target.value)}
                                    placeholder="Version name (e.g. Hypertrophy Block v2)"
                                    className="w-full bg-slate-950 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none"
                                />
                                {versionError && <p className="text-xs text-amber-400">{versionError}</p>}
                                <button
                                    onClick={handleCommitStack}
                                    disabled={isSavingVersion || !newVersionName.trim()}
                                    className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs h-9 rounded-xl transition-colors cursor-pointer"
                                >
                                    {isSavingVersion ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Save Snapshot'}
                                </button>
                            </div>
                        )}

                        {versions.length === 0 ? (
                            <p className="text-xs text-slate-500 text-center py-4">No stack snapshots saved yet.</p>
                        ) : (
                            <div className="space-y-3.5 relative before:absolute before:inset-y-0 before:left-3.5 before:w-0.5 before:bg-white/[0.06]">
                                {versions.map((ver) => (
                                    <div key={ver.id} className="relative pl-8 flex items-center justify-between">
                                        <div
                                            className={cn(
                                                'absolute left-[9px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border-2 bg-slate-950',
                                                ver.is_active ? 'border-emerald-500' : 'border-slate-700'
                                            )}
                                        />
                                        <div>
                                            <h3 className={cn('text-xs font-semibold', ver.is_active ? 'text-emerald-400' : 'text-white')}>
                                                {ver.version_name}
                                            </h3>
                                            <span className="text-[11px] text-slate-500">
                                                {new Date(ver.created_at).toLocaleDateString()}
                                            </span>
                                        </div>

                                        {!ver.is_active && (
                                            <button
                                                onClick={() => handleRestoreVersion(ver.id, ver.version_name)}
                                                className="bg-slate-900 border border-white/[0.08] hover:bg-slate-800 px-2.5 py-1 rounded-lg text-slate-300 hover:text-white text-[11px] font-medium flex items-center space-x-1 cursor-pointer"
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
                <div className="lg:col-span-4 space-y-6">
                    {/* Goal Filter */}
                    <div className="bg-[#0f172a] border border-white/[0.08] rounded-2xl p-5 space-y-4">
                        <div className="flex items-center space-x-2 pb-3 border-b border-white/[0.06]">
                            <Trophy className="w-4 h-4 text-amber-400" />
                            <h2 className="text-sm font-semibold text-white">Filter by Goal</h2>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                            {(['All', 'Sleep', 'Recovery', 'Focus', 'Stress', 'Longevity'] as const).map((goal) => (
                                <button
                                    key={goal}
                                    onClick={() => setActiveGoal(goal)}
                                    className={cn(
                                        'px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer',
                                        activeGoal === goal
                                            ? 'bg-white text-black border-white'
                                            : 'bg-slate-900 border-white/[0.08] text-slate-400 hover:text-white'
                                    )}
                                >
                                    {goal}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Stack Metrics */}
                    <div className="bg-[#0f172a] border border-white/[0.08] rounded-2xl p-5 space-y-4">
                        <div className="flex items-center space-x-2 pb-3 border-b border-white/[0.06]">
                            <TrendingUp className="w-4 h-4 text-emerald-400" />
                            <h2 className="text-sm font-semibold text-white">Stack Metrics</h2>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="bg-slate-900/70 border border-white/[0.06] p-3 rounded-xl">
                                <span className="text-[11px] text-slate-400 block">7d Adherence</span>
                                <span className="text-lg font-bold text-white mt-0.5 block">
                                    {statsSummary.adherencePct !== null ? `${statsSummary.adherencePct}%` : '—'}
                                </span>
                            </div>
                            <div className="bg-slate-900/70 border border-white/[0.06] p-3 rounded-xl">
                                <span className="text-[11px] text-slate-400 block">Low Stock</span>
                                <span className="text-lg font-bold text-white mt-0.5 block">
                                    {statsSummary.lowStockCount}
                                </span>
                            </div>
                        </div>

                        <div className="space-y-1.5 pt-1">
                            <div className="flex justify-between text-xs text-slate-400">
                                <span>Inventory Capacity</span>
                                <span>
                                    {statsSummary.inventoryCapacityPct !== null
                                        ? `${statsSummary.inventoryCapacityPct}%`
                                        : 'No inventory'}
                                </span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-gradient-to-r from-emerald-500 to-cyan-500 transition-all"
                                    style={{ width: `${statsSummary.inventoryCapacityPct ?? 0}%` }}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Inventory */}
                    <div className="bg-[#0f172a] border border-white/[0.08] rounded-2xl p-5 space-y-4">
                        <div className="flex items-center space-x-2 pb-3 border-b border-white/[0.06]">
                            <ShoppingCart className="w-4 h-4 text-blue-400" />
                            <h2 className="text-sm font-semibold text-white">Inventory</h2>
                        </div>

                        <div className="space-y-3">
                            {inventory.length === 0 ? (
                                <p className="text-xs text-slate-500 text-center py-2">No inventory tracked yet.</p>
                            ) : (
                                inventory.map((item) => {
                                    const remaining = item.amount_remaining || 0
                                    const isLow = remaining <= item.low_stock_threshold
                                    return (
                                        <div
                                            key={item.id}
                                            className="p-3 bg-slate-900/60 border border-white/[0.06] rounded-xl flex items-center justify-between"
                                        >
                                            <div>
                                                <h3 className="text-xs font-semibold text-white">
                                                    {item.supplements.name}
                                                </h3>
                                                <span
                                                    className={cn(
                                                        'text-[11px] block mt-0.5',
                                                        isLow ? 'text-rose-400 font-medium' : 'text-slate-400'
                                                    )}
                                                >
                                                    {remaining} {item.unit || 'servings'} left
                                                </span>
                                            </div>

                                            {item.supplements.reorder_url ? (
                                                <a
                                                    href={item.supplements.reorder_url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="bg-blue-600 hover:bg-blue-500 p-2 rounded-lg text-white transition-colors"
                                                    aria-label={`Reorder ${item.supplements.name}`}
                                                >
                                                    <ShoppingCart className="w-3.5 h-3.5" />
                                                </a>
                                            ) : (
                                                <span className="text-[11px] text-slate-500">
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
                    <div className="bg-[#0f172a] border border-white/[0.08] rounded-2xl p-5 space-y-4">
                        <div className="flex items-center space-x-2 pb-3 border-b border-white/[0.06]">
                            <AlertTriangle className="w-4 h-4 text-amber-400" />
                            <h2 className="text-sm font-semibold text-white">Stack Alerts</h2>
                        </div>

                        {realAlerts.length === 0 ? (
                            <p className="text-xs text-slate-400">
                                No inventory or scheduling alerts right now.
                            </p>
                        ) : (
                            <div className="space-y-2.5 text-xs">
                                {realAlerts.map((alertItem, idx) => (
                                    <div
                                        key={idx}
                                        className={cn(
                                            'p-3 rounded-xl border',
                                            alertItem.tone === 'amber'
                                                ? 'bg-amber-500/10 border-amber-500/20 text-amber-300'
                                                : 'bg-blue-500/10 border-blue-500/20 text-blue-300'
                                        )}
                                    >
                                        <span className="font-semibold block mb-0.5">{alertItem.title}</span>
                                        <span className="text-xs opacity-90">{alertItem.body}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Share Stack Card */}
                    <div className="bg-[#0f172a] border border-white/[0.08] rounded-2xl p-5 space-y-4">
                        <div className="flex items-center space-x-2 pb-3 border-b border-white/[0.06]">
                            <Share2 className="w-4 h-4 text-purple-400" />
                            <h2 className="text-sm font-semibold text-white">Share Stack</h2>
                        </div>

                        <div
                            ref={shareCardRef}
                            className="relative rounded-2xl overflow-hidden aspect-[3/4] border border-white/[0.08] p-5 flex flex-col justify-between shadow-2xl bg-cover bg-center"
                            style={{ backgroundImage: "url('/share-card-bg.png')" }}
                        >
                            <div className="flex justify-between items-start relative z-10">
                                <div>
                                    <span className="text-[10px] font-semibold tracking-wider text-indigo-300 bg-indigo-500/20 px-2 py-0.5 rounded-md uppercase">
                                        SuppSync Stack
                                    </span>
                                    <h3 className="text-xs font-bold text-white leading-none mt-2">
                                        @{profile?.username || 'member'}
                                    </h3>
                                </div>
                                <div className="bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 rounded-full text-[10px] font-semibold text-emerald-300">
                                    {statsSummary.adherencePct !== null
                                        ? `${statsSummary.adherencePct}% Adherence`
                                        : `${supplements.length} Items`}
                                </div>
                            </div>

                            <div className="space-y-1.5 relative z-10 my-4">
                                {supplements.slice(0, 4).map((s, idx) => (
                                    <div
                                        key={idx}
                                        className="flex items-center justify-between bg-slate-950/60 border border-white/[0.08] px-3 py-2 rounded-xl"
                                    >
                                        <div className="flex items-center space-x-2 truncate">
                                            <div
                                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                                style={{ backgroundColor: s.color_hex || '#3b82f6' }}
                                            />
                                            <span className="text-[11px] font-semibold text-slate-100 truncate max-w-[120px]">
                                                {s.name}
                                            </span>
                                        </div>
                                        <span className="text-[10px] text-slate-400">{s.category || 'Supplement'}</span>
                                    </div>
                                ))}
                                {supplements.length > 4 && (
                                    <p className="text-[10px] text-slate-400 text-center">
                                        + {supplements.length - 4} more supplements
                                    </p>
                                )}
                            </div>

                            <div className="flex justify-between items-center pt-3 border-t border-white/10 relative z-10">
                                <div>
                                    <span className="text-[10px] font-semibold text-slate-300 flex items-center space-x-1">
                                        <Flame className="w-3 h-3 text-amber-400" />
                                        <span>{currentStreak} Day Streak</span>
                                    </span>
                                    <span className="text-[9px] text-slate-500 block mt-0.5">SuppSync</span>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2.5">
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    onClick={handleDownloadPng}
                                    disabled={isExporting}
                                    className="bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs h-9 rounded-xl transition-colors flex items-center justify-center space-x-1.5 cursor-pointer"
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
                                    onClick={() => setShowShareModal(!showShareModal)}
                                    className="bg-slate-900 border border-white/[0.08] hover:bg-slate-800 text-white font-semibold text-xs h-9 rounded-xl transition-colors flex items-center justify-center space-x-1.5 cursor-pointer"
                                >
                                    <Share2 className="w-3.5 h-3.5 text-purple-400" />
                                    <span>Share</span>
                                </button>
                            </div>

                            {showShareModal && (
                                <div className="bg-slate-900 border border-white/[0.08] p-3 rounded-xl space-y-2 text-xs">
                                    <div className="grid grid-cols-4 gap-1.5 text-center">
                                        <a
                                            href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                                                `Check out my supplement stack on SuppSync (${supplements.length} supplements). ${shareOrigin}`
                                            )}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="p-2 rounded-lg hover:bg-white/[0.05] flex flex-col items-center justify-center text-slate-300 hover:text-emerald-400 text-[10px]"
                                        >
                                            <MessageSquare className="w-3.5 h-3.5 mb-1" />
                                            WhatsApp
                                        </a>
                                        <a
                                            href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                                                `Tracking my daily supplement stack on SuppSync (${currentStreak}-day streak). ${shareOrigin}`
                                            )}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="p-2 rounded-lg hover:bg-white/[0.05] flex flex-col items-center justify-center text-slate-300 hover:text-cyan-400 text-[10px]"
                                        >
                                            <Share2 className="w-3.5 h-3.5 mb-1" />
                                            X
                                        </a>
                                        <button
                                            onClick={handleCopyLink}
                                            className="p-2 rounded-lg hover:bg-white/[0.05] flex flex-col items-center justify-center text-slate-300 hover:text-purple-400 text-[10px] cursor-pointer"
                                        >
                                            {copiedLink ? (
                                                <Check className="w-3.5 h-3.5 mb-1 text-emerald-400" />
                                            ) : (
                                                <Copy className="w-3.5 h-3.5 mb-1" />
                                            )}
                                            {copiedLink ? 'Copied' : 'Copy'}
                                        </button>
                                        <button
                                            onClick={() => {
                                                setShareNotice('Download the PNG above to share directly in Instagram Stories.')
                                                setTimeout(() => setShareNotice(null), 4000)
                                            }}
                                            className="p-2 rounded-lg hover:bg-white/[0.05] flex flex-col items-center justify-center text-slate-300 hover:text-pink-400 text-[10px] cursor-pointer"
                                        >
                                            <Smartphone className="w-3.5 h-3.5 mb-1" />
                                            Instagram
                                        </button>
                                    </div>
                                    {shareNotice && (
                                        <p className="text-[11px] text-slate-400 text-center pt-1">{shareNotice}</p>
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
