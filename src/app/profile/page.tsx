'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { createPortal } from 'react-dom'
import QRCode from 'qrcode'
import { toPng } from 'html-to-image'
import {
    Calendar,
    Camera,
    Check,
    Copy,
    Download,
    Edit3,
    FileText,
    Flame,
    FlaskConical,
    Pill,
    QrCode,
    RefreshCw,
    Save,
    Settings,
    Share2,
    Shield,
    Target,
    Trophy,
    X,
    Zap,
} from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import { cn } from '@/lib/utils'
import { Window } from '@/components/haven/haven-controls'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { useTheme } from '@/components/haven/theme-context'
import { ProgressPhotos } from '@/components/profile/progress-photos'
import { ShareSummaryCard, STORY_THEME_SPECS } from '@/components/profile/share-summary-card'
import { RESOLVED_THEMES, type ResolvedTheme } from '@/lib/theme'
import { PageContainer } from '@/components/ui/page-container'
import { PageHeader } from '@/components/ui/page-header'
import { SectionCard } from '@/components/ui/section-card'
import { StatTile } from '@/components/ui/stat-tile'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ErrorState, LoadingSkeleton } from '@/components/ui/haven-states'
import {
    computeCurrentStreak,
    computeLevelFromXp,
    computeWindowAdherencePct,
    getLocalDateString,
    syncUserStatsToProfileAndLeaderboard,
    type ScheduleAdherenceInput,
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
    { id: 'haven-mint', name: 'Haven Mint', from: '#1d3a35', via: '#2c4f46', to: '#3cc4b4' },
    { id: 'deep-canopy', name: 'Deep Canopy', from: '#2c2f29', via: '#1d3a35', to: '#2aa797' },
    { id: 'glacial-aqua', name: 'Glacial Aqua', from: '#1b1d19', via: '#26443d', to: '#7ee8d0' },
    { id: 'evening-olive', name: 'Evening Olive', from: '#2c2f29', via: '#3a4238', to: '#1d3a35' },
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
    const { showToast } = useHavenShell()
    const { resolvedTheme } = useTheme()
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
    const [loadError, setLoadError] = useState<string | null>(null)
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

    const [wrappedTemplate, setWrappedTemplate] = useState<ResolvedTheme>(resolvedTheme)
    const [isExporting, setIsExporting] = useState(false)
    const [qrPngUrl, setQrPngUrl] = useState('')

    useEffect(() => {
        if (showWrappedModal) {
            setWrappedTemplate(resolvedTheme)
        }
    }, [showWrappedModal, resolvedTheme])

    const userSeed = useMemo(() => {
        if (!userId) return 1
        return userId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
    }, [userId])

    const fetchStats = useCallback(async () => {
        setIsLoading(true)
        setLoadError(null)
        try {
            const {
                data: { user },
                error: authErr,
            } = await supabase.auth.getUser()
            if (authErr) throw authErr
            if (!user) {
                setLoadError('Sign in to view your profile and consistency milestones.')
                return
            }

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
                    .select('created_at, is_active')
                    .eq('user_id', user.id)
                    .eq('is_active', true),
                supabase.from('biomarkers').select('name').eq('user_id', user.id),
                supabase.from('logs').select('log_date, status').eq('user_id', user.id),
            ])

            if (suppRes.error || schedRes.error || bioRes.error || allLogsRes.error) {
                throw new Error('Could not load all profile activity records.')
            }

            const allLogs = Array.isArray(allLogsRes.data)
                ? (allLogsRes.data as Array<{ log_date: string; status: string }>)
                : []
            const takenLogs = allLogs.filter((l) => l.status === 'taken')
            const takenDates = takenLogs.map((l) => l.log_date).filter(Boolean)
            const uniqueDaysCount = new Set(takenDates).size
            const takenCount = takenLogs.length

            const activeSchedules = Array.isArray(schedRes.data)
                ? (schedRes.data as ScheduleAdherenceInput[])
                : []
            const adherencePct = computeWindowAdherencePct(
                takenLogs,
                activeSchedules,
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
            setLoadError(
                err instanceof Error
                    ? `${err.message} Check your connection and try again.`
                    : 'Unable to load your profile right now. Try refreshing.'
            )
        } finally {
            setIsLoading(false)
        }
    }, [supabase])

    useEffect(() => {
        void fetchStats()
    }, [fetchStats])

    useEffect(() => {
        if (!isMounted || !userId || !userName) return
        const targetUrl = `${window.location.origin}/u/${encodeURIComponent(userName)}`

        QRCode.toDataURL(targetUrl, {
            errorCorrectionLevel: 'H',
            margin: 2,
            width: 512,
            color: { dark: '#1d3a35', light: '#ffffff' },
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

    const journeyCheckpoints = useMemo(
        () => [
            {
                id: 'joined',
                title: 'Account Created',
                detail: `Joined SuppSync${memberSince !== '—' ? ` · ${memberSince}` : ''}`,
                completed: true,
            },
            {
                id: 'first-dose',
                title: 'First Dose Logged',
                detail: 'Started supplement tracking',
                completed: stats.totalLogsTaken >= 1,
            },
            {
                id: 'first-lab',
                title: 'First Lab Entry',
                detail: 'Recorded bloodwork in Labs',
                completed: stats.biomarkerCount >= 1,
            },
            {
                id: 'hundred-doses',
                title: '100 Logged Doses',
                detail: 'Long-term tracking milestone',
                completed: stats.totalLogsTaken >= 100,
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
            const nextUsername = editedUsername.trim() || userName
            const nextNickname = editedNickname.trim() || userNickname || nextUsername || 'Account'
            const nextBio = editedBio.trim()

            if (!nextUsername) {
                setProfileError('Please enter a username before saving.')
                setIsSaving(false)
                return
            }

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
            showToast('Profile saved')
            void syncUserStatsToProfileAndLeaderboard(supabase, userId, {
                xp: stats.xp,
                streak: stats.currentStreak,
                displayName: nextNickname,
            })
        } catch (e) {
            console.error('Failed to update profile settings:', e)
            setProfileError('Could not save profile changes. Please try again.')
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
            showToast('Cover image updated')
        }
        reader.readAsDataURL(file)
        e.target.value = ''
    }

    const handleCycleCover = () => {
        setCustomCoverUrl(null)
        safeLocalStorageRemove('suppsync-custom-cover')
        const idx = COVER_THEMES.findIndex((t) => t.id === activeTheme.id)
        const nextTheme = COVER_THEMES[(idx + 1) % COVER_THEMES.length]
        setActiveTheme(nextTheme)
        safeLocalStorageSet('suppsync-cover-theme', nextTheme.id)
        showToast(`Theme switched to ${nextTheme.name}`)
    }

    const handleResetCover = () => {
        setCustomCoverUrl(null)
        safeLocalStorageRemove('suppsync-custom-cover')
        const seededTheme = COVER_THEMES[userSeed % COVER_THEMES.length]
        setActiveTheme(seededTheme)
        safeLocalStorageSet('suppsync-cover-theme', seededTheme.id)
        showToast('Cover theme reset')
    }

    const exportWrappedImage = async () => {
        const node = wrappedRef.current
        if (!node) return
        setIsExporting(true)
        try {
            const dataUrl = await toPng(node, {
                width: 1080,
                height: 1920,
                pixelRatio: 1,
                cacheBust: true,
                style: { transform: 'scale(1)', left: '0', top: '0' },
            })
            const link = document.createElement('a')
            link.download = `SuppSync-Summary-${userName || 'profile'}.png`
            link.href = dataUrl
            link.click()
            showToast('Summary card downloaded')
        } catch (error) {
            console.error('Export failure:', error)
            showToast('Could not export summary card')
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
            link.download = `SuppSync-Card-${userName || 'profile'}.png`
            link.href = dataUrl
            link.click()
            showToast('Member card downloaded')
        } catch (error) {
            console.error('Export ID failure:', error)
            showToast('Could not export member card')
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
                showToast('Public profile URL copied')
                setTimeout(() => setCopiedUrl(false), 2000)
            }
        } catch {
            showToast('Could not copy URL')
        }
    }

    if (isLoading) {
        return (
            <Window strong>
                <PageContainer>
                    <LoadingSkeleton rows={4} />
                </PageContainer>
            </Window>
        )
    }

    if (loadError) {
        return (
            <Window strong>
                <PageContainer>
                    <ErrorState
                        title="Could not load profile"
                        message={loadError}
                        onRetry={() => void fetchStats()}
                    />
                </PageContainer>
            </Window>
        )
    }

    const publicUrl =
        isMounted && userName ? `${window.location.origin}/u/${encodeURIComponent(userName)}` : ''
    const safeInitial = (userNickname || userName || 'A').charAt(0).toUpperCase()
    const unlockedBadges = badges.filter((b) => b.unlocked)
    const memberCardTheme = STORY_THEME_SPECS[resolvedTheme] ?? STORY_THEME_SPECS.afternoon
    const biomarkerSublabel = `${stats.trackedMarkersCount} tracked ${
        stats.trackedMarkersCount === 1 ? 'marker' : 'markers'
    } · ${stats.biomarkerCount} ${stats.biomarkerCount === 1 ? 'entry' : 'entries'}`

    return (
        <Window strong>
            <PageContainer className="space-y-8 relative">
                <PageHeader
                    title="Profile"
                    subtitle="Your identity, consistency milestones, progress photos, and shareable summary."
                    badges={
                        <span className="hv-chip">
                            <Calendar className="w-3.5 h-3.5 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                            <span>Member since {memberSince}</span>
                        </span>
                    }
                />

                {profileError && (
                    <div
                        role="alert"
                        className="rounded-[22px] border border-[var(--hv-destructive-border)] bg-[var(--hv-destructive-bg)] px-4 py-3 text-xs font-medium text-[var(--hv-destructive-text)]"
                    >
                        {profileError}
                    </div>
                )}

                {/* Hero Cover & Readable Identity Card */}
                <SectionCard padding="none" className="overflow-hidden">
                    <div
                        style={{
                            background: `linear-gradient(to right, ${activeTheme.from}, ${activeTheme.via}, ${activeTheme.to})`,
                        }}
                        className="w-full h-36 sm:h-44 relative overflow-hidden"
                    >
                        {customCoverUrl && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                                src={customCoverUrl}
                                alt="Profile cover"
                                className="absolute inset-0 w-full h-full object-cover"
                            />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-[#1b1d19]/45 via-transparent to-transparent pointer-events-none" />

                        <div className="absolute top-3.5 right-3.5 flex items-center gap-2 bg-[var(--hv-glass-strong)] px-3.5 py-1.5 rounded-full border border-[var(--hv-border-strong)] z-20 text-xs font-semibold text-[var(--hv-text)]">
                            <button
                                type="button"
                                onClick={handleCycleCover}
                                className="hover:text-[var(--hv-accent-ink)] flex items-center gap-1 cursor-pointer transition-colors"
                            >
                                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                                <span>Theme</span>
                            </button>
                            <span className="w-px h-3 bg-[var(--hv-line)]" aria-hidden="true" />
                            <button
                                type="button"
                                onClick={() => coverUploadRef.current?.click()}
                                className="hover:text-[var(--hv-accent-ink)] flex items-center gap-1 cursor-pointer transition-colors"
                            >
                                <Camera className="w-3 h-3" aria-hidden="true" />
                                <span>Upload</span>
                            </button>
                            <span className="w-px h-3 bg-[var(--hv-line)]" aria-hidden="true" />
                            <button
                                type="button"
                                onClick={handleResetCover}
                                className="hover:text-[var(--hv-accent-ink)] cursor-pointer transition-colors"
                            >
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

                    {/* Identity sits on a solid semantic surface (>= 4.5:1 contrast, never over cover gradient) */}
                    <div className="px-5 sm:px-7 py-5 bg-[var(--hv-card)] border-t border-[var(--hv-line)] flex flex-col md:flex-row items-center md:items-end justify-between gap-6">
                        <div className="flex flex-col md:flex-row items-center md:items-end gap-4 md:gap-5">
                            <div className="relative -mt-12 w-22 h-22 rounded-full bg-[var(--hv-glass-strong)] flex items-center justify-center p-1.5 border border-[var(--hv-badge-border)] shadow-xl shrink-0 z-20">
                                <div
                                    className="w-full h-full rounded-full flex items-center justify-center text-3xl font-bold text-[#1d3a35]"
                                    style={{ background: 'var(--hv-grad)' }}
                                >
                                    {safeInitial}
                                </div>
                            </div>

                            <div className="text-center md:text-left space-y-1">
                                <div className="flex flex-col md:flex-row items-center md:items-baseline gap-1 md:gap-2.5">
                                    <h2 className="text-2xl font-bold text-[var(--hv-text)] tracking-tight">
                                        {userNickname}
                                    </h2>
                                    {userName ? (
                                        <span className="text-xs font-semibold text-[var(--hv-accent-ink)]">
                                            @{userName}
                                        </span>
                                    ) : null}
                                </div>
                                <p className="text-xs text-[var(--hv-mute)] max-w-md leading-relaxed">
                                    {bio}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-4 bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] px-4 py-3 rounded-[22px] shrink-0">
                            <div className="text-center px-2">
                                <span className="text-[11px] text-[var(--hv-mute)] block">7d Adherence</span>
                                <span className="text-lg font-bold text-[var(--hv-text)] tabular-nums">
                                    {stats.adherencePct !== null ? `${stats.adherencePct}%` : '—'}
                                </span>
                            </div>
                            <div className="w-px h-7 bg-[var(--hv-line)]" aria-hidden="true" />
                            <div className="text-center px-2">
                                <span className="text-[11px] text-[var(--hv-mute)] block">Streak</span>
                                <span className="text-lg font-bold text-[var(--hv-accent-warm)] flex items-center justify-center gap-1 tabular-nums">
                                    <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                                    {stats.currentStreak}d
                                </span>
                            </div>
                            <div className="w-px h-7 bg-[var(--hv-line)]" aria-hidden="true" />
                            <div className="text-center px-2">
                                <span className="text-[11px] text-[var(--hv-mute)] block">Level</span>
                                <span className="text-lg font-bold text-[var(--hv-accent-ink)] tabular-nums">
                                    {stats.level}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Inline Quick Actions Strip */}
                    <div className="px-5 sm:px-7 py-3.5 border-t border-[var(--hv-line)] bg-[var(--hv-card)] flex flex-wrap items-center justify-center md:justify-end gap-2.5">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setShowWrappedModal(true)}
                        >
                            <Share2 className="w-3.5 h-3.5 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                            <span>Summary</span>
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setShowQrModal(true)}
                        >
                            <QrCode className="w-3.5 h-3.5 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                            <span>QR Code</span>
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setShowIdCardModal(true)}
                        >
                            <FileText className="w-3.5 h-3.5 text-[var(--hv-accent-warm)]" aria-hidden="true" />
                            <span>Member Card</span>
                        </Button>
                        <Button asChild size="sm">
                            <Link href="/settings">
                                <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Settings</span>
                            </Link>
                        </Button>
                    </div>
                </SectionCard>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                    {/* Main Column */}
                    <div className="lg:col-span-2 space-y-6 min-w-0">
                        {/* Real Performance Summary */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                            <StatTile label="Doses Logged" value={stats.totalLogsTaken} />
                            <StatTile label="Active Days" value={stats.daysActive} tone="teal" />
                            <StatTile label="Supplements" value={stats.supplementCount} tone="ember" />
                            <StatTile
                                label="Lab Entries"
                                value={stats.biomarkerCount}
                                sublabel={biomarkerSublabel}
                            />
                        </div>

                        {/* Single Unified Milestones Section */}
                        <SectionCard
                            title="Milestones"
                            subtitle="Earned badges, active progress, and key tracking checkpoints."
                            icon={<Trophy className="w-4 h-4" />}
                            action={
                                <span className="hv-chip">
                                    {unlockedCount}/{badges.length} Unlocked
                                </span>
                            }
                        >
                            <div className="space-y-6">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                                    {badges.map((badge) => {
                                        const pct = Math.min(
                                            100,
                                            Math.round((badge.currentValue / badge.requirement) * 100)
                                        )
                                        return (
                                            <div
                                                key={badge.id}
                                                className={cn(
                                                    'p-4 rounded-[22px] border flex flex-col justify-between min-h-[135px]',
                                                    badge.unlocked
                                                        ? 'bg-[var(--hv-badge-bg)] border-[var(--hv-badge-border)]'
                                                        : 'bg-[var(--hv-card)] border-[var(--hv-line)]'
                                                )}
                                            >
                                                <div className="space-y-2">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span
                                                            className={cn(
                                                                'text-[11px] font-semibold px-2.5 py-0.5 rounded-full',
                                                                badge.unlocked
                                                                    ? 'bg-[image:var(--hv-grad)] text-[#1d3a35]'
                                                                    : 'bg-[var(--hv-pill-bg)] text-[var(--hv-mute)]'
                                                            )}
                                                        >
                                                            {badge.rarity}
                                                        </span>
                                                        <span className="text-[11px] font-medium text-[var(--hv-mute)]">
                                                            {badge.unlocked ? 'Unlocked' : `${pct}%`}
                                                        </span>
                                                    </div>

                                                    <p className="text-sm font-semibold text-[var(--hv-text)] leading-tight">
                                                        {badge.name}
                                                    </p>
                                                    <p className="text-xs text-[var(--hv-mute)] leading-normal">
                                                        {badge.description}
                                                    </p>
                                                </div>

                                                {!badge.unlocked && (
                                                    <div className="w-full bg-[var(--hv-track)] h-1.5 rounded-full overflow-hidden mt-3">
                                                        <div
                                                            className="h-full rounded-full"
                                                            style={{
                                                                width: `${pct}%`,
                                                                background: 'var(--hv-grad)',
                                                            }}
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                        )
                                    })}
                                </div>

                                <div className="pt-5 border-t border-[var(--hv-line)] space-y-3">
                                    <h3 className="text-sm font-semibold text-[var(--hv-text)]">
                                        Journey Checkpoints
                                    </h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                        {journeyCheckpoints.map((item) => (
                                            <div
                                                key={item.id}
                                                className="p-3.5 rounded-[20px] bg-[var(--hv-card)] border border-[var(--hv-line)] flex items-start gap-3"
                                            >
                                                <span
                                                    aria-hidden="true"
                                                    className={cn(
                                                        'w-5 h-5 rounded-full mt-0.5 shrink-0 flex items-center justify-center border',
                                                        item.completed
                                                            ? 'bg-[#3cc4b4] border-[#7ee8d0] text-[#1d3a35]'
                                                            : 'bg-[var(--hv-pill-bg)] border-[var(--hv-pill-border)] text-[var(--hv-mute)]'
                                                    )}
                                                >
                                                    {item.completed ? (
                                                        <Check className="w-3 h-3 stroke-[3px]" />
                                                    ) : null}
                                                </span>
                                                <div className="min-w-0">
                                                    <span className="font-semibold text-[var(--hv-text)] block">
                                                        {item.title}
                                                    </span>
                                                    <p className="text-xs text-[var(--hv-mute)] mt-0.5">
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
                                    <h3 className="text-[17.5px] font-semibold text-[var(--hv-text)]">
                                        Shareable Summary Card
                                    </h3>
                                    <p className="text-xs text-[var(--hv-mute)] max-w-sm leading-relaxed">
                                        Export a 1080×1920 SuppSync story card showing your adherence ring, streak, logged doses, and unlocked milestones.
                                    </p>
                                </div>
                                <Button
                                    type="button"
                                    variant="mint"
                                    onClick={() => setShowWrappedModal(true)}
                                    className="shrink-0"
                                >
                                    <span>Create summary card</span>
                                    <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </Button>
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
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setIsEditing(true)}
                                    >
                                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Edit</span>
                                    </Button>
                                ) : (
                                    <div className="flex items-center gap-2">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="mint"
                                            onClick={handleSaveProfile}
                                            disabled={isSaving}
                                        >
                                            <Save className="w-3.5 h-3.5" aria-hidden="true" />
                                            <span>{isSaving ? 'Saving...' : 'Save profile'}</span>
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => {
                                                setIsEditing(false)
                                                setProfileError(null)
                                                setEditedUsername(userName)
                                                setEditedNickname(userNickname)
                                                setEditedBio(bio)
                                            }}
                                        >
                                            Cancel
                                        </Button>
                                    </div>
                                )
                            }
                        >
                            {isEditing ? (
                                <div className="space-y-3.5">
                                    <div className="space-y-1.5">
                                        <label
                                            htmlFor="profile-display-name"
                                            className="text-xs text-[var(--hv-mute)] font-medium block"
                                        >
                                            Display Name
                                        </label>
                                        <Input
                                            id="profile-display-name"
                                            type="text"
                                            value={editedNickname}
                                            onChange={(e) => setEditedNickname(e.target.value)}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label
                                            htmlFor="profile-username"
                                            className="text-xs text-[var(--hv-mute)] font-medium block"
                                        >
                                            Username
                                        </label>
                                        <Input
                                            id="profile-username"
                                            type="text"
                                            value={editedUsername}
                                            onChange={(e) => setEditedUsername(e.target.value)}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label
                                            htmlFor="profile-bio"
                                            className="text-xs text-[var(--hv-mute)] font-medium block"
                                        >
                                            Bio
                                        </label>
                                        <textarea
                                            id="profile-bio"
                                            value={editedBio}
                                            onChange={(e) => setEditedBio(e.target.value)}
                                            className="w-full rounded-[22px] border border-[var(--hv-input-border)] bg-[var(--hv-input-bg)] p-3.5 text-sm text-[var(--hv-text)] placeholder:text-[var(--hv-mute)] focus:outline-none focus-visible:border-[var(--hv-ring)] focus-visible:ring-[3px] focus-visible:ring-[var(--hv-ring)]/40 min-h-[76px]"
                                        />
                                    </div>
                                </div>
                            ) : (
                                <div className="text-xs text-[var(--hv-mute)] space-y-2.5">
                                    <div>
                                        <span className="text-[var(--hv-mute)]">Name:</span>{' '}
                                        <strong className="text-[var(--hv-text)] font-semibold">{userNickname}</strong>
                                    </div>
                                    <div>
                                        <span className="text-[var(--hv-mute)]">Username:</span>{' '}
                                        <strong className="text-[var(--hv-accent-ink)] font-semibold">
                                            {userName ? `@${userName}` : 'Not set'}
                                        </strong>
                                    </div>
                                    <div>
                                        <span className="text-[var(--hv-mute)]">Bio:</span>{' '}
                                        <strong className="text-[var(--hv-text)] font-medium">{bio}</strong>
                                    </div>
                                </div>
                            )}
                        </SectionCard>

                        <SectionCard>
                            <ProgressPhotos />
                        </SectionCard>
                    </div>
                </div>
            </PageContainer>

            {isMounted &&
                createPortal(
                    <>
                        {/* Summary Story Export Modal */}
                        {showWrappedModal && (
                            <div
                                role="dialog"
                                aria-modal="true"
                                aria-label="Shareable summary card preview"
                                className="fixed inset-0 bg-[var(--hv-overlay)] flex items-center justify-center p-4 z-[9999] overflow-y-auto"
                            >
                                <div className="hv-glass hv-strong rounded-[28px] border border-[var(--hv-glass-border)] p-6 max-w-4xl w-full flex flex-col md:flex-row gap-6 relative text-[var(--hv-text)]">
                                    <button
                                        type="button"
                                        onClick={() => setShowWrappedModal(false)}
                                        aria-label="Close summary card preview"
                                        className="absolute top-4 right-4 rounded-full p-1.5 text-[var(--hv-mute)] hover:bg-[var(--hv-pill-bg)] hover:text-[var(--hv-text)] cursor-pointer"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>

                                    <div className="flex-grow flex flex-col items-center">
                                        <h3 className="text-xs font-semibold text-[var(--hv-mute)] mb-4">
                                            Story Preview (1080×1920)
                                        </h3>

                                        <div className="border border-[var(--hv-line)] rounded-2xl overflow-hidden shadow-2xl relative w-[270px] h-[480px] bg-[var(--hv-card)]">
                                            <ShareSummaryCard
                                                ref={wrappedRef}
                                                theme={wrappedTemplate}
                                                displayName={userNickname}
                                                username={userName}
                                                bio={bio}
                                                memberSince={memberSince}
                                                level={stats.level}
                                                adherencePct={stats.adherencePct}
                                                currentStreak={stats.currentStreak}
                                                totalLogsTaken={stats.totalLogsTaken}
                                                supplementCount={stats.supplementCount}
                                                biomarkerCount={stats.biomarkerCount}
                                                trackedMarkersCount={stats.trackedMarkersCount}
                                                daysActive={stats.daysActive}
                                                unlockedBadges={unlockedBadges.map((b) => ({
                                                    id: b.id,
                                                    name: b.name,
                                                    rarity: b.rarity,
                                                }))}
                                                totalBadgesCount={badges.length}
                                                previewScale={0.25}
                                            />
                                        </div>
                                    </div>

                                    <div className="w-full md:w-[300px] flex flex-col justify-between space-y-6 pt-4 md:pt-0">
                                        <div className="space-y-4">
                                            <h3 className="text-base font-semibold text-[var(--hv-text)]">
                                                Export Settings
                                            </h3>
                                            <div className="space-y-2">
                                                <label
                                                    htmlFor="export-theme-select"
                                                    className="text-xs text-[var(--hv-mute)] font-medium block"
                                                >
                                                    Theme
                                                </label>
                                                <select
                                                    id="export-theme-select"
                                                    value={wrappedTemplate}
                                                    onChange={(e) =>
                                                        setWrappedTemplate(e.target.value as ResolvedTheme)
                                                    }
                                                    className="h-10 w-full rounded-[40px] border border-[var(--hv-input-border)] bg-[var(--hv-input-bg)] px-4 text-sm text-[var(--hv-text)] focus:outline-none focus-visible:border-[var(--hv-ring)]"
                                                >
                                                    {RESOLVED_THEMES.map((themeKey) => (
                                                        <option
                                                            key={themeKey}
                                                            value={themeKey}
                                                            className="bg-[var(--hv-glass-strong)] text-[var(--hv-text)]"
                                                        >
                                                            {STORY_THEME_SPECS[themeKey].label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>

                                        <div className="space-y-3 pt-6 border-t border-[var(--hv-line)]">
                                            <Button
                                                type="button"
                                                variant="mint"
                                                disabled={isExporting}
                                                onClick={exportWrappedImage}
                                                className="w-full h-11"
                                            >
                                                <Download className="w-4 h-4" aria-hidden="true" />
                                                <span>{isExporting ? 'Generating...' : 'Download PNG'}</span>
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() => setShowWrappedModal(false)}
                                                className="w-full h-11"
                                            >
                                                Close
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* QR Profile Modal */}
                        {showQrModal && (
                            <div
                                role="dialog"
                                aria-modal="true"
                                aria-label="Public profile QR code"
                                className="fixed inset-0 bg-[var(--hv-overlay)] flex items-center justify-center p-4 z-[9999]"
                            >
                                <div className="hv-glass hv-strong rounded-[28px] border border-[var(--hv-glass-border)] p-6 max-w-sm w-full space-y-6 text-center text-[var(--hv-text)]">
                                    <div className="space-y-4">
                                        <h3 className="text-sm font-semibold text-[var(--hv-mute)]">
                                            Public Profile QR
                                        </h3>

                                        <div className="bg-white p-3 rounded-[22px] w-48 h-48 mx-auto flex items-center justify-center shadow-md border border-[var(--hv-line)]">
                                            {qrPngUrl ? (
                                                /* eslint-disable-next-line @next/next/no-img-element */
                                                <img src={qrPngUrl} alt="Profile QR Code" className="w-full h-full" />
                                            ) : (
                                                <span className="text-xs text-[#1b1d19]">Generating QR...</span>
                                            )}
                                        </div>

                                        <div className="space-y-1">
                                            <h4 className="text-base font-bold text-[var(--hv-text)]">{userNickname}</h4>
                                            {userName ? (
                                                <span className="text-xs text-[var(--hv-accent-ink)] font-semibold">
                                                    @{userName}
                                                </span>
                                            ) : null}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2.5">
                                        <Button asChild variant="outline" size="sm" className="h-10">
                                            <a
                                                href={qrPngUrl || '#'}
                                                download={`SuppSync-QR-${userName || 'profile'}.png`}
                                            >
                                                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                                                <span>Download</span>
                                            </a>
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="mint"
                                            size="sm"
                                            onClick={handleCopyPublicUrl}
                                            className="h-10"
                                        >
                                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                            <span>{copiedUrl ? 'Copied' : 'Copy URL'}</span>
                                        </Button>
                                    </div>

                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setShowQrModal(false)}
                                        className="w-full h-10"
                                    >
                                        Close
                                    </Button>
                                </div>
                            </div>
                        )}

                        {/* Member Card Modal */}
                        {showIdCardModal && (
                            <div
                                role="dialog"
                                aria-modal="true"
                                aria-label="Shareable member card"
                                className="fixed inset-0 bg-[var(--hv-overlay)] flex items-center justify-center p-4 z-[9999]"
                            >
                                <div className="hv-glass hv-strong rounded-[28px] border border-[var(--hv-glass-border)] p-6 max-w-sm w-full space-y-6 text-center text-[var(--hv-text)]">
                                    <div
                                        ref={idCardRef}
                                        style={{
                                            background: memberCardTheme.background,
                                            borderColor: memberCardTheme.cardBorder,
                                            color: memberCardTheme.text,
                                        }}
                                        className="w-[300px] sm:w-[320px] h-[440px] sm:h-[460px] border rounded-[28px] p-6 flex flex-col justify-between text-left relative overflow-hidden shadow-2xl mx-auto"
                                    >
                                        <div className="space-y-4">
                                            <div
                                                className="flex items-center space-x-2.5 pb-3"
                                                style={{ borderBottom: `1px solid ${memberCardTheme.divider}` }}
                                            >
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img
                                                    src="/assets/suppsync-app-icon.png"
                                                    alt="SuppSync"
                                                    loading="eager"
                                                    decoding="sync"
                                                    className="w-7 h-7 rounded-lg object-cover"
                                                />
                                                <div>
                                                    <span
                                                        className="text-[11px] font-semibold block"
                                                        style={{ color: memberCardTheme.mute }}
                                                    >
                                                        SuppSync
                                                    </span>
                                                    <span
                                                        className="text-xs font-bold"
                                                        style={{ color: memberCardTheme.text }}
                                                    >
                                                        Member Card
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="flex items-center space-x-4">
                                                <div
                                                    className="w-14 h-14 rounded-full border flex items-center justify-center text-xl font-bold text-[#1d3a35] shrink-0"
                                                    style={{
                                                        background:
                                                            'linear-gradient(135deg, #e3fbb0 0%, #8ef0d6 45%, #3cc4b4 100%)',
                                                        borderColor: memberCardTheme.avatarRing,
                                                    }}
                                                >
                                                    {safeInitial}
                                                </div>
                                                <div className="min-w-0">
                                                    {userName ? (
                                                        <span
                                                            className="text-xs block truncate font-semibold"
                                                            style={{ color: memberCardTheme.accentInk }}
                                                        >
                                                            @{userName}
                                                        </span>
                                                    ) : null}
                                                    <h4
                                                        className="text-base font-bold leading-none mt-1 truncate"
                                                        style={{ color: memberCardTheme.text }}
                                                    >
                                                        {userNickname}
                                                    </h4>
                                                </div>
                                            </div>
                                        </div>

                                        <div
                                            className="space-y-2.5 pt-4 text-xs"
                                            style={{ borderTop: `1px solid ${memberCardTheme.divider}` }}
                                        >
                                            <div
                                                className="flex justify-between pb-1"
                                                style={{ borderBottom: `1px solid ${memberCardTheme.divider}` }}
                                            >
                                                <span style={{ color: memberCardTheme.mute }}>Level</span>
                                                <span
                                                    className="font-semibold"
                                                    style={{ color: memberCardTheme.accentInk }}
                                                >
                                                    Level {stats.level}
                                                </span>
                                            </div>
                                            <div
                                                className="flex justify-between pb-1"
                                                style={{ borderBottom: `1px solid ${memberCardTheme.divider}` }}
                                            >
                                                <span style={{ color: memberCardTheme.mute }}>7-Day Adherence</span>
                                                <span
                                                    className="font-semibold tabular-nums"
                                                    style={{ color: memberCardTheme.text }}
                                                >
                                                    {stats.adherencePct !== null ? `${stats.adherencePct}%` : '—'}
                                                </span>
                                            </div>
                                            <div
                                                className="flex justify-between pb-1"
                                                style={{ borderBottom: `1px solid ${memberCardTheme.divider}` }}
                                            >
                                                <span style={{ color: memberCardTheme.mute }}>Streak</span>
                                                <span
                                                    className="font-semibold tabular-nums"
                                                    style={{ color: memberCardTheme.accentWarm }}
                                                >
                                                    {stats.currentStreak} Days
                                                </span>
                                            </div>
                                            <div
                                                className="flex justify-between pb-1"
                                                style={{ borderBottom: `1px solid ${memberCardTheme.divider}` }}
                                            >
                                                <span style={{ color: memberCardTheme.mute }}>Lab Entries</span>
                                                <span
                                                    className="font-semibold tabular-nums"
                                                    style={{ color: memberCardTheme.text }}
                                                >
                                                    {stats.biomarkerCount} ({stats.trackedMarkersCount} markers)
                                                </span>
                                            </div>
                                        </div>

                                        <div
                                            className="flex justify-between items-end pt-4"
                                            style={{ borderTop: `1px solid ${memberCardTheme.divider}` }}
                                        >
                                            <span
                                                className="text-[11px]"
                                                style={{ color: memberCardTheme.mute }}
                                            >
                                                Member since {memberSince}
                                            </span>
                                            {qrPngUrl && (
                                                /* eslint-disable-next-line @next/next/no-img-element */
                                                <img
                                                    src={qrPngUrl}
                                                    alt="Member QR Code"
                                                    className="w-12 h-12 bg-white p-0.5 rounded-lg"
                                                />
                                            )}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2.5">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => setShowIdCardModal(false)}
                                            className="h-10"
                                        >
                                            Close
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="mint"
                                            disabled={isExporting}
                                            onClick={exportIdCard}
                                            className="h-10"
                                        >
                                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                                            <span>{isExporting ? 'Saving...' : 'Download'}</span>
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </>,
                    document.body
                )}
        </Window>
    )
}
