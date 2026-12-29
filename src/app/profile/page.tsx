'use client'

import React, { useEffect, useState, useMemo, useRef, useSyncExternalStore } from 'react'
import { createClient } from '@/utils/supabase/client'
import {
    Trophy,
    Flame,
    Pill,
    FlaskConical,
    Target,
    Zap,
    Shield,
    Settings,
    Share2,
    Download,
    QrCode,
    Edit3,
    Save,
    Camera,
    Activity,
    Copy,
    FileText,
    RefreshCw,
    Calendar,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import Link from 'next/link'
import { createPortal } from 'react-dom'
import { ProgressPhotos } from '@/components/profile/progress-photos'
import { PageContainer } from '@/components/ui/page-container'
import { PageHeader } from '@/components/ui/page-header'
import { SectionCard } from '@/components/ui/section-card'
import { StatTile } from '@/components/ui/stat-tile'
import QRCode from 'qrcode'
import { toPng } from 'html-to-image'
import {
    computeCurrentStreak,
    computeLevelFromXp,
    computeWindowAdherencePct,
    getLocalDateString,
    syncUserStatsToProfileAndLeaderboard,
} from '@/lib/stats-helpers'
import { ensureUserProfile, resolveProfileIdentity } from '@/lib/profile-helpers'

type Badge = {
    id: string
    name: string
    description: string
    icon: typeof Pill
    requirement: number
    currentValue: number
    unlocked: boolean
    rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary'
}

type Stats = {
    totalLogsTaken: number
    currentStreak: number
    supplementCount: number
    biomarkerCount: number
    trackedMarkersCount: number
    daysActive: number
    xp: number
    level: number
    adherencePct: number | null
}

const COVER_THEMES = [
    { id: 'wine-editorial', name: 'Wine Editorial', from: '#2D4B3A', via: '#20372A', to: '#1A2E23' },
    { id: 'deep-ember', name: 'Deep Ember', from: '#7D2A1B', via: '#2D4B3A', to: '#20372A' },
    { id: 'glacier-teal', name: 'Glacier Teal', from: '#445642', via: '#1A2E23', to: '#2D4B3A' },
    { id: 'crimson-blush', name: 'Crimson Dusk', from: '#825130', via: '#2D4B3A', to: '#1A2E23' },
    { id: 'dark-wine', name: 'Dark Wine', from: '#1A2E23', via: '#20372A', to: '#2D4B3A' },
    { id: 'coral-ember', name: 'Ember Reserve', from: '#7D2A1B', via: '#20372A', to: '#1A2E23' },
]

const emptySubscribe = () => () => {}

function safeLocalStorageGet(key: string): string | null {
    try {
        return localStorage.getItem(key)
    } catch {
        return null
    }
}

function safeLocalStorageSet(key: string, value: string): boolean {
    try {
        localStorage.setItem(key, value)
        return true
    } catch {
        return false
    }
}

function safeLocalStorageRemove(key: string): void {
    try {
        localStorage.removeItem(key)
    } catch {
        // ignore storage errors
    }
}

export default function ProfilePage() {
    const [supabase] = useState(() => createClient())
    const isMounted = useSyncExternalStore(emptySubscribe, () => true, () => false)

    const wrappedRef = useRef<HTMLDivElement>(null)
    const idCardRef = useRef<HTMLDivElement>(null)
    const coverUploadRef = useRef<HTMLInputElement>(null)

    const [stats, setStats] = useState<Stats>({
        totalLogsTaken: 0,
        currentStreak: 0,
        supplementCount: 0,
        biomarkerCount: 0,
        trackedMarkersCount: 0,
        daysActive: 0,
        xp: 0,
        level: 1,
        adherencePct: null,
    })

    const [userId, setUserId] = useState<string | null>(null)
    const [userName, setUserName] = useState('')
    const [bio, setBio] = useState('Tracking daily supplements and training consistency.')
    const [userNickname, setUserNickname] = useState('')
    const [memberSince, setMemberSince] = useState('—')
    const [isLoading, setIsLoading] = useState(true)
    const [isSaving, setIsSaving] = useState(false)
    const [isEditing, setIsEditing] = useState(false)
    const [profileError, setProfileError] = useState<string | null>(null)

    const [editedUsername, setEditedUsername] = useState('')
    const [editedNickname, setEditedNickname] = useState('')
    const [editedBio, setEditedBio] = useState('')

    const [activeTheme, setActiveTheme] = useState(COVER_THEMES[0])
    const [customCoverUrl, setCustomCoverUrl] = useState<string | null>(null)

    const [showWrappedModal, setShowWrappedModal] = useState(false)
    const [showQrModal, setShowQrModal] = useState(false)
    const [showIdCardModal, setShowIdCardModal] = useState(false)
    const [copiedUrl, setCopiedUrl] = useState(false)

    const [wrappedTemplate, setWrappedTemplate] = useState<'Wine' | 'DeepEmber' | 'GlacierTeal' | 'DarkWine'>('Wine')
    const [isExporting, setIsExporting] = useState(false)
    const [qrPngUrl, setQrPngUrl] = useState('')

    const userSeed = useMemo(() => {
        if (!userId) return 1
        return userId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
    }, [userId])

    useEffect(() => {
        async function fetchStats() {
            try {
                const {
                    data: { user },
                } = await supabase.auth.getUser()
                if (!user) return

                setUserId(user.id)

                const todayStr = getLocalDateString()
                const profile = await ensureUserProfile(supabase, user)
                const identity = resolveProfileIdentity(profile, user)

                setUserName(identity.username)
                setUserNickname(identity.displayName)
                setBio(identity.bio)
                setMemberSince(identity.memberSince)
                setEditedUsername(identity.username)
                setEditedNickname(identity.displayName)
                setEditedBio(identity.bio)

                const [suppRes, schedRes, bioRes, allLogsRes] = await Promise.all([
                    supabase
                        .from('supplements')
                        .select('id', { count: 'exact', head: true })
                        .eq('user_id', user.id),
                    supabase
                        .from('schedules')
                        .select('id', { count: 'exact', head: true })
                        .eq('user_id', user.id)
                        .eq('is_active', true),
                    supabase
                        .from('biomarkers')
                        .select('name')
                        .eq('user_id', user.id),
                    supabase.from('logs').select('log_date, status').eq('user_id', user.id),
                ])

                const allLogs = Array.isArray(allLogsRes.data)
                    ? (allLogsRes.data as Array<{ log_date: string; status: string }>)
                    : []
                const takenLogs = allLogs.filter((l) => l.status === 'taken')
                const takenDates = takenLogs.map((l) => l.log_date).filter(Boolean)
                const uniqueDaysCount = new Set(takenDates).size
                const takenCount = takenLogs.length

                const activeSchedulesCount = schedRes.count || 0
                const adherencePct = computeWindowAdherencePct(
                    takenLogs,
                    activeSchedulesCount,
                    7,
                    todayStr
                )

                const bioRows = Array.isArray(bioRes.data)
                    ? (bioRes.data as Array<{ name?: string | null }>)
                    : []
                const biomarkerCount = bioRows.length
                const trackedMarkersCount = new Set(
                    bioRows
                        .map((r) => (typeof r.name === 'string' ? r.name.toLowerCase().trim() : ''))
                        .filter(Boolean)
                ).size

                const levelSummary = computeLevelFromXp(profile?.xp ?? 0)
                const computedStreak = computeCurrentStreak(takenDates, todayStr)

                setStats({
                    totalLogsTaken: takenCount,
                    currentStreak: computedStreak,
                    supplementCount: suppRes.count || 0,
                    biomarkerCount,
                    trackedMarkersCount,
                    daysActive: uniqueDaysCount,
                    xp: levelSummary.xp,
                    level: levelSummary.level,
                    adherencePct,
                })

                void syncUserStatsToProfileAndLeaderboard(supabase, user.id, {
                    xp: levelSummary.xp,
                    streak: computedStreak,
                    displayName: identity.displayName,
                })

                const localTheme = safeLocalStorageGet('suppsync-cover-theme')
                if (localTheme) {
                    const match = COVER_THEMES.find((t) => t.id === localTheme)
                    if (match) setActiveTheme(match)
                } else {
                    const seed = user.id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)
                    setActiveTheme(COVER_THEMES[seed % COVER_THEMES.length])
                }

                const customCover = safeLocalStorageGet('suppsync-custom-cover')
                if (customCover) setCustomCoverUrl(customCover)
            } catch (err) {
                console.error('Failed to load profile stats:', err)
            } finally {
                setIsLoading(false)
            }
        }
        fetchStats()
    }, [supabase])

    useEffect(() => {
        if (!isMounted || !userId || !userName) return
        const targetUrl = `${window.location.origin}/u/${encodeURIComponent(userName)}`

        QRCode.toDataURL(targetUrl, {
            errorCorrectionLevel: 'H',
            margin: 2,
            width: 512,
            color: { dark: '#2D4B3A', light: '#FCF9F2' },
        })
            .then((url) => setQrPngUrl(url))
            .catch(() => {})
    }, [isMounted, userId, userName])

    const badges: Badge[] = useMemo(
        () => [
            {
                id: 'first-dose',
                name: 'First Dose Logged',
                description: 'Log your first supplement dose',
                icon: Pill,
                requirement: 1,
                currentValue: stats.totalLogsTaken,
                unlocked: stats.totalLogsTaken >= 1,
                rarity: 'Common',
            },
            {
                id: '7-day-warrior',
                name: '7-Day Consistency',
                description: 'Maintain a 7-day logging streak',
                icon: Flame,
                requirement: 7,
                currentValue: stats.currentStreak,
                unlocked: stats.currentStreak >= 7,
                rarity: 'Rare',
            },
            {
                id: 'stack-master',
                name: 'Complete Stack',
                description: 'Track 10+ supplements in your library',
                icon: Shield,
                requirement: 10,
                currentValue: stats.supplementCount,
                unlocked: stats.supplementCount >= 10,
                rarity: 'Rare',
            },
            {
                id: 'lab-rat',
                name: 'Lab Tracker',
                description: 'Log 5 biomarker entries',
                icon: FlaskConical,
                requirement: 5,
                currentValue: stats.biomarkerCount,
                unlocked: stats.biomarkerCount >= 5,
                rarity: 'Epic',
            },
            {
                id: 'centurion',
                name: '100 Doses',
                description: 'Complete 100 logged supplement doses',
                icon: Target,
                requirement: 100,
                currentValue: stats.totalLogsTaken,
                unlocked: stats.totalLogsTaken >= 100,
                rarity: 'Legendary',
            },
            {
                id: 'titan',
                name: '500 Doses',
                description: 'Complete 500 total logged doses',
                icon: Zap,
                requirement: 500,
                currentValue: stats.totalLogsTaken,
                unlocked: stats.totalLogsTaken >= 500,
                rarity: 'Legendary',
            },
        ],
        [stats]
    )

    const journeyMilestones = useMemo(
        () => [
            {
                id: 'joined',
                title: 'Account Created',
                detail: `Joined SuppSync${memberSince !== '—' ? ` · ${memberSince}` : ''}`,
                completed: true,
                dotClass: 'bg-[#2D4B3A]',
            },
            {
                id: 'first-dose',
                title: 'First Dose Logged',
                detail: 'Started supplement tracking',
                completed: stats.totalLogsTaken >= 1,
                dotClass: stats.totalLogsTaken >= 1 ? 'bg-[#445642]' : 'bg-[#D5DFCE]',
            },
            {
                id: 'first-lab',
                title: 'First Lab Entry',
                detail: 'Recorded bloodwork in Labs',
                completed: stats.biomarkerCount >= 1,
                dotClass: stats.biomarkerCount >= 1 ? 'bg-[#C79672]' : 'bg-[#D5DFCE]',
            },
            {
                id: 'hundred-doses',
                title: '100 Logged Doses',
                detail: 'Long-term tracking milestone',
                completed: stats.totalLogsTaken >= 100,
                dotClass: stats.totalLogsTaken >= 100 ? 'bg-[#9A3422]' : 'bg-[#D5DFCE]',
            },
        ],
        [memberSince, stats.totalLogsTaken, stats.biomarkerCount]
    )

    const unlockedCount = badges.filter((b) => b.unlocked).length

    const handleSaveProfile = async () => {
        if (!userId) return
        setIsSaving(true)
        setProfileError(null)
        try {
            const nextUsername = editedUsername.trim() || userName || 'member'
            const nextNickname = editedNickname.trim() || 'SuppSync Member'
            const nextBio = editedBio.trim()

            const { error } = await supabase.from('profiles').upsert({
                id: userId,
                username: nextUsername,
                display_name: nextNickname,
                bio: nextBio,
            })

            if (error) {
                setProfileError(error.message || 'Could not save profile changes.')
                return
            }

            setUserName(nextUsername)
            setUserNickname(nextNickname)
            setBio(nextBio)
            setIsEditing(false)
            void syncUserStatsToProfileAndLeaderboard(supabase, userId, {
                xp: stats.xp,
                streak: stats.currentStreak,
                displayName: nextNickname,
            })
        } catch (e) {
            console.error('Failed to update profile settings:', e)
            setProfileError('Could not save profile changes.')
        } finally {
            setIsSaving(false)
        }
    }

    const handleCoverFile = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return
        setProfileError(null)
        const reader = new FileReader()
        reader.onload = (event) => {
            const dataUrl = event.target?.result as string
            if (!dataUrl) return
            const saved = safeLocalStorageSet('suppsync-custom-cover', dataUrl)
            if (!saved) {
                setProfileError('Cover image is too large for browser storage. Choose a smaller image.')
                return
            }
            setCustomCoverUrl(dataUrl)
        }
        reader.readAsDataURL(file)
    }

    const handleCycleCover = () => {
        setCustomCoverUrl(null)
        safeLocalStorageRemove('suppsync-custom-cover')
        const idx = COVER_THEMES.findIndex((t) => t.id === activeTheme.id)
        const nextTheme = COVER_THEMES[(idx + 1) % COVER_THEMES.length]
        setActiveTheme(nextTheme)
        safeLocalStorageSet('suppsync-cover-theme', nextTheme.id)
    }

    const handleResetCover = () => {
        setCustomCoverUrl(null)
        safeLocalStorageRemove('suppsync-custom-cover')
        const seededTheme = COVER_THEMES[userSeed % COVER_THEMES.length]
        setActiveTheme(seededTheme)
        safeLocalStorageSet('suppsync-cover-theme', seededTheme.id)
    }

    const exportWrappedImage = async () => {
        const node = wrappedRef.current
        if (!node) return
        setIsExporting(true)
        try {
            const dataUrl = await toPng(node, {
                pixelRatio: 2,
                cacheBust: true,
                style: { transform: 'scale(1)', left: '0', top: '0' },
            })
            const link = document.createElement('a')
            link.download = `SuppSync-Summary-${userName || 'member'}.png`
            link.href = dataUrl
            link.click()
        } catch (error) {
            console.error('Export failure:', error)
        } finally {
            setIsExporting(false)
        }
    }

    const exportIdCard = async () => {
        const node = idCardRef.current
        if (!node) return
        setIsExporting(true)
        try {
            const dataUrl = await toPng(node, { pixelRatio: 2, cacheBust: true })
            const link = document.createElement('a')
            link.download = `SuppSync-Card-${userName || 'member'}.png`
            link.href = dataUrl
            link.click()
        } catch (error) {
            console.error('Export ID failure:', error)
        } finally {
            setIsExporting(false)
        }
    }

    const handleCopyPublicUrl = async () => {
        if (!publicUrl) return
        try {
            if (navigator?.clipboard?.writeText) {
                await navigator.clipboard.writeText(publicUrl)
                setCopiedUrl(true)
                setTimeout(() => setCopiedUrl(false), 2000)
            }
        } catch {
            // ignore clipboard failure
        }
    }

    if (isLoading) {
        return (
            <div className="w-full h-96 flex items-center justify-center">
                <div className="w-8 h-8 border-t-2 border-b-2 border-[#2D4B3A] rounded-full animate-spin" />
            </div>
        )
    }

    const publicUrl =
        isMounted && userName ? `${window.location.origin}/u/${encodeURIComponent(userName)}` : ''

    const safeInitial = (userName || userNickname || '?').charAt(0).toUpperCase()

    return (
        <PageContainer className="px-0 sm:px-0 lg:px-0 space-y-8 pb-24 relative">
            <PageHeader
                title="Profile"
                subtitle="Your identity, consistency milestones, progress photos, and shareable summary."
                badges={
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-xl bg-[#EFE2D6] border border-[#2D4B3A]/16 text-[#2D4B3A]">
                        <Calendar className="w-3.5 h-3.5 text-[#4A5D4D]" />
                        <span>Member since {memberSince}</span>
                    </span>
                }
            />

            {profileError && (
                <div className="p-3 rounded-xl bg-[#9A3422]/10 border border-[#9A3422]/30 text-[#7D2A1B] text-xs font-medium">
                    {profileError}
                </div>
            )}

            {/* Hero Cover & Readable Identity Card */}
            <SectionCard padding="none" className="overflow-hidden rounded-3xl shadow-[var(--shadow-elevated)]">
                <div
                    style={{
                        background: `linear-gradient(to right, ${activeTheme.from}, ${activeTheme.via}, ${activeTheme.to})`,
                    }}
                    className="w-full h-44 sm:h-48 relative overflow-hidden"
                >
                    {customCoverUrl && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={customCoverUrl} alt="Profile cover" className="absolute inset-0 w-full h-full object-cover" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1A2E23]/45 via-transparent to-transparent pointer-events-none" />

                    <div className="absolute top-4 right-4 flex items-center space-x-2 bg-[#1A2E23]/80 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-[#F6F1E5]/20 z-30 text-xs font-medium text-[#F6F1E5]">
                        <button
                            type="button"
                            onClick={handleCycleCover}
                            className="hover:text-[#E4EBE0] flex items-center space-x-1 cursor-pointer"
                        >
                            <RefreshCw className="w-3 h-3" />
                            <span>Theme</span>
                        </button>
                        <div className="w-[1px] h-3 bg-[#F6F1E5]/25" />
                        <button
                            type="button"
                            onClick={() => coverUploadRef.current?.click()}
                            className="hover:text-[#E4EBE0] flex items-center space-x-1 cursor-pointer"
                        >
                            <Camera className="w-3 h-3" />
                            <span>Upload</span>
                        </button>
                        <div className="w-[1px] h-3 bg-[#F6F1E5]/25" />
                        <button type="button" onClick={handleResetCover} className="hover:text-[#E4EBE0] cursor-pointer">
                            Reset
                        </button>
                    </div>

                    <input
                        type="file"
                        ref={coverUploadRef}
                        onChange={handleCoverFile}
                        accept="image/*"
                        className="hidden"
                    />
                </div>

                {/* Profile Identity on #FCF9F2 (Avatar overlapping cover only) */}
                <div className="px-6 sm:px-8 pb-6 pt-3 bg-[#FCF9F2] relative flex flex-col md:flex-row items-center md:items-end justify-between gap-6">
                    <div className="flex flex-col md:flex-row items-center md:items-end space-y-4 md:space-y-0 md:space-x-6">
                        <div className="relative -mt-12 w-24 h-24 rounded-full bg-[#FCF9F2] flex items-center justify-center p-1.5 border border-[#2D4B3A]/20 shadow-xl shrink-0 z-20">
                            <div className="w-full h-full rounded-full bg-[#2D4B3A] flex items-center justify-center text-3xl font-bold text-[#F6F1E5]">
                                {safeInitial}
                            </div>
                        </div>

                        <div className="text-center md:text-left space-y-1.5 relative z-20">
                            <div className="flex flex-col md:flex-row items-center md:items-center md:space-x-3">
                                <h2 className="text-2xl font-bold text-[#2D4B3A] tracking-tight">{userNickname}</h2>
                                <span className="text-xs text-[#4A5D4D] font-medium">@{userName || 'member'}</span>
                            </div>

                            <p className="text-xs text-[#4A5D4D] max-w-md">{bio}</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-4 bg-[#F6F1E5] border border-[#2D4B3A]/15 px-4 py-3 rounded-2xl relative z-20">
                        <div className="text-center px-2">
                            <span className="text-[11px] text-[#4A5D4D] block">Adherence</span>
                            <span className="text-lg font-bold text-[#2D4B3A]">
                                {stats.adherencePct !== null ? `${stats.adherencePct}%` : '—'}
                            </span>
                        </div>
                        <div className="w-[1px] h-6 bg-[#2D4B3A]/15" />
                        <div className="text-center px-2">
                            <span className="text-[11px] text-[#4A5D4D] block">Streak</span>
                            <span className="text-lg font-bold text-[#7D2A1B] flex items-center justify-center">
                                <Flame className="w-3.5 h-3.5 mr-0.5" />
                                {stats.currentStreak}d
                            </span>
                        </div>
                        <div className="w-[1px] h-6 bg-[#2D4B3A]/15" />
                        <div className="text-center px-2">
                            <span className="text-[11px] text-[#4A5D4D] block">Level</span>
                            <span className="text-lg font-bold text-[#445642]">{stats.level}</span>
                        </div>
                    </div>
                </div>

                {/* Inline Quick Actions Strip */}
                <div className="px-6 sm:px-8 py-3.5 border-t border-[#2D4B3A]/12 bg-[#F6F1E5]/70 flex flex-wrap items-center justify-center md:justify-end gap-2.5">
                    <button
                        type="button"
                        onClick={() => setShowWrappedModal(true)}
                        className="px-3.5 py-2 rounded-xl bg-[#FCF9F2] border border-[#2D4B3A]/15 hover:bg-[#E4EBE0] text-xs font-semibold text-[#2D4B3A] flex items-center space-x-1.5 cursor-pointer transition-colors"
                    >
                        <Share2 className="w-3.5 h-3.5 text-[#445642]" />
                        <span>Summary</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowQrModal(true)}
                        className="px-3.5 py-2 rounded-xl bg-[#FCF9F2] border border-[#2D4B3A]/15 hover:bg-[#E4EBE0] text-xs font-semibold text-[#2D4B3A] flex items-center space-x-1.5 cursor-pointer transition-colors"
                    >
                        <QrCode className="w-3.5 h-3.5 text-[#2D4B3A]" />
                        <span>QR Code</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowIdCardModal(true)}
                        className="px-3.5 py-2 rounded-xl bg-[#FCF9F2] border border-[#2D4B3A]/15 hover:bg-[#E4EBE0] text-xs font-semibold text-[#2D4B3A] flex items-center space-x-1.5 cursor-pointer transition-colors"
                    >
                        <FileText className="w-3.5 h-3.5 text-[#7D2A1B]" />
                        <span>Member Card</span>
                    </button>
                    <Link
                        href="/settings"
                        className="px-3.5 py-2 rounded-xl bg-[#2D4B3A] hover:bg-[#20372A] text-xs font-semibold text-[#F6F1E5] flex items-center space-x-1.5 transition-colors"
                    >
                        <Settings className="w-3.5 h-3.5" />
                        <span>Settings</span>
                    </Link>
                </div>
            </SectionCard>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                {/* Main Column */}
                <div className="lg:col-span-2 space-y-8 min-w-0">
                    {/* Real Performance Summary */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                        <StatTile label="Doses Logged" value={stats.totalLogsTaken} />
                        <StatTile label="Active Days" value={stats.daysActive} tone="teal" />
                        <StatTile label="Supplements" value={stats.supplementCount} tone="ember" />
                        <StatTile
                            label="Lab Entries"
                            value={stats.biomarkerCount}
                            sublabel={`${stats.trackedMarkersCount} ${
                                stats.trackedMarkersCount === 1 ? 'tracked marker' : 'tracked markers'
                            }`}
                        />
                    </div>

                    {/* Unified Milestones Section (Badges + Journey Milestones) */}
                    <SectionCard
                        title="Milestones"
                        subtitle="Earned badges, active progress, and key tracking checkpoints."
                        icon={<Trophy className="w-4 h-4 text-[#7D2A1B]" />}
                        action={
                            <span className="text-xs text-[#4A5D4D] font-semibold">
                                {unlockedCount}/{badges.length} Unlocked
                            </span>
                        }
                    >
                        <div className="space-y-6">
                            {/* Badges Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                                {badges.map((badge) => (
                                    <div
                                        key={badge.id}
                                        className={cn(
                                            'p-4 rounded-2xl border transition-colors flex flex-col justify-between min-h-[135px]',
                                            badge.unlocked
                                                ? 'bg-[#F6F1E5] border-[#2D4B3A]/20'
                                                : 'bg-[#EFE2D6]/65 border-[#2D4B3A]/10'
                                        )}
                                    >
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <span
                                                    className={cn(
                                                        'text-[10px] font-semibold px-2 py-0.5 rounded',
                                                        badge.rarity === 'Legendary'
                                                            ? 'text-white bg-[#9A3422]'
                                                            : badge.rarity === 'Epic'
                                                            ? 'text-[#1A2E23] bg-[#D5DFCE]'
                                                            : badge.rarity === 'Rare'
                                                            ? 'text-[#445642] bg-[#E4EBE0]'
                                                            : 'text-[#2D4B3A] bg-[#EFE2D6]'
                                                    )}
                                                >
                                                    {badge.rarity}
                                                </span>
                                                <Trophy
                                                    className={cn(
                                                        'w-3.5 h-3.5',
                                                        badge.unlocked
                                                            ? badge.rarity === 'Legendary'
                                                                ? 'text-[#9A3422]'
                                                                : 'text-[#2D4B3A]'
                                                            : 'text-[#825130]'
                                                    )}
                                                />
                                            </div>

                                            <p className="text-xs font-bold text-[#2D4B3A] leading-tight">
                                                {badge.name}
                                            </p>
                                            <p className="text-[11px] text-[#4A5D4D] leading-normal">
                                                {badge.description}
                                            </p>
                                        </div>

                                        {!badge.unlocked && (
                                            <div className="w-full bg-[#EFE2D6] h-1.5 rounded-full overflow-hidden mt-3">
                                                <div
                                                    className="h-full bg-[#2D4B3A]"
                                                    style={{
                                                        width: `${Math.min(
                                                            100,
                                                            (badge.currentValue / badge.requirement) * 100
                                                        )}%`,
                                                    }}
                                                />
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>

                            {/* Journey Milestones */}
                            <div className="pt-5 border-t border-[#2D4B3A]/12 space-y-3">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-[#4A5D4D]">
                                    Journey Checkpoints
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#4A5D4D]">
                                    {journeyMilestones.map((item) => (
                                        <div
                                            key={item.id}
                                            className="p-3 rounded-xl bg-[#F6F1E5]/70 border border-[#2D4B3A]/12 flex items-start gap-3"
                                        >
                                            <span
                                                className={cn(
                                                    'w-2.5 h-2.5 rounded-full mt-1 shrink-0 border border-[#FCF9F2]',
                                                    item.dotClass
                                                )}
                                            />
                                            <div>
                                                <span className="font-semibold text-[#2D4B3A] block">
                                                    {item.title}
                                                </span>
                                                <p className="text-[11px] text-[#4A5D4D] mt-0.5">
                                                    {item.detail}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </SectionCard>

                    {/* Export Summary Card */}
                    <SectionCard>
                        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                            <div className="space-y-1.5 text-center md:text-left">
                                <h3 className="text-lg font-bold text-[#2D4B3A]">Shareable Summary Card</h3>
                                <p className="text-xs text-[#4A5D4D] max-w-sm">
                                    Export a 9:16 summary image showing your current streak, logged doses, and supplement count.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowWrappedModal(true)}
                                className="bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center space-x-2 cursor-pointer shrink-0"
                            >
                                <span>Create Summary Card</span>
                                <Share2 className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </SectionCard>
                </div>

                {/* Right Column */}
                <div className="space-y-6 min-w-0">
                    {/* Edit Profile */}
                    <SectionCard
                        title="Profile Details"
                        action={
                            !isEditing ? (
                                <button
                                    type="button"
                                    onClick={() => setIsEditing(true)}
                                    className="text-xs font-semibold text-[#445642] hover:underline flex items-center cursor-pointer"
                                >
                                    <Edit3 className="w-3.5 h-3.5 mr-1" /> Edit
                                </button>
                            ) : (
                                <div className="flex space-x-3">
                                    <button
                                        type="button"
                                        onClick={handleSaveProfile}
                                        disabled={isSaving}
                                        className="text-xs font-semibold text-[#445642] hover:underline flex items-center cursor-pointer"
                                    >
                                        <Save className="w-3 h-3 mr-1" /> {isSaving ? 'Saving...' : 'Save'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsEditing(false)
                                            setEditedUsername(userName)
                                            setEditedNickname(userNickname)
                                            setEditedBio(bio)
                                        }}
                                        className="text-xs font-semibold text-[#7D2A1B] hover:underline cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            )
                        }
                    >
                        {isEditing ? (
                            <div className="space-y-3">
                                <div>
                                    <label className="text-[11px] text-[#4A5D4D] font-medium block mb-1">
                                        Display Name
                                    </label>
                                    <input
                                        type="text"
                                        value={editedNickname}
                                        onChange={(e) => setEditedNickname(e.target.value)}
                                        className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-lg px-3 py-2 text-xs text-[#2D4B3A] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/40"
                                    />
                                </div>
                                <div>
                                    <label className="text-[11px] text-[#4A5D4D] font-medium block mb-1">
                                        Username
                                    </label>
                                    <input
                                        type="text"
                                        value={editedUsername}
                                        onChange={(e) => setEditedUsername(e.target.value)}
                                        className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-lg px-3 py-2 text-xs text-[#2D4B3A] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/40"
                                    />
                                </div>
                                <div>
                                    <label className="text-[11px] text-[#4A5D4D] font-medium block mb-1">Bio</label>
                                    <textarea
                                        value={editedBio}
                                        onChange={(e) => setEditedBio(e.target.value)}
                                        className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-lg p-3 text-xs text-[#2D4B3A] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/40 min-h-[60px]"
                                    />
                                </div>
                            </div>
                        ) : (
                            <div className="text-xs text-[#4A5D4D] space-y-2">
                                <div>
                                    Name: <strong className="text-[#2D4B3A]">{userNickname}</strong>
                                </div>
                                <div>
                                    Username: <strong className="text-[#2D4B3A]">@{userName || 'member'}</strong>
                                </div>
                                <div>
                                    Bio: <strong className="text-[#2D4B3A]">{bio}</strong>
                                </div>
                            </div>
                        )}
                    </SectionCard>

                    <SectionCard>
                        <ProgressPhotos />
                    </SectionCard>
                </div>
            </div>

            {isMounted &&
                createPortal(
                    <>
                        {/* Summary Story Export Modal */}
                        {showWrappedModal && (
                            <div className="fixed inset-0 bg-[#1A2E23]/75 backdrop-blur-md flex items-center justify-center p-4 z-[9999] overflow-y-auto">
                                <div className="bg-[#FCF9F2] border border-[#2D4B3A]/20 rounded-3xl p-6 max-w-4xl w-full flex flex-col md:flex-row gap-6 relative shadow-2xl">
                                    <div className="flex-grow flex flex-col items-center">
                                        <h3 className="text-xs font-semibold text-[#4A5D4D] mb-4">
                                            Story Preview (1080x1920)
                                        </h3>

                                        <div className="border border-[#2D4B3A]/20 rounded-2xl overflow-hidden shadow-2xl relative w-[270px] h-[480px] bg-[#2D4B3A]">
                                            <div
                                                ref={wrappedRef}
                                                style={{
                                                    width: '1080px',
                                                    height: '1920px',
                                                    transform: 'scale(0.25)',
                                                    transformOrigin: 'top left',
                                                }}
                                                className={cn(
                                                    'bg-gradient-to-br p-16 flex flex-col justify-between absolute left-0 top-0',
                                                    wrappedTemplate === 'Wine'
                                                        ? 'from-[#2D4B3A] via-[#20372A] to-[#1A2E23]'
                                                        : wrappedTemplate === 'DeepEmber'
                                                        ? 'from-[#7D2A1B] via-[#2D4B3A] to-[#1A2E23]'
                                                        : wrappedTemplate === 'GlacierTeal'
                                                        ? 'from-[#445642] via-[#20372A] to-[#1A2E23]'
                                                        : 'from-[#1A2E23] via-[#20372A] to-[#2D4B3A]'
                                                )}
                                            >
                                                <div className="space-y-12">
                                                    <div className="flex justify-between items-start">
                                                        <div className="flex items-center space-x-4">
                                                            <Activity className="w-8 h-8 text-[#E4EBE0]" />
                                                            <span className="text-xl font-bold text-[#F6F1E5] uppercase tracking-widest">
                                                                SuppSync Summary
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center space-x-6">
                                                        <div className="w-24 h-24 rounded-full bg-[#1A2E23] p-1 border-2 border-[#D5DFCE]">
                                                            <div className="w-full h-full rounded-full flex items-center justify-center text-3xl font-bold text-[#F6F1E5]">
                                                                {safeInitial}
                                                            </div>
                                                        </div>
                                                        <div className="space-y-1">
                                                            <h4 className="text-3xl font-bold text-[#F6F1E5]">{userNickname}</h4>
                                                            <p className="text-sm font-medium text-[#E4EBE0]">
                                                                @{userName || 'member'}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="space-y-8">
                                                    <div className="grid grid-cols-2 gap-8 pt-8 border-t border-[#F6F1E5]/20">
                                                        <div>
                                                            <span className="text-xs text-[#E4EBE0] uppercase block">
                                                                Adherence
                                                            </span>
                                                            <span className="text-3xl font-bold text-[#F6F1E5]">
                                                                {stats.adherencePct !== null
                                                                    ? `${stats.adherencePct}%`
                                                                    : '—'}
                                                            </span>
                                                        </div>
                                                        <div>
                                                            <span className="text-xs text-[#E4EBE0] uppercase block">
                                                                Streak
                                                            </span>
                                                            <span className="text-3xl font-bold text-[#E4EBE0]">
                                                                {stats.currentStreak} Days
                                                            </span>
                                                        </div>
                                                        <div>
                                                            <span className="text-xs text-[#E4EBE0] uppercase block">
                                                                Supplements
                                                            </span>
                                                            <span className="text-3xl font-bold text-[#F6F1E5]">
                                                                {stats.supplementCount}
                                                            </span>
                                                        </div>
                                                        <div>
                                                            <span className="text-xs text-[#E4EBE0] uppercase block">
                                                                Doses Logged
                                                            </span>
                                                            <span className="text-3xl font-bold text-[#E4EBE0]">
                                                                {stats.totalLogsTaken}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="pt-8 flex justify-between items-center border-t border-[#F6F1E5]/20">
                                                    <span className="text-xs text-[#F6F1E5]">SuppSync</span>
                                                    <span className="text-xs text-[#F6F1E5]">@{userName || 'member'}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="w-full md:w-[300px] flex flex-col justify-between space-y-6">
                                        <div className="space-y-4">
                                            <h3 className="text-sm font-bold text-[#2D4B3A]">Export Settings</h3>
                                            <div className="space-y-2">
                                                <label className="text-xs text-[#4A5D4D] font-medium block">Theme</label>
                                                <select
                                                    value={wrappedTemplate}
                                                    onChange={(e) =>
                                                        setWrappedTemplate(
                                                            e.target.value as
                                                                | 'Wine'
                                                                | 'DeepEmber'
                                                                | 'GlacierTeal'
                                                                | 'DarkWine'
                                                        )
                                                    }
                                                    className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-lg px-3 py-2 text-xs text-[#2D4B3A] [color-scheme:light] focus:outline-none"
                                                >
                                                    {(['Wine', 'DeepEmber', 'GlacierTeal', 'DarkWine'] as const).map((t) => (
                                                        <option key={t} value={t}>
                                                            {t}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>

                                        <div className="space-y-3 pt-6 border-t border-[#2D4B3A]/12">
                                            <button
                                                type="button"
                                                disabled={isExporting}
                                                onClick={exportWrappedImage}
                                                className="w-full h-11 bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] font-semibold text-xs rounded-xl flex items-center justify-center space-x-2 cursor-pointer"
                                            >
                                                <Download className="w-4 h-4" />
                                                <span>{isExporting ? 'Generating...' : 'Download PNG'}</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setShowWrappedModal(false)}
                                                className="w-full h-11 border border-[#2D4B3A]/25 hover:bg-[#EFE2D6] text-[#2D4B3A] font-medium text-xs rounded-xl cursor-pointer"
                                            >
                                                Close
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* QR Profile Modal */}
                        {showQrModal && (
                            <div className="fixed inset-0 bg-[#1A2E23]/75 backdrop-blur-md flex items-center justify-center p-4 z-[9999]">
                                <div className="bg-[#FCF9F2] border border-[#2D4B3A]/20 rounded-3xl p-6 max-w-sm w-full space-y-6 text-center shadow-2xl">
                                    <div className="space-y-4">
                                        <h3 className="text-xs font-semibold text-[#4A5D4D] uppercase tracking-wider">
                                            Public Profile QR
                                        </h3>

                                        <div className="bg-white p-3 rounded-2xl w-48 h-48 mx-auto flex items-center justify-center shadow-md border border-[#2D4B3A]/15 relative">
                                            {qrPngUrl && (
                                                /* eslint-disable-next-line @next/next/no-img-element */
                                                <img src={qrPngUrl} alt="Profile QR Code" className="w-full h-full" />
                                            )}
                                        </div>

                                        <div className="space-y-1">
                                            <h4 className="text-sm font-bold text-[#2D4B3A]">{userNickname}</h4>
                                            <span className="text-xs text-[#445642] font-medium">
                                                @{userName || 'member'}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2 text-xs font-medium">
                                        <a
                                            href={qrPngUrl || '#'}
                                            download={`SuppSync-QR-${userName || 'member'}.png`}
                                            className="h-10 border border-[#2D4B3A]/25 hover:bg-[#EFE2D6] text-[#2D4B3A] rounded-xl flex items-center justify-center space-x-2"
                                        >
                                            <Download className="w-3.5 h-3.5" />
                                            <span>Download</span>
                                        </a>
                                        <button
                                            type="button"
                                            onClick={handleCopyPublicUrl}
                                            className="h-10 bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] rounded-xl flex items-center justify-center space-x-2 cursor-pointer"
                                        >
                                            <Copy className="w-3.5 h-3.5" />
                                            <span>{copiedUrl ? 'Copied' : 'Copy URL'}</span>
                                        </button>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => setShowQrModal(false)}
                                        className="w-full h-10 border border-[#2D4B3A]/25 hover:bg-[#EFE2D6] text-[#2D4B3A] text-xs font-medium rounded-xl cursor-pointer"
                                    >
                                        Close
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Member Card Modal */}
                        {showIdCardModal && (
                            <div className="fixed inset-0 bg-[#1A2E23]/75 backdrop-blur-md flex items-center justify-center p-4 z-[9999]">
                                <div className="bg-[#FCF9F2] border border-[#2D4B3A]/20 rounded-3xl p-6 max-w-sm w-full space-y-6 text-center shadow-2xl">
                                    <div
                                        ref={idCardRef}
                                        className="w-[300px] sm:w-[320px] h-[440px] sm:h-[460px] bg-gradient-to-b from-[#2D4B3A] via-[#20372A] to-[#1A2E23] border border-[#D5DFCE]/25 rounded-3xl p-6 flex flex-col justify-between text-left relative overflow-hidden shadow-2xl mx-auto"
                                    >
                                        <div className="space-y-4">
                                            <div className="flex items-center space-x-2 border-b border-[#F6F1E5]/15 pb-3">
                                                <Activity className="w-5 h-5 text-[#E4EBE0]" />
                                                <div>
                                                    <span className="text-[11px] font-semibold text-[#D5DFCE] block">
                                                        SuppSync
                                                    </span>
                                                    <span className="text-xs font-bold text-[#F6F1E5]">Member Card</span>
                                                </div>
                                            </div>

                                            <div className="flex items-center space-x-4">
                                                <div className="w-14 h-14 rounded-full bg-[#1A2E23] border border-[#D5DFCE]/30 flex items-center justify-center text-xl font-bold text-[#F6F1E5] shrink-0">
                                                    {safeInitial}
                                                </div>
                                                <div className="min-w-0">
                                                    <span className="text-xs text-[#E4EBE0] block truncate">
                                                        @{userName || 'member'}
                                                    </span>
                                                    <h4 className="text-base font-bold text-[#F6F1E5] leading-none mt-1 truncate">
                                                        {userNickname}
                                                    </h4>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-2.5 pt-4 border-t border-[#F6F1E5]/15 text-xs">
                                            <div className="flex justify-between border-b border-[#F6F1E5]/10 pb-1">
                                                <span className="text-[#D5DFCE]">Level</span>
                                                <span className="text-[#F6F1E5] font-semibold">Level {stats.level}</span>
                                            </div>
                                            <div className="flex justify-between border-b border-[#F6F1E5]/10 pb-1">
                                                <span className="text-[#D5DFCE]">Adherence</span>
                                                <span className="text-[#F6F1E5] font-semibold">
                                                    {stats.adherencePct !== null ? `${stats.adherencePct}%` : '—'}
                                                </span>
                                            </div>
                                            <div className="flex justify-between border-b border-[#F6F1E5]/10 pb-1">
                                                <span className="text-[#D5DFCE]">Streak</span>
                                                <span className="text-[#E4EBE0] font-semibold">
                                                    {stats.currentStreak} Days
                                                </span>
                                            </div>
                                            <div className="flex justify-between border-b border-[#F6F1E5]/10 pb-1">
                                                <span className="text-[#D5DFCE]">Lab Entries</span>
                                                <span className="text-[#F6F1E5] font-semibold">
                                                    {stats.biomarkerCount} ({stats.trackedMarkersCount} markers)
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex justify-between items-end border-t border-[#F6F1E5]/15 pt-4">
                                            <span className="text-[11px] text-[#D5DFCE]">suppsync</span>
                                            {qrPngUrl && (
                                                /* eslint-disable-next-line @next/next/no-img-element */
                                                <img
                                                    src={qrPngUrl}
                                                    alt="Member QR Code"
                                                    className="w-12 h-12 bg-[#FCF9F2] p-0.5 rounded"
                                                />
                                            )}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                                        <button
                                            type="button"
                                            onClick={() => setShowIdCardModal(false)}
                                            className="h-10 border border-[#2D4B3A]/25 hover:bg-[#EFE2D6] text-[#2D4B3A] rounded-xl cursor-pointer"
                                        >
                                            Close
                                        </button>
                                        <button
                                            type="button"
                                            onClick={exportIdCard}
                                            className="h-10 bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] rounded-xl flex items-center justify-center space-x-1.5 cursor-pointer"
                                        >
                                            <Download className="w-3.5 h-3.5" />
                                            <span>Download</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </>,
                    document.body
                )}
        </PageContainer>
    )
}
