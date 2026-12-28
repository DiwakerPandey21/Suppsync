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
} from 'lucide-react'
import { cn } from '@/lib/utils'
import Link from 'next/link'
import { createPortal } from 'react-dom'
import { ProgressPhotos } from '@/components/profile/progress-photos'
import QRCode from 'qrcode'
import { toPng } from 'html-to-image'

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
    daysActive: number
    xp: number
    level: number
    adherencePct: number | null
}

const COVER_THEMES = [
    { id: 'slate-indigo', name: 'Slate Indigo', from: '#0f172a', via: '#1e1b4b', to: '#090d16' },
    { id: 'deep-emerald', name: 'Emerald', from: '#022c22', via: '#064e3b', to: '#070b14' },
    { id: 'cobalt-blue', name: 'Cobalt', from: '#0c1938', via: '#172554', to: '#070b14' },
    { id: 'midnight-cyan', name: 'Cyan', from: '#083344', via: '#0f172a', to: '#070b14' },
    { id: 'carbon-dark', name: 'Carbon', from: '#09090b', via: '#18181b', to: '#09090b' },
    { id: 'amber-slate', name: 'Warm Slate', from: '#291507', via: '#0f172a', to: '#070b14' },
    { id: 'violet-slate', name: 'Violet', from: '#2e1065', via: '#0f172a', to: '#070b14' },
    { id: 'teal-night', name: 'Teal', from: '#042f2e', via: '#0f172a', to: '#070b14' },
]

const emptySubscribe = () => () => {}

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
        daysActive: 0,
        xp: 0,
        level: 1,
        adherencePct: null,
    })

    const [userId, setUserId] = useState<string | null>(null)
    const [userName, setUserName] = useState('')
    const [bio, setBio] = useState('Tracking daily supplements and training consistency.')
    const [userNickname, setUserNickname] = useState('')
    const [isLoading, setIsLoading] = useState(true)
    const [isSaving, setIsSaving] = useState(false)
    const [isEditing, setIsEditing] = useState(false)

    const [editedUsername, setEditedUsername] = useState('')
    const [editedNickname, setEditedNickname] = useState('')
    const [editedBio, setEditedBio] = useState('')

    const [activeTheme, setActiveTheme] = useState(COVER_THEMES[0])
    const [customCoverUrl, setCustomCoverUrl] = useState<string | null>(null)

    const [showWrappedModal, setShowWrappedModal] = useState(false)
    const [showQrModal, setShowQrModal] = useState(false)
    const [showIdCardModal, setShowIdCardModal] = useState(false)
    const [copiedUrl, setCopiedUrl] = useState(false)

    const [wrappedTemplate, setWrappedTemplate] = useState<'Dark' | 'Slate' | 'Emerald' | 'Cobalt'>('Dark')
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

                const { data: profile } = await supabase
                    .from('profiles')
                    .select('username, display_name, bio, xp, level, current_streak')
                    .eq('id', user.id)
                    .maybeSingle()

                const nameVal = profile?.username || user.email?.split('@')[0] || 'member'
                const nickVal = profile?.display_name || 'SuppSync Member'
                const bioVal = profile?.bio || 'Tracking daily supplements and training consistency.'

                setUserName(nameVal)
                setUserNickname(nickVal)
                setBio(bioVal)
                setEditedUsername(nameVal)
                setEditedNickname(nickVal)
                setEditedBio(bioVal)

                const [logsRes, suppRes, bioRes, allLogsRes] = await Promise.all([
                    supabase
                        .from('logs')
                        .select('id', { count: 'exact', head: true })
                        .eq('user_id', user.id)
                        .eq('status', 'taken'),
                    supabase
                        .from('supplements')
                        .select('id', { count: 'exact', head: true })
                        .eq('user_id', user.id),
                    supabase
                        .from('biomarkers')
                        .select('id', { count: 'exact', head: true })
                        .eq('user_id', user.id),
                    supabase.from('logs').select('log_date, status').eq('user_id', user.id),
                ])

                const allLogs = allLogsRes.data || []
                const uniqueDaysCount = new Set(
                    allLogs.filter((l) => l.status === 'taken').map((d) => d.log_date)
                ).size
                const totalAllLogs = allLogs.length
                const takenCount = logsRes.count || 0
                const adherencePct =
                    totalAllLogs > 0 ? Math.round((takenCount / totalAllLogs) * 100) : null

                const computedXp = profile?.xp || takenCount * 10
                const computedLevel = profile?.level || Math.max(1, Math.floor(computedXp / 100) + 1)
                const computedStreak = profile?.current_streak || 0

                setStats({
                    totalLogsTaken: takenCount,
                    currentStreak: computedStreak,
                    supplementCount: suppRes.count || 0,
                    biomarkerCount: bioRes.count || 0,
                    daysActive: uniqueDaysCount,
                    xp: computedXp,
                    level: computedLevel,
                    adherencePct,
                })

                const localTheme = localStorage.getItem('suppsync-cover-theme')
                if (localTheme) {
                    const match = COVER_THEMES.find((t) => t.id === localTheme)
                    if (match) setActiveTheme(match)
                } else {
                    const seed = user.id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)
                    setActiveTheme(COVER_THEMES[seed % COVER_THEMES.length])
                }

                const customCover = localStorage.getItem('suppsync-custom-cover')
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
        if (!userId || !userName) return
        const origin = typeof window !== 'undefined' ? window.location.origin : ''
        const targetUrl = `${origin}/u/${encodeURIComponent(userName)}`

        QRCode.toDataURL(targetUrl, {
            errorCorrectionLevel: 'H',
            margin: 2,
            width: 512,
            color: { dark: '#000000', light: '#ffffff' },
        }).then((url) => setQrPngUrl(url))
    }, [userId, userName])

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

    const unlockedCount = badges.filter((b) => b.unlocked).length

    const handleSaveProfile = async () => {
        if (!userId) return
        setIsSaving(true)
        try {
            const { error } = await supabase
                .from('profiles')
                .update({
                    username: editedUsername.trim(),
                    display_name: editedNickname.trim(),
                    bio: editedBio.trim(),
                })
                .eq('id', userId)

            if (!error) {
                setUserName(editedUsername.trim())
                setUserNickname(editedNickname.trim())
                setBio(editedBio.trim())
                setIsEditing(false)
            }
        } catch (e) {
            console.error('Failed to update profile settings:', e)
        } finally {
            setIsSaving(false)
        }
    }

    const handleCoverFile = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return
        const reader = new FileReader()
        reader.onload = (event) => {
            const dataUrl = event.target?.result as string
            setCustomCoverUrl(dataUrl)
            localStorage.setItem('suppsync-custom-cover', dataUrl)
        }
        reader.readAsDataURL(file)
    }

    const handleCycleCover = () => {
        setCustomCoverUrl(null)
        localStorage.removeItem('suppsync-custom-cover')
        const idx = COVER_THEMES.findIndex((t) => t.id === activeTheme.id)
        const nextTheme = COVER_THEMES[(idx + 1) % COVER_THEMES.length]
        setActiveTheme(nextTheme)
        localStorage.setItem('suppsync-cover-theme', nextTheme.id)
    }

    const handleResetCover = () => {
        setCustomCoverUrl(null)
        localStorage.removeItem('suppsync-custom-cover')
        const seededTheme = COVER_THEMES[userSeed % COVER_THEMES.length]
        setActiveTheme(seededTheme)
        localStorage.setItem('suppsync-cover-theme', seededTheme.id)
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
            link.download = `SuppSync-Summary-${userName}.png`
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
            link.download = `SuppSync-Card-${userName}.png`
            link.href = dataUrl
            link.click()
        } catch (error) {
            console.error('Export ID failure:', error)
        } finally {
            setIsExporting(false)
        }
    }

    if (isLoading) {
        return (
            <div className="w-full h-96 flex items-center justify-center">
                <div className="w-8 h-8 border-t-2 border-b-2 border-indigo-500 rounded-full animate-spin" />
            </div>
        )
    }

    const publicUrl =
        typeof window !== 'undefined' ? `${window.location.origin}/u/${encodeURIComponent(userName)}` : ''

    return (
        <div className="space-y-10 py-8 px-4 max-w-6xl mx-auto relative pb-32">
            {/* Hero Cover */}
            <div className="relative rounded-3xl overflow-hidden border border-white/[0.08] bg-[#0f172a] shadow-2xl">
                <div
                    style={{
                        background: `linear-gradient(to right, ${activeTheme.from}, ${activeTheme.via}, ${activeTheme.to})`,
                    }}
                    className="w-full h-48 relative overflow-hidden"
                >
                    {customCoverUrl && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={customCoverUrl} alt="Profile cover" className="absolute inset-0 w-full h-full object-cover" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0f172a] via-transparent to-transparent pointer-events-none" />

                    <div className="absolute top-4 right-4 flex items-center space-x-2 bg-black/50 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/[0.1] z-30 text-xs font-medium text-slate-300">
                        <button
                            onClick={handleCycleCover}
                            className="hover:text-white flex items-center space-x-1 cursor-pointer"
                        >
                            <RefreshCw className="w-3 h-3" />
                            <span>Theme</span>
                        </button>
                        <div className="w-[1px] h-3 bg-white/[0.15]" />
                        <button
                            onClick={() => coverUploadRef.current?.click()}
                            className="hover:text-white flex items-center space-x-1 cursor-pointer"
                        >
                            <Camera className="w-3 h-3" />
                            <span>Upload</span>
                        </button>
                        <div className="w-[1px] h-3 bg-white/[0.15]" />
                        <button onClick={handleResetCover} className="hover:text-white cursor-pointer">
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

                {/* Profile Identity */}
                <div className="px-8 pb-8 pt-0 relative flex flex-col md:flex-row items-center md:items-end justify-between gap-6 -mt-14">
                    <div className="flex flex-col md:flex-row items-center md:items-end space-y-4 md:space-y-0 md:space-x-6">
                        <div className="relative w-24 h-24 rounded-full bg-slate-950 flex items-center justify-center p-1.5 border border-white/[0.1] shadow-2xl shrink-0 z-20">
                            <div className="w-full h-full rounded-full bg-slate-900 flex items-center justify-center text-3xl font-bold text-white">
                                {userName.charAt(0).toUpperCase()}
                            </div>
                        </div>

                        <div className="text-center md:text-left space-y-1.5 relative z-20">
                            <div className="flex flex-col md:flex-row items-center md:items-center md:space-x-3">
                                <h1 className="text-2xl font-bold text-white tracking-tight">{userNickname}</h1>
                                <span className="text-xs text-slate-400">@{userName}</span>
                                <Link
                                    href="/settings"
                                    className="p-1.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] rounded-xl text-slate-400 hover:text-white transition-colors mt-2 md:mt-0"
                                    title="Account Settings"
                                >
                                    <Settings className="w-3.5 h-3.5" />
                                </Link>
                            </div>

                            <p className="text-xs text-slate-400 max-w-md">{bio}</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-4 bg-slate-900/70 border border-white/[0.08] px-4 py-3 rounded-2xl relative z-20">
                        <div className="text-center px-2">
                            <span className="text-[11px] text-slate-400 block">Adherence</span>
                            <span className="text-lg font-bold text-white">
                                {stats.adherencePct !== null ? `${stats.adherencePct}%` : '—'}
                            </span>
                        </div>
                        <div className="w-[1px] h-6 bg-white/[0.08]" />
                        <div className="text-center px-2">
                            <span className="text-[11px] text-slate-400 block">Streak</span>
                            <span className="text-lg font-bold text-amber-400 flex items-center justify-center">
                                <Flame className="w-3.5 h-3.5 mr-0.5" />
                                {stats.currentStreak}d
                            </span>
                        </div>
                        <div className="w-[1px] h-6 bg-white/[0.08]" />
                        <div className="text-center px-2">
                            <span className="text-[11px] text-slate-400 block">Level</span>
                            <span className="text-lg font-bold text-blue-400">{stats.level}</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                {/* Main Column */}
                <div className="lg:col-span-2 space-y-8">
                    {/* Real Performance Summary */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                        <div className="p-4 bg-[#0f172a] border border-white/[0.08] rounded-2xl">
                            <span className="text-xs text-slate-400 block">Doses Logged</span>
                            <span className="text-2xl font-bold text-white mt-1 block">{stats.totalLogsTaken}</span>
                        </div>
                        <div className="p-4 bg-[#0f172a] border border-white/[0.08] rounded-2xl">
                            <span className="text-xs text-slate-400 block">Active Days</span>
                            <span className="text-2xl font-bold text-emerald-400 mt-1 block">{stats.daysActive}</span>
                        </div>
                        <div className="p-4 bg-[#0f172a] border border-white/[0.08] rounded-2xl">
                            <span className="text-xs text-slate-400 block">Supplements</span>
                            <span className="text-2xl font-bold text-blue-400 mt-1 block">{stats.supplementCount}</span>
                        </div>
                        <div className="p-4 bg-[#0f172a] border border-white/[0.08] rounded-2xl">
                            <span className="text-xs text-slate-400 block">Biomarkers</span>
                            <span className="text-2xl font-bold text-purple-400 mt-1 block">{stats.biomarkerCount}</span>
                        </div>
                    </div>

                    {/* Milestones */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between px-1">
                            <h2 className="text-sm font-semibold text-white">Milestones</h2>
                            <span className="text-xs text-slate-400">
                                {unlockedCount}/{badges.length} Unlocked
                            </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                            {badges.map((badge) => (
                                <div
                                    key={badge.id}
                                    className={cn(
                                        'p-4 rounded-2xl border transition-colors flex flex-col justify-between min-h-[135px]',
                                        badge.unlocked
                                            ? 'bg-[#0f172a] border-white/[0.08]'
                                            : 'bg-slate-950/50 border-white/[0.04] opacity-50'
                                    )}
                                >
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <span
                                                className={cn(
                                                    'text-[10px] font-semibold px-2 py-0.5 rounded',
                                                    badge.rarity === 'Legendary'
                                                        ? 'text-amber-400 bg-amber-500/10'
                                                        : badge.rarity === 'Epic'
                                                        ? 'text-purple-400 bg-purple-500/10'
                                                        : badge.rarity === 'Rare'
                                                        ? 'text-cyan-400 bg-cyan-500/10'
                                                        : 'text-slate-400 bg-white/5'
                                                )}
                                            >
                                                {badge.rarity}
                                            </span>
                                            <Trophy
                                                className={cn(
                                                    'w-3.5 h-3.5',
                                                    badge.unlocked
                                                        ? badge.rarity === 'Legendary'
                                                            ? 'text-amber-400'
                                                            : 'text-slate-300'
                                                        : 'text-slate-700'
                                                )}
                                            />
                                        </div>

                                        <p className="text-xs font-bold text-white leading-tight">{badge.name}</p>
                                        <p className="text-[11px] text-slate-400 leading-normal">{badge.description}</p>
                                    </div>

                                    {!badge.unlocked && (
                                        <div className="w-full bg-white/[0.04] h-1 rounded-full overflow-hidden mt-3">
                                            <div
                                                className="h-full bg-slate-500"
                                                style={{
                                                    width: `${Math.min(100, (badge.currentValue / badge.requirement) * 100)}%`,
                                                }}
                                            />
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Export Summary Card */}
                    <div className="p-6 bg-[#0f172a] border border-white/[0.08] rounded-2xl flex flex-col md:flex-row items-center justify-between gap-6">
                        <div className="space-y-1.5 text-center md:text-left">
                            <h3 className="text-lg font-bold text-white">Shareable Summary Card</h3>
                            <p className="text-xs text-slate-400 max-w-sm">
                                Export a 9:16 summary image showing your current streak, logged doses, and supplement count.
                            </p>
                        </div>
                        <button
                            onClick={() => setShowWrappedModal(true)}
                            className="bg-white hover:bg-slate-200 text-black px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center space-x-2 cursor-pointer shrink-0"
                        >
                            <span>Create Summary Card</span>
                            <Share2 className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>

                {/* Right Column */}
                <div className="space-y-6">
                    {/* Edit Profile */}
                    <div className="p-6 bg-[#0f172a] border border-white/[0.08] rounded-2xl space-y-4">
                        <div className="flex justify-between items-center">
                            <span className="text-xs font-semibold text-white">Profile Details</span>
                            {!isEditing ? (
                                <button
                                    onClick={() => setIsEditing(true)}
                                    className="text-xs font-medium text-blue-400 hover:underline flex items-center cursor-pointer"
                                >
                                    <Edit3 className="w-3.5 h-3.5 mr-1" /> Edit
                                </button>
                            ) : (
                                <div className="flex space-x-3">
                                    <button
                                        onClick={handleSaveProfile}
                                        disabled={isSaving}
                                        className="text-xs font-medium text-emerald-400 hover:underline flex items-center cursor-pointer"
                                    >
                                        <Save className="w-3 h-3 mr-1" /> {isSaving ? 'Saving...' : 'Save'}
                                    </button>
                                    <button
                                        onClick={() => {
                                            setIsEditing(false)
                                            setEditedUsername(userName)
                                            setEditedNickname(userNickname)
                                            setEditedBio(bio)
                                        }}
                                        className="text-xs font-medium text-red-400 hover:underline cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            )}
                        </div>

                        {isEditing ? (
                            <div className="space-y-3">
                                <div>
                                    <label className="text-[11px] text-slate-400 block mb-1">Display Name</label>
                                    <input
                                        type="text"
                                        value={editedNickname}
                                        onChange={(e) => setEditedNickname(e.target.value)}
                                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="text-[11px] text-slate-400 block mb-1">Username</label>
                                    <input
                                        type="text"
                                        value={editedUsername}
                                        onChange={(e) => setEditedUsername(e.target.value)}
                                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="text-[11px] text-slate-400 block mb-1">Bio</label>
                                    <textarea
                                        value={editedBio}
                                        onChange={(e) => setEditedBio(e.target.value)}
                                        className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-xs text-white focus:outline-none min-h-[60px]"
                                    />
                                </div>
                            </div>
                        ) : (
                            <div className="text-xs text-slate-400 space-y-2">
                                <div>
                                    Name: <strong className="text-white">{userNickname}</strong>
                                </div>
                                <div>
                                    Username: <strong className="text-white">@{userName}</strong>
                                </div>
                                <div>
                                    Bio: <strong className="text-white">{bio}</strong>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Journey Timeline */}
                    <div className="p-6 bg-[#0f172a] border border-white/[0.08] rounded-2xl space-y-4">
                        <span className="text-xs font-semibold text-white block">Milestones</span>

                        <div className="space-y-4 relative before:absolute before:inset-0 before:left-2 before:w-[1px] before:bg-white/[0.08] before:pointer-events-none pl-6 text-xs text-slate-400">
                            <div className="relative">
                                <div className="absolute -left-[22px] w-2.5 h-2.5 rounded-full bg-blue-500 border border-slate-950 mt-1" />
                                <div>
                                    <span className="font-semibold text-white block">Account Created</span>
                                    <p className="text-[11px] text-slate-500 mt-0.5">Joined SuppSync</p>
                                </div>
                            </div>

                            <div className="relative">
                                <div
                                    className={cn(
                                        'absolute -left-[22px] w-2.5 h-2.5 rounded-full border border-slate-950 mt-1',
                                        stats.totalLogsTaken >= 1 ? 'bg-indigo-500' : 'bg-slate-800'
                                    )}
                                />
                                <div>
                                    <span className="font-semibold text-white block">First Dose Logged</span>
                                    <p className="text-[11px] text-slate-500 mt-0.5">Started supplement tracking</p>
                                </div>
                            </div>

                            <div className="relative">
                                <div
                                    className={cn(
                                        'absolute -left-[22px] w-2.5 h-2.5 rounded-full border border-slate-950 mt-1',
                                        stats.totalLogsTaken >= 100 ? 'bg-purple-500' : 'bg-slate-800'
                                    )}
                                />
                                <div>
                                    <span className="font-semibold text-white block">100 Logged Doses</span>
                                    <p className="text-[11px] text-slate-500 mt-0.5">Long-term tracking milestone</p>
                                </div>
                            </div>

                            <div className="relative">
                                <div
                                    className={cn(
                                        'absolute -left-[22px] w-2.5 h-2.5 rounded-full border border-slate-950 mt-1',
                                        stats.biomarkerCount >= 1 ? 'bg-cyan-500' : 'bg-slate-800'
                                    )}
                                />
                                <div>
                                    <span className="font-semibold text-white block">First Lab Entry</span>
                                    <p className="text-[11px] text-slate-500 mt-0.5">Recorded bloodwork in Labs</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="p-6 bg-[#0f172a] border border-white/[0.08] rounded-2xl">
                        <ProgressPhotos />
                    </div>
                </div>
            </div>

            {/* Bottom Action Bar */}
            <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-slate-950/90 backdrop-blur-md border border-white/[0.1] px-4 py-2.5 rounded-2xl flex items-center space-x-3.5 shadow-2xl z-40">
                <button
                    onClick={() => setShowWrappedModal(true)}
                    className="text-xs font-medium text-slate-300 hover:text-white flex items-center space-x-1.5 cursor-pointer"
                >
                    <Share2 className="w-3.5 h-3.5 text-blue-400" />
                    <span>Summary</span>
                </button>
                <div className="w-[1px] h-4 bg-white/[0.1]" />
                <button
                    onClick={() => setShowQrModal(true)}
                    className="text-xs font-medium text-slate-300 hover:text-white flex items-center space-x-1.5 cursor-pointer"
                >
                    <QrCode className="w-3.5 h-3.5 text-purple-400" />
                    <span>QR</span>
                </button>
                <div className="w-[1px] h-4 bg-white/[0.1]" />
                <button
                    onClick={() => setShowIdCardModal(true)}
                    className="text-xs font-medium text-slate-300 hover:text-white flex items-center space-x-1.5 cursor-pointer"
                >
                    <FileText className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Card</span>
                </button>
                <div className="w-[1px] h-4 bg-white/[0.1]" />
                <Link
                    href="/settings"
                    className="text-xs font-medium text-slate-300 hover:text-white flex items-center space-x-1.5"
                >
                    <Settings className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Settings</span>
                </Link>
            </div>

            {isMounted &&
                createPortal(
                    <>
                        {/* Summary Story Export Modal */}
                        {showWrappedModal && (
                            <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 z-[9999] overflow-y-auto">
                                <div className="bg-[#0f172a] border border-white/[0.1] rounded-3xl p-6 max-w-4xl w-full flex flex-col md:flex-row gap-6 relative">
                                    <div className="flex-grow flex flex-col items-center">
                                        <h3 className="text-xs font-semibold text-slate-400 mb-4">
                                            Story Preview (1080x1920)
                                        </h3>

                                        <div className="border border-white/[0.08] rounded-2xl overflow-hidden shadow-2xl relative w-[270px] h-[480px] bg-slate-950">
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
                                                    wrappedTemplate === 'Dark'
                                                        ? 'from-[#070b14] via-[#0f172a] to-[#020617]'
                                                        : wrappedTemplate === 'Slate'
                                                        ? 'from-[#1e293b] via-[#0f172a] to-[#020617]'
                                                        : wrappedTemplate === 'Emerald'
                                                        ? 'from-[#022c22] via-[#0f172a] to-[#070b14]'
                                                        : 'from-[#172554] via-[#0f172a] to-[#070b14]'
                                                )}
                                            >
                                                <div className="space-y-12">
                                                    <div className="flex justify-between items-start">
                                                        <div className="flex items-center space-x-4">
                                                            <Activity className="w-8 h-8 text-blue-400" />
                                                            <span className="text-xl font-bold text-slate-300 uppercase tracking-widest">
                                                                SuppSync Summary
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center space-x-6">
                                                        <div className="w-24 h-24 rounded-full bg-slate-900 p-1 border-2 border-blue-500">
                                                            <div className="w-full h-full rounded-full flex items-center justify-center text-3xl font-bold text-white">
                                                                {userName.charAt(0).toUpperCase()}
                                                            </div>
                                                        </div>
                                                        <div className="space-y-1">
                                                            <h4 className="text-3xl font-bold text-white">{userNickname}</h4>
                                                            <p className="text-sm font-medium text-blue-400">@{userName}</p>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="space-y-8">
                                                    <div className="grid grid-cols-2 gap-8 pt-8 border-t border-white/[0.1]">
                                                        <div>
                                                            <span className="text-xs text-slate-400 uppercase block">
                                                                Adherence
                                                            </span>
                                                            <span className="text-3xl font-bold text-white">
                                                                {stats.adherencePct !== null
                                                                    ? `${stats.adherencePct}%`
                                                                    : '—'}
                                                            </span>
                                                        </div>
                                                        <div>
                                                            <span className="text-xs text-slate-400 uppercase block">
                                                                Streak
                                                            </span>
                                                            <span className="text-3xl font-bold text-amber-400">
                                                                {stats.currentStreak} Days
                                                            </span>
                                                        </div>
                                                        <div>
                                                            <span className="text-xs text-slate-400 uppercase block">
                                                                Supplements
                                                            </span>
                                                            <span className="text-3xl font-bold text-white">
                                                                {stats.supplementCount}
                                                            </span>
                                                        </div>
                                                        <div>
                                                            <span className="text-xs text-slate-400 uppercase block">
                                                                Doses Logged
                                                            </span>
                                                            <span className="text-3xl font-bold text-blue-400">
                                                                {stats.totalLogsTaken}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="pt-8 flex justify-between items-center border-t border-white/[0.1]">
                                                    <span className="text-xs text-slate-500">SuppSync</span>
                                                    <span className="text-xs text-slate-400">@{userName}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="w-full md:w-[300px] flex flex-col justify-between space-y-6">
                                        <div className="space-y-4">
                                            <h3 className="text-sm font-bold text-white">Export Settings</h3>
                                            <div className="space-y-2">
                                                <label className="text-xs text-slate-400 block">Theme</label>
                                                <select
                                                    value={wrappedTemplate}
                                                    onChange={(e) =>
                                                        setWrappedTemplate(
                                                            e.target.value as 'Dark' | 'Slate' | 'Emerald' | 'Cobalt'
                                                        )
                                                    }
                                                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none"
                                                >
                                                    {(['Dark', 'Slate', 'Emerald', 'Cobalt'] as const).map((t) => (
                                                        <option key={t} value={t}>
                                                            {t}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>

                                        <div className="space-y-3 pt-6 border-t border-white/[0.08]">
                                            <button
                                                disabled={isExporting}
                                                onClick={exportWrappedImage}
                                                className="w-full h-11 bg-white hover:bg-slate-200 text-black font-semibold text-xs rounded-xl flex items-center justify-center space-x-2 cursor-pointer"
                                            >
                                                <Download className="w-4 h-4" />
                                                <span>{isExporting ? 'Generating...' : 'Download PNG'}</span>
                                            </button>
                                            <button
                                                onClick={() => setShowWrappedModal(false)}
                                                className="w-full h-11 border border-white/[0.1] hover:bg-slate-800 text-white font-medium text-xs rounded-xl cursor-pointer"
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
                            <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 z-[9999]">
                                <div className="bg-[#0f172a] border border-white/[0.1] rounded-3xl p-6 max-w-sm w-full space-y-6 text-center">
                                    <div className="space-y-4">
                                        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                                            Public Profile QR
                                        </h3>

                                        <div className="bg-white p-3 rounded-2xl w-48 h-48 mx-auto flex items-center justify-center shadow-2xl relative">
                                            {qrPngUrl && (
                                                /* eslint-disable-next-line @next/next/no-img-element */
                                                <img src={qrPngUrl} alt="Profile QR Code" className="w-full h-full" />
                                            )}
                                        </div>

                                        <div className="space-y-1">
                                            <h4 className="text-sm font-bold text-white">{userNickname}</h4>
                                            <span className="text-xs text-blue-400">@{userName}</span>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2 text-xs font-medium">
                                        <a
                                            href={qrPngUrl}
                                            download={`SuppSync-QR-${userName}.png`}
                                            className="h-10 border border-white/[0.1] hover:bg-slate-800 text-white rounded-xl flex items-center justify-center space-x-2"
                                        >
                                            <Download className="w-3.5 h-3.5" />
                                            <span>Download</span>
                                        </a>
                                        <button
                                            onClick={() => {
                                                navigator.clipboard.writeText(publicUrl)
                                                setCopiedUrl(true)
                                                setTimeout(() => setCopiedUrl(false), 2000)
                                            }}
                                            className="h-10 bg-white hover:bg-slate-200 text-black rounded-xl flex items-center justify-center space-x-2 cursor-pointer"
                                        >
                                            <Copy className="w-3.5 h-3.5" />
                                            <span>{copiedUrl ? 'Copied' : 'Copy URL'}</span>
                                        </button>
                                    </div>

                                    <button
                                        onClick={() => setShowQrModal(false)}
                                        className="w-full h-10 border border-white/[0.1] hover:bg-slate-800 text-white text-xs font-medium rounded-xl cursor-pointer"
                                    >
                                        Close
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Member Card Modal */}
                        {showIdCardModal && (
                            <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 z-[9999]">
                                <div className="bg-[#0f172a] border border-white/[0.1] rounded-3xl p-6 max-w-sm w-full space-y-6 text-center">
                                    <div
                                        ref={idCardRef}
                                        className="w-[320px] h-[460px] bg-gradient-to-b from-[#111827] via-[#070b14] to-[#0f172a] border border-white/[0.1] rounded-3xl p-6 flex flex-col justify-between text-left relative overflow-hidden shadow-2xl mx-auto"
                                    >
                                        <div className="space-y-4">
                                            <div className="flex items-center space-x-2 border-b border-white/[0.08] pb-3">
                                                <Activity className="w-5 h-5 text-blue-400" />
                                                <div>
                                                    <span className="text-[11px] font-semibold text-slate-400 block">
                                                        SuppSync
                                                    </span>
                                                    <span className="text-xs font-bold text-white">Member Card</span>
                                                </div>
                                            </div>

                                            <div className="flex items-center space-x-4">
                                                <div className="w-14 h-14 rounded-full bg-slate-900 border border-white/[0.1] flex items-center justify-center text-xl font-bold text-white shrink-0">
                                                    {userName.charAt(0).toUpperCase()}
                                                </div>
                                                <div>
                                                    <span className="text-xs text-blue-400">@{userName}</span>
                                                    <h4 className="text-base font-bold text-white leading-none mt-1">
                                                        {userNickname}
                                                    </h4>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-2.5 pt-4 border-t border-white/[0.08] text-xs">
                                            <div className="flex justify-between border-b border-white/[0.05] pb-1">
                                                <span className="text-slate-400">Level</span>
                                                <span className="text-white font-semibold">Level {stats.level}</span>
                                            </div>
                                            <div className="flex justify-between border-b border-white/[0.05] pb-1">
                                                <span className="text-slate-400">Adherence</span>
                                                <span className="text-white font-semibold">
                                                    {stats.adherencePct !== null ? `${stats.adherencePct}%` : '—'}
                                                </span>
                                            </div>
                                            <div className="flex justify-between border-b border-white/[0.05] pb-1">
                                                <span className="text-slate-400">Streak</span>
                                                <span className="text-amber-400 font-semibold">
                                                    {stats.currentStreak} Days
                                                </span>
                                            </div>
                                            <div className="flex justify-between border-b border-white/[0.05] pb-1">
                                                <span className="text-slate-400">Biomarkers</span>
                                                <span className="text-white font-semibold">
                                                    {stats.biomarkerCount} Logged
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex justify-between items-end border-t border-white/[0.08] pt-4">
                                            <span className="text-[11px] text-slate-400">suppsync</span>
                                            {qrPngUrl && (
                                                /* eslint-disable-next-line @next/next/no-img-element */
                                                <img
                                                    src={qrPngUrl}
                                                    alt="Member QR Code"
                                                    className="w-12 h-12 bg-white p-0.5 rounded"
                                                />
                                            )}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                                        <button
                                            onClick={() => setShowIdCardModal(false)}
                                            className="h-10 border border-white/[0.1] hover:bg-slate-800 text-white rounded-xl cursor-pointer"
                                        >
                                            Close
                                        </button>
                                        <button
                                            onClick={exportIdCard}
                                            className="h-10 bg-white hover:bg-slate-200 text-black rounded-xl flex items-center justify-center space-x-1.5 cursor-pointer"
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
        </div>
    )
}
