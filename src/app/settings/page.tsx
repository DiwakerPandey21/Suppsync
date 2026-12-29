'use client'

import React, { useState, useEffect, useMemo, useRef, useCallback, useSyncExternalStore } from 'react'
import { createClient } from '@/utils/supabase/client'
import { useRouter } from 'next/navigation'
import {
    Settings,
    Search,
    User,
    Palette,
    Brain,
    Bell,
    Smartphone,
    Download,
    Upload,
    Lock,
    Shield,
    FlaskConical,
    RefreshCw,
    Activity,
    Wifi,
    Check,
    CheckCircle2,
    X,
    LogOut,
    Eye,
    EyeOff,
    Save,
    RefreshCcw,
    ShieldAlert,
    Target,
    Info,
    Heart,
    TrendingUp,
    Moon,
    Zap,
    Footprints,
    Droplets,
    Wrench,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import Link from 'next/link'
import { PageContainer } from '@/components/ui/page-container'
import { PageHeader } from '@/components/ui/page-header'
import { SectionCard } from '@/components/ui/section-card'
import { StatTile } from '@/components/ui/stat-tile'
import { EmptyState } from '@/components/ui/empty-state'
import { Button } from '@/components/ui/button'
import { ensureUserProfile, resolveProfileIdentity } from '@/lib/profile-helpers'
import { syncUserStatsToProfileAndLeaderboard } from '@/lib/stats-helpers'

import { getDeviceCatalog } from '@/lib/wearables/registry'
import {
    WearableDevice,
    ConnectionStatus,
    DeviceHealthState,
    SyncLogEntry,
} from '@/lib/wearables/types'
import {
    DemoDeviceSimulator,
    GenericBleAdapter,
    isWebBluetoothSupported,
} from '@/lib/wearables/adapters'

const ACCENT_COLORS = [
    { name: 'Wine', class: 'text-[#2D4B3A]', color: '#2D4B3A' },
    { name: 'Ember', class: 'text-[#7D2A1B]', color: '#9A3422' },
    { name: 'DeepEmber', class: 'text-[#7D2A1B]', color: '#7D2A1B' },
    { name: 'GlacierTeal', class: 'text-[#445642]', color: '#445642' },
    { name: 'BlushDeep', class: 'text-[#825130]', color: '#825130' },
]

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ''

const emptySubscribe = () => () => {}

function safeGetStorage(key: string): string | null {
    try {
        return localStorage.getItem(key)
    } catch {
        return null
    }
}

function safeSetStorage(key: string, value: string): boolean {
    try {
        localStorage.setItem(key, value)
        return true
    } catch {
        return false
    }
}

function safeRemoveStorage(key: string): boolean {
    try {
        localStorage.removeItem(key)
        return true
    } catch {
        return false
    }
}

function urlBase64ToUint8Array(base64String: string) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
    const rawData = window.atob(base64)
    const outputArray = new Uint8Array(rawData.length)
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i)
    }
    return outputArray
}

function makeLogId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID()
    }
    return `log-${Date.now()}`
}

export default function SettingsPage() {
    const [supabase] = useState(() => createClient())
    const router = useRouter()
    const isMounted = useSyncExternalStore(emptySubscribe, () => true, () => false)

    const [activeSection, setActiveSection] = useState('account')
    const [searchQuery, setSearchQuery] = useState('')
    const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'failed'>('saved')

    // Account details
    const [displayName, setDisplayName] = useState('')
    const [userName, setUserName] = useState('')
    const [userBio, setUserBio] = useState('')
    const [email, setEmail] = useState('')
    const [memberSince, setMemberSince] = useState('—')
    const [userId, setUserId] = useState<string | null>(null)
    const [showPassword, setShowPassword] = useState(false)
    const [newPassword, setNewPassword] = useState('')

    // Aesthetics
    const [accentColor, setAccentColor] = useState('Wine')
    const [fontScale, setFontScale] = useState(1.0)

    // Health & Biological Goals
    const [preferredGoal, setPreferredGoal] = useState('Strength & Recovery')
    const [targetSleepHours, setTargetSleepHours] = useState(8.0)
    const [targetWaterLiters, setTargetWaterLiters] = useState(3.0)
    const [systemUnits, setSystemUnits] = useState<'Metric' | 'Imperial'>('Metric')

    // AI Assistant Settings
    const [aiPersonality, setAiPersonality] = useState('Direct & Concise')
    const [aiDepth, setAiDepth] = useState('Intermediate')
    const [predictiveRecommendations, setPredictiveRecommendations] = useState(true)

    // Notifications
    const [isPushEnabled, setIsPushEnabled] = useState(false)
    const [isPushSupported, setIsPushSupported] = useState(false)
    const [supplementReminders, setSupplementReminders] = useState(true)
    const [quietHoursEnabled, setQuietHoursEnabled] = useState(true)

    // Privacy
    const [publicProfile, setPublicProfile] = useState(false)

    // Labs Preferences
    const [referenceRangeStyle, setReferenceRangeStyle] = useState<'Standard Clinical' | 'Optimal Range'>(
        'Optimal Range'
    )

    // Export & Feedback
    const [isExporting, setIsExporting] = useState<string | null>(null)
    const [toastMessage, setToastMessage] = useState<string | null>(null)
    const [isSigningOut, setIsSigningOut] = useState(false)
    const [dangerZoneAction, setDangerZoneAction] = useState<'reset' | 'clear_cache' | null>(null)

    const searchInputRef = useRef<HTMLInputElement>(null)

    // Wearables state
    const [activeDevices, setActiveDevices] = useState<WearableDevice[]>(() => getDeviceCatalog())
    const [marketplaceSearch, setMarketplaceSearch] = useState('')
    const [wearablesTab, setWearablesTab] = useState<'active' | 'marketplace' | 'metrics' | 'logs'>('active')
    const [syncLogs, setSyncLogs] = useState<SyncLogEntry[]>([])

    const triggerToast = useCallback((msg: string) => {
        setToastMessage(msg)
        setTimeout(() => setToastMessage(null), 3000)
    }, [])

    const checkPushSubscription = useCallback(async () => {
        try {
            const registration = await navigator.serviceWorker.ready
            const subscription = await registration.pushManager.getSubscription()
            setIsPushEnabled(!!subscription)
        } catch {
            // ignore unsupported SW state
        }
    }, [])

    useEffect(() => {
        if ('serviceWorker' in navigator && 'PushManager' in window) {
            setIsPushSupported(true)
            checkPushSubscription()
        }

        const fetchUser = async () => {
            try {
                const {
                    data: { user },
                } = await supabase.auth.getUser()
                if (!user) return

                setUserId(user.id)
                setEmail(user.email || '')

                const profile = await ensureUserProfile(supabase, user)
                const identity = resolveProfileIdentity(profile, user)

                setDisplayName(identity.displayName)
                setUserName(identity.username)
                setUserBio(identity.bio)
                setPublicProfile(Boolean(profile?.is_public))
                setMemberSince(identity.memberSince)
            } catch (err) {
                console.error('Failed to load user settings:', err)
            }
        }
        fetchUser()

        const cachedAccent = safeGetStorage('suppsync-accent-color')
        if (cachedAccent && ACCENT_COLORS.some((c) => c.name === cachedAccent)) {
            setAccentColor(cachedAccent)
        }
        const cachedFont = safeGetStorage('suppsync-font-scale')
        if (cachedFont) {
            const parsedFont = Number(cachedFont)
            if (Number.isFinite(parsedFont) && parsedFont >= 0.85 && parsedFont <= 1.15) {
                setFontScale(parsedFont)
            }
        }
    }, [supabase, checkPushSubscription])

    const persistLocalAppearance = useCallback((nextAccent: string, nextFont: number) => {
        setSaveStatus('saving')
        const ok1 = safeSetStorage('suppsync-accent-color', nextAccent)
        const ok2 = safeSetStorage('suppsync-font-scale', String(nextFont))
        setSaveStatus(ok1 && ok2 ? 'saved' : 'failed')
    }, [])

    const togglePush = async () => {
        if (isPushEnabled) {
            try {
                const registration = await navigator.serviceWorker.ready
                const subscription = await registration.pushManager.getSubscription()
                if (subscription) {
                    await subscription.unsubscribe()
                }
                if (userId) {
                    await supabase.from('push_subscriptions').delete().eq('user_id', userId)
                }
                setIsPushEnabled(false)
                triggerToast('Push reminders disabled.')
            } catch (err) {
                console.error(err)
            }
        } else {
            if (!VAPID_PUBLIC_KEY) {
                triggerToast('Push notification key is not configured.')
                return
            }
            try {
                const registration = await navigator.serviceWorker.register('/sw.js')
                await navigator.serviceWorker.ready
                const permission = await Notification.requestPermission()
                if (permission !== 'granted') {
                    triggerToast('Notification permission denied in browser.')
                    return
                }
                const subscription = await registration.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
                })
                const subJSON = subscription.toJSON()
                if (userId) {
                    await supabase.from('push_subscriptions').upsert(
                        {
                            user_id: userId,
                            endpoint: subJSON.endpoint,
                            p256dh: subJSON.keys?.p256dh || '',
                            auth: subJSON.keys?.auth || '',
                            device_type: navigator.userAgent.includes('Mobile') ? 'Mobile' : 'Desktop',
                            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
                        },
                        { onConflict: 'user_id' }
                    )
                }
                setIsPushEnabled(true)
                triggerToast('Push reminders enabled.')
            } catch (err) {
                console.error(err)
                triggerToast('Failed to enable push notifications.')
            }
        }
    }

    const handleCsvExport = async (type: 'logs' | 'biomarkers' | 'scores') => {
        setIsExporting(type)
        try {
            if (!userId) {
                triggerToast('Sign in to export your records.')
                return
            }
            let csvContent = ''
            const filename = `suppsync_${type}.csv`

            if (type === 'logs') {
                const { data } = await supabase
                    .from('logs')
                    .select('log_date, status, schedules(dosage_amount, dosage_unit, supplements(name))')
                    .eq('user_id', userId)
                    .order('log_date', { ascending: false })
                    .limit(500)

                const rows = (data || []) as Array<{
                    log_date: string
                    status: string
                    schedules:
                        | {
                              dosage_amount?: number
                              dosage_unit?: string
                              supplements?: { name?: string } | { name?: string }[] | null
                          }
                        | Array<{
                              dosage_amount?: number
                              dosage_unit?: string
                              supplements?: { name?: string } | { name?: string }[] | null
                          }>
                        | null
                }>

                csvContent =
                    'Date,Supplement,Dosage,Status\n' +
                    rows
                        .map((log) => {
                            const sched = Array.isArray(log.schedules) ? log.schedules[0] : log.schedules
                            const supp = sched?.supplements
                            const suppName = Array.isArray(supp) ? supp[0]?.name : supp?.name
                            return `${log.log_date},"${suppName || 'Unknown'}",${sched?.dosage_amount || ''}${sched?.dosage_unit || ''},${log.status}`
                        })
                        .join('\n')
            } else if (type === 'biomarkers') {
                const { data } = await supabase
                    .from('biomarkers')
                    .select('name, value, unit, record_date')
                    .eq('user_id', userId)
                    .order('record_date', { ascending: false })
                    .limit(500)

                const rows = (data || []) as Array<{
                    name: string
                    value: number
                    unit: string
                    record_date: string
                }>

                csvContent =
                    'Date,Marker,Value,Unit\n' +
                    rows.map((b) => `${b.record_date},"${b.name}",${b.value},${b.unit}`).join('\n')
            } else {
                const { data } = await supabase
                    .from('subjective_scores')
                    .select('record_date, energy_score, focus_score, sleep_score')
                    .eq('user_id', userId)
                    .order('record_date', { ascending: false })
                    .limit(500)

                const rows = (data || []) as Array<{
                    record_date: string
                    energy_score: number | null
                    focus_score: number | null
                    sleep_score: number | null
                }>

                csvContent =
                    'Date,Energy,Focus,Sleep\n' +
                    rows
                        .map(
                            (s) =>
                                `${s.record_date},${s.energy_score ?? ''},${s.focus_score ?? ''},${s.sleep_score ?? ''}`
                        )
                        .join('\n')
            }

            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
            const url = URL.createObjectURL(blob)
            const link = document.createElement('a')
            link.href = url
            link.download = filename
            link.click()
            URL.revokeObjectURL(url)
            triggerToast(`Exported ${type} CSV.`)
        } catch (err) {
            console.error(err)
            triggerToast('Export failed.')
        } finally {
            setIsExporting(null)
        }
    }

    const saveProfileData = async () => {
        if (!userId) return
        setSaveStatus('saving')
        try {
            const { error } = await supabase.from('profiles').upsert({
                id: userId,
                display_name: displayName,
                username: userName,
                bio: userBio,
                is_public: publicProfile,
            })
            if (error) throw error

            if (newPassword.trim().length >= 6) {
                const { error: pwErr } = await supabase.auth.updateUser({ password: newPassword.trim() })
                if (pwErr) throw pwErr
                setNewPassword('')
            }

            setSaveStatus('saved')
            triggerToast('Profile saved.')
            void syncUserStatsToProfileAndLeaderboard(supabase, userId, {
                displayName: displayName.trim() || userName.trim() || 'SuppSync Member',
            })
        } catch {
            setSaveStatus('failed')
            triggerToast('Could not save profile changes.')
        }
    }

    const triggerBackup = () => {
        const payload = {
            displayName,
            userName,
            userBio,
            accentColor,
            fontScale,
            preferredGoal,
            targetSleepHours,
            targetWaterLiters,
            systemUnits,
            aiPersonality,
            aiDepth,
            predictiveRecommendations,
            supplementReminders,
            quietHoursEnabled,
            referenceRangeStyle,
        }
        const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(payload, null, 2))
        const link = document.createElement('a')
        link.setAttribute('href', dataStr)
        link.setAttribute('download', `suppsync_settings_${userName || 'user'}.json`)
        link.click()
        triggerToast('Settings backup downloaded.')
    }

    const triggerRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return
        const reader = new FileReader()
        reader.onload = (event) => {
            try {
                const data = JSON.parse(event.target?.result as string)
                if (!data || typeof data !== 'object') {
                    triggerToast('Invalid JSON backup file.')
                    return
                }
                if (typeof data.displayName === 'string') setDisplayName(data.displayName)
                if (typeof data.userName === 'string') setUserName(data.userName)
                if (typeof data.userBio === 'string') setUserBio(data.userBio)
                if (typeof data.accentColor === 'string') setAccentColor(data.accentColor)
                if (typeof data.fontScale === 'number' && Number.isFinite(data.fontScale)) {
                    setFontScale(Math.min(1.15, Math.max(0.85, data.fontScale)))
                }
                if (typeof data.preferredGoal === 'string') setPreferredGoal(data.preferredGoal)
                if (typeof data.targetSleepHours === 'number' && Number.isFinite(data.targetSleepHours)) {
                    setTargetSleepHours(data.targetSleepHours)
                }
                if (typeof data.targetWaterLiters === 'number' && Number.isFinite(data.targetWaterLiters)) {
                    setTargetWaterLiters(data.targetWaterLiters)
                }
                if (data.systemUnits === 'Metric' || data.systemUnits === 'Imperial') {
                    setSystemUnits(data.systemUnits)
                }
                if (typeof data.aiPersonality === 'string') setAiPersonality(data.aiPersonality)
                if (typeof data.aiDepth === 'string') setAiDepth(data.aiDepth)
                triggerToast('Settings restored.')
            } catch {
                triggerToast('Invalid JSON backup file.')
            }
        }
        reader.readAsText(file)
    }

    const handleConnectDevice = async (device: WearableDevice) => {
        try {
            if (device.connectionType === 'BLE') {
                if (!isWebBluetoothSupported()) {
                    triggerToast('Web Bluetooth is not supported in this browser.')
                    return
                }
                const adapter = new GenericBleAdapter(device)
                const connected = await adapter.connect()
                setActiveDevices((prev) => prev.map((d) => (d.id === device.id ? connected : d)))
                setSyncLogs((logs) => [
                    {
                        id: makeLogId(),
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        deviceId: device.id,
                        deviceName: device.name,
                        eventType: 'Connected',
                        description: 'Connected via Web Bluetooth.',
                    },
                    ...logs,
                ])
                setWearablesTab('active')
                triggerToast(`${device.name} connected.`)
            } else if (device.connectionType === 'Simulator') {
                const adapter = new DemoDeviceSimulator(device)
                const connected = await adapter.connect()
                setActiveDevices((prev) => prev.map((d) => (d.id === device.id ? connected : d)))
                setSyncLogs((logs) => [
                    {
                        id: makeLogId(),
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        deviceId: device.id,
                        deviceName: device.name,
                        eventType: 'Connected',
                        description: 'Simulator device connected.',
                    },
                    ...logs,
                ])
                setWearablesTab('active')
                triggerToast(`${device.name} connected.`)
            } else {
                triggerToast(`${device.name} (${device.connectionType}) requires companion/OAuth credentials.`)
            }
        } catch (err: unknown) {
            triggerToast(err instanceof Error ? err.message : `Could not connect ${device.name}.`)
        }
    }

    const handleDeviceSync = async (device: WearableDevice) => {
        setActiveDevices((prev) =>
            prev.map((d) => (d.id === device.id ? { ...d, healthState: 'Updating' as DeviceHealthState } : d))
        )
        try {
            const adapter =
                device.connectionType === 'Simulator'
                    ? new DemoDeviceSimulator(device)
                    : new GenericBleAdapter(device)
            const synced = await adapter.sync()
            setActiveDevices((prev) => prev.map((d) => (d.id === device.id ? synced : d)))
            setSyncLogs((logs) => [
                {
                    id: makeLogId(),
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    deviceId: device.id,
                    deviceName: device.name,
                    eventType: 'Sync Success',
                    description: 'Manual sync completed.',
                },
                ...logs,
            ])
            triggerToast(`${device.name} synced.`)
        } catch (err: unknown) {
            setActiveDevices((prev) =>
                prev.map((d) => (d.id === device.id ? { ...d, healthState: 'Good' as DeviceHealthState } : d))
            )
            triggerToast(err instanceof Error ? err.message : `Sync unavailable for ${device.name}.`)
        }
    }

    const handleDeviceDisconnect = (device: WearableDevice) => {
        setActiveDevices((prev) =>
            prev.map((d) =>
                d.id === device.id
                    ? {
                          ...d,
                          connectionStatus: 'Disconnected' as ConnectionStatus,
                          healthState: 'Offline' as DeviceHealthState,
                      }
                    : d
            )
        )
        setSyncLogs((logs) => [
            {
                id: makeLogId(),
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                deviceId: device.id,
                deviceName: device.name,
                eventType: 'Disconnected',
                description: `${device.name} disconnected.`,
            },
            ...logs,
        ])
        triggerToast(`${device.name} disconnected.`)
    }

    const handleConfirmDangerAction = () => {
        if (dangerZoneAction === 'reset') {
            try {
                localStorage.clear()
            } catch {
                // ignore storage clear error
            }
            triggerToast('Local preferences reset.')
            setTimeout(() => window.location.reload(), 800)
        } else if (dangerZoneAction === 'clear_cache') {
            safeRemoveStorage('suppsync-accent-color')
            safeRemoveStorage('suppsync-font-scale')
            triggerToast('Local cache cleared.')
        }
        setDangerZoneAction(null)
    }

    const handleSignOut = async () => {
        setIsSigningOut(true)
        try {
            await supabase.auth.signOut()
            router.push('/login')
        } catch {
            router.push('/login')
        } finally {
            setIsSigningOut(false)
        }
    }

    const compiledMetrics = useMemo(() => {
        const metricsList = [
            { key: 'heartRate', label: 'Heart Rate', unit: 'BPM', icon: Heart },
            { key: 'hrv', label: 'HRV', unit: 'ms', icon: TrendingUp },
            { key: 'sleepHours', label: 'Sleep', unit: 'hrs', icon: Moon },
            { key: 'recoveryScore', label: 'Recovery', unit: '%', icon: Zap },
            { key: 'steps', label: 'Steps', unit: 'steps', icon: Footprints },
            { key: 'bloodOxygen', label: 'SpO2', unit: '%', icon: Droplets },
        ]

        const connected = activeDevices.filter((d) => d.connectionStatus === 'Connected')
        if (connected.length === 0) {
            return metricsList.map((m) => ({ ...m, value: '—', source: 'Not connected' }))
        }

        return metricsList.map((m) => {
            const provider = connected.find(
                (d) => d.metrics?.[m.key as keyof typeof d.metrics] !== undefined
            )
            if (!provider) {
                return { ...m, value: '—', source: 'None' }
            }
            const val = provider.metrics?.[m.key as keyof typeof provider.metrics]
            return { ...m, value: val ?? '—', source: provider.name }
        })
    }, [activeDevices])

    const filteredCatalog = useMemo(() => {
        return activeDevices.filter((d) => {
            return (
                d.name.toLowerCase().includes(marketplaceSearch.toLowerCase()) ||
                d.manufacturer.toLowerCase().includes(marketplaceSearch.toLowerCase())
            )
        })
    }, [activeDevices, marketplaceSearch])

    const CATEGORIES = useMemo(
        () => [
            {
                id: 'account',
                label: 'Account Profile',
                icon: User,
                desc: 'Display profile, username, email, and password',
                keywords: 'name username bio email password profile',
            },
            {
                id: 'security',
                label: 'Security & Session',
                icon: Lock,
                desc: 'Session status and sign out',
                keywords: 'session auth logout sign out',
            },
            {
                id: 'wearables',
                label: 'Connected Devices',
                icon: Smartphone,
                desc: 'Web Bluetooth and wearable catalog',
                keywords: 'bluetooth ble wearable watch ring sync',
            },
            {
                id: 'health-goals',
                label: 'Health & Goals',
                icon: Target,
                desc: 'Daily targets and measurement units',
                keywords: 'sleep water metric imperial units targets',
            },
            {
                id: 'ai-settings',
                label: 'Assistant Settings',
                icon: Brain,
                desc: 'Coaching tone, detail level, and timing hints',
                keywords: 'ai coach personality depth recommendations',
            },
            {
                id: 'notifications',
                label: 'Notifications',
                icon: Bell,
                desc: 'Push reminders and quiet hours',
                keywords: 'push alerts dose reminders quiet hours',
            },
            {
                id: 'privacy',
                label: 'Privacy',
                icon: Shield,
                desc: 'Public profile visibility',
                keywords: 'public profile url visibility',
            },
            {
                id: 'labs',
                label: 'Labs Preferences',
                icon: FlaskConical,
                desc: 'Reference range display style',
                keywords: 'clinical optimal reference ranges biomarkers',
            },
            {
                id: 'export',
                label: 'Export & Backup',
                icon: Download,
                desc: 'CSV exports and JSON preferences backup',
                keywords: 'csv json export download restore backup',
            },
            {
                id: 'personalization',
                label: 'Appearance',
                icon: Palette,
                desc: 'Accent palette and font scale',
                keywords: 'accent color font scale size theme',
            },
            {
                id: 'troubleshooting',
                label: 'Troubleshooting',
                icon: Wrench,
                desc: 'Reset local preferences and clear browser cache',
                keywords: 'reset local preferences clear cache storage troubleshooting',
            },
            {
                id: 'about',
                label: 'About SuppSync',
                icon: Info,
                desc: 'Legal policies and medical disclaimers',
                keywords: 'privacy terms disclaimer legal about',
            },
        ],
        []
    )

    const matchingCategories = useMemo(() => {
        const q = searchQuery.trim().toLowerCase()
        if (!q) return CATEGORIES
        return CATEGORIES.filter(
            (c) =>
                c.label.toLowerCase().includes(q) ||
                c.desc.toLowerCase().includes(q) ||
                c.keywords.toLowerCase().includes(q)
        )
    }, [CATEGORIES, searchQuery])

    const sectionsToRender = useMemo(() => {
        if (searchQuery.trim() !== '') {
            return matchingCategories.map((c) => c.id)
        }
        return [activeSection]
    }, [searchQuery, matchingCategories, activeSection])

    if (!isMounted) return null

    const accentClass = ACCENT_COLORS.find((c) => c.name === accentColor) || ACCENT_COLORS[0]
    const connectedDevices = activeDevices.filter((d) => d.connectionStatus === 'Connected')

    const renderSection = (sectionId: string) => {
        switch (sectionId) {
            case 'account':
                return (
                    <SectionCard
                        key="account"
                        title="Account Profile"
                        subtitle="Manage your display profile, username, and password."
                        icon={<User className="w-4 h-4 text-[#2D4B3A]" />}
                    >
                        <div className="space-y-5">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-xs text-[#4A5D4D] font-medium block">
                                        Display Name
                                    </label>
                                    <input
                                        type="text"
                                        value={displayName}
                                        onChange={(e) => setDisplayName(e.target.value)}
                                        className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] focus:border-[#9A3422] rounded-xl px-3.5 py-2 text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/30"
                                        placeholder="Display name"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs text-[#4A5D4D] font-medium block">
                                        Username
                                    </label>
                                    <input
                                        type="text"
                                        value={userName}
                                        onChange={(e) => setUserName(e.target.value)}
                                        className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] focus:border-[#9A3422] rounded-xl px-3.5 py-2 text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/30"
                                        placeholder="username"
                                    />
                                </div>

                                <div className="space-y-1.5 md:col-span-2">
                                    <label className="text-xs text-[#4A5D4D] font-medium block">Bio</label>
                                    <textarea
                                        value={userBio}
                                        onChange={(e) => setUserBio(e.target.value)}
                                        className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] focus:border-[#9A3422] rounded-xl p-3 text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/30 min-h-[70px]"
                                        placeholder="Training focus or goals..."
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs text-[#4A5D4D] font-medium block">
                                        Email Address
                                    </label>
                                    <input
                                        type="email"
                                        value={email}
                                        disabled
                                        className="w-full bg-[#EFE2D6]/70 border border-[rgba(45, 75, 58,0.35)] text-[#4A5D4D] rounded-xl px-3.5 py-2 text-xs cursor-not-allowed"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs text-[#4A5D4D] font-medium block">
                                        New Password (optional)
                                    </label>
                                    <div className="relative">
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            value={newPassword}
                                            onChange={(e) => setNewPassword(e.target.value)}
                                            className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] focus:border-[#9A3422] rounded-xl pl-3.5 pr-10 py-2 text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/30"
                                            placeholder="Minimum 6 characters"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4A5D4D] hover:text-[#2D4B3A] cursor-pointer"
                                            aria-label="Toggle password visibility"
                                        >
                                            {showPassword ? (
                                                <EyeOff className="w-4 h-4" />
                                            ) : (
                                                <Eye className="w-4 h-4" />
                                            )}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="flex justify-between items-center pt-3 border-t border-[#2D4B3A]/12 gap-3 flex-wrap">
                                <span className="text-xs text-[#4A5D4D]">Member since {memberSince}</span>
                                <button
                                    type="button"
                                    onClick={saveProfileData}
                                    className="bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] text-xs font-semibold px-4 py-2 rounded-xl flex items-center space-x-1.5 cursor-pointer"
                                >
                                    <Save className="w-3.5 h-3.5" />
                                    <span>Save Changes</span>
                                </button>
                            </div>
                        </div>
                    </SectionCard>
                )

            case 'security':
                return (
                    <SectionCard
                        key="security"
                        title="Security & Session"
                        subtitle="Manage your current browser authentication session."
                        icon={<Lock className="w-4 h-4 text-[#2D4B3A]" />}
                    >
                        <div className="p-4 bg-[#F6F1E5] border border-[#2D4B3A]/15 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="min-w-0">
                                <span className="text-xs font-semibold text-[#2D4B3A] block">
                                    Current Browser Session
                                </span>
                                <span className="text-xs text-[#4A5D4D] block mt-0.5 truncate">
                                    {email ? `Authenticated as ${email}` : 'Not currently signed in'}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={handleSignOut}
                                disabled={isSigningOut}
                                className="px-4 py-2 bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] rounded-xl text-xs font-semibold flex items-center space-x-1.5 cursor-pointer shrink-0 w-fit"
                            >
                                <LogOut className="w-3.5 h-3.5" />
                                <span>Sign Out</span>
                            </button>
                        </div>
                    </SectionCard>
                )

            case 'wearables':
                return (
                    <SectionCard
                        key="wearables"
                        title="Connected Devices & Wearables"
                        subtitle="Connect Web Bluetooth sensors or preview supported device integrations."
                        icon={<Smartphone className="w-4 h-4 text-[#445642]" />}
                        action={
                            <div className="flex bg-[#F6F1E5] p-1 border border-[#2D4B3A]/15 rounded-xl text-xs font-medium overflow-x-auto">
                                {(['active', 'marketplace', 'metrics', 'logs'] as const).map((tab) => (
                                    <button
                                        type="button"
                                        key={tab}
                                        onClick={() => setWearablesTab(tab)}
                                        className={cn(
                                            'px-3 py-1 rounded-lg capitalize cursor-pointer whitespace-nowrap',
                                            wearablesTab === tab
                                                ? 'bg-[#2D4B3A] text-[#F6F1E5]'
                                                : 'text-[#4A5D4D] hover:text-[#2D4B3A]'
                                        )}
                                    >
                                        {tab === 'active'
                                            ? `Connected (${connectedDevices.length})`
                                            : tab === 'marketplace'
                                            ? 'Catalog'
                                            : tab === 'metrics'
                                            ? 'Metrics'
                                            : 'Logs'}
                                    </button>
                                ))}
                            </div>
                        }
                    >
                        {wearablesTab === 'active' && (
                            <div>
                                {connectedDevices.length === 0 ? (
                                    <EmptyState
                                        icon={<Smartphone className="w-5 h-5" />}
                                        title="No devices connected"
                                        description="Browse the device catalog to connect a Web Bluetooth sensor or simulator."
                                        className="bg-[#F6F1E5]/70 shadow-none"
                                        action={
                                            <Button
                                                type="button"
                                                size="sm"
                                                onClick={() => setWearablesTab('marketplace')}
                                                className="bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] text-xs"
                                            >
                                                Browse Catalog
                                            </Button>
                                        }
                                    />
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {connectedDevices.map((device) => (
                                            <div
                                                key={device.id}
                                                className="p-4 bg-[#F6F1E5] border border-[#2D4B3A]/15 rounded-xl space-y-3"
                                            >
                                                <div className="flex justify-between items-start gap-2">
                                                    <div>
                                                        <span className="text-xs font-bold text-[#2D4B3A] block">
                                                            {device.name}
                                                        </span>
                                                        <span className="text-[11px] text-[#4A5D4D]">
                                                            {device.manufacturer}
                                                        </span>
                                                    </div>
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold border border-[#445642]/25 text-[#445642] bg-[#E4EBE0]">
                                                        Connected
                                                    </span>
                                                </div>
                                                <div className="text-[11px] text-[#4A5D4D] flex justify-between">
                                                    <span>Last sync: {device.lastSyncTime || 'Just now'}</span>
                                                    <span>
                                                        Battery:{' '}
                                                        {device.batteryLevel ? `${device.batteryLevel}%` : '—'}
                                                    </span>
                                                </div>
                                                <div className="flex space-x-2 text-xs pt-2 border-t border-[#2D4B3A]/12">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeviceSync(device)}
                                                        className="flex-1 h-8 bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] font-semibold rounded-lg flex items-center justify-center space-x-1 cursor-pointer"
                                                    >
                                                        <RefreshCcw className="w-3 h-3" />
                                                        <span>Sync</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeviceDisconnect(device)}
                                                        className="flex-1 h-8 border border-[#2D4B3A]/25 hover:bg-[#EFE2D6] text-[#2D4B3A] font-medium rounded-lg cursor-pointer"
                                                    >
                                                        Disconnect
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {wearablesTab === 'marketplace' && (
                            <div className="space-y-4">
                                <input
                                    type="text"
                                    placeholder="Filter devices..."
                                    value={marketplaceSearch}
                                    onChange={(e) => setMarketplaceSearch(e.target.value)}
                                    className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl px-3.5 py-2 text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/30"
                                />
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                    {filteredCatalog.map((device) => (
                                        <div
                                            key={device.id}
                                            className="p-4 bg-[#F6F1E5] border border-[#2D4B3A]/15 rounded-xl flex flex-col justify-between space-y-3"
                                        >
                                            <div>
                                                <div className="flex justify-between items-center gap-2">
                                                    <h3 className="text-xs font-bold text-[#2D4B3A]">
                                                        {device.name}
                                                    </h3>
                                                    <span className="text-[10px] text-[#4A5D4D] font-medium">
                                                        {device.connectionType}
                                                    </span>
                                                </div>
                                                <p className="text-[11px] text-[#4A5D4D] mt-0.5">
                                                    {device.manufacturer}
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleConnectDevice(device)}
                                                className="w-full h-8 rounded-lg bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] text-xs font-semibold cursor-pointer"
                                            >
                                                {device.connectionStatus === 'Connected'
                                                    ? 'Reconnect'
                                                    : 'Connect'}
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {wearablesTab === 'metrics' && (
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                                {compiledMetrics.map((m) => {
                                    const MetricIcon = m.icon
                                    return (
                                        <StatTile
                                            key={m.key}
                                            label={m.label}
                                            value={m.value !== '—' ? `${m.value} ${m.unit}` : '—'}
                                            sublabel={m.source}
                                            icon={<MetricIcon className="w-4 h-4" />}
                                            tone={m.value !== '—' ? 'teal' : 'default'}
                                            className="bg-[#F6F1E5]"
                                        />
                                    )
                                })}
                            </div>
                        )}

                        {wearablesTab === 'logs' && (
                            <div className="space-y-2">
                                {syncLogs.length === 0 ? (
                                    <EmptyState
                                        icon={<Activity className="w-5 h-5" />}
                                        title="No device sync events yet"
                                        description="Connect or sync a wearable device to view recent connection logs."
                                        className="bg-[#F6F1E5]/70 shadow-none py-6"
                                    />
                                ) : (
                                    syncLogs.map((log) => (
                                        <div
                                            key={log.id}
                                            className="p-3 bg-[#F6F1E5] border border-[#2D4B3A]/15 rounded-xl flex justify-between text-xs gap-2"
                                        >
                                            <div>
                                                <span className="font-semibold text-[#2D4B3A]">
                                                    {log.deviceName}
                                                </span>
                                                <span className="text-[#4A5D4D] ml-2">{log.description}</span>
                                            </div>
                                            <span className="text-[#4A5D4D] shrink-0">{log.timestamp}</span>
                                        </div>
                                    ))
                                )}
                            </div>
                        )}
                    </SectionCard>
                )

            case 'health-goals':
                return (
                    <SectionCard
                        key="health-goals"
                        title="Health & Biological Goals"
                        subtitle="Target sleep, hydration, and display units."
                        icon={<Target className="w-4 h-4 text-[#2D4B3A]" />}
                    >
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-xs text-[#4A5D4D] font-medium block">Primary Focus</label>
                                <select
                                    value={preferredGoal}
                                    onChange={(e) => setPreferredGoal(e.target.value)}
                                    className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl px-3.5 py-2 text-xs text-[#2D4B3A] [color-scheme:light] focus:outline-none"
                                >
                                    {[
                                        'Strength & Recovery',
                                        'Sleep & Stress',
                                        'Cognitive Focus',
                                        'General Wellness',
                                    ].map((g) => (
                                        <option key={g} value={g}>
                                            {g}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs text-[#4A5D4D] font-medium block">Units</label>
                                <div className="grid grid-cols-2 gap-2 bg-[#F6F1E5] p-1 border border-[#2D4B3A]/15 rounded-xl text-xs font-medium">
                                    <button
                                        type="button"
                                        onClick={() => setSystemUnits('Metric')}
                                        className={cn(
                                            'py-1.5 rounded-lg cursor-pointer',
                                            systemUnits === 'Metric'
                                                ? 'bg-[#2D4B3A] text-[#F6F1E5]'
                                                : 'text-[#4A5D4D] hover:text-[#2D4B3A]'
                                        )}
                                    >
                                        Metric (kg, ml)
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSystemUnits('Imperial')}
                                        className={cn(
                                            'py-1.5 rounded-lg cursor-pointer',
                                            systemUnits === 'Imperial'
                                                ? 'bg-[#2D4B3A] text-[#F6F1E5]'
                                                : 'text-[#4A5D4D] hover:text-[#2D4B3A]'
                                        )}
                                    >
                                        Imperial (lbs, oz)
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <div className="flex justify-between text-xs text-[#4A5D4D]">
                                    <span>Target Sleep</span>
                                    <span className="font-semibold text-[#2D4B3A]">{targetSleepHours} hrs</span>
                                </div>
                                <input
                                    type="range"
                                    min="6.0"
                                    max="10.0"
                                    step="0.5"
                                    value={targetSleepHours}
                                    onChange={(e) => setTargetSleepHours(Number(e.target.value))}
                                    className="w-full accent-[#2D4B3A] cursor-pointer"
                                />
                            </div>

                            <div className="space-y-2">
                                <div className="flex justify-between text-xs text-[#4A5D4D]">
                                    <span>Target Water Intake</span>
                                    <span className="font-semibold text-[#2D4B3A]">{targetWaterLiters} L</span>
                                </div>
                                <input
                                    type="range"
                                    min="1.5"
                                    max="5.0"
                                    step="0.5"
                                    value={targetWaterLiters}
                                    onChange={(e) => setTargetWaterLiters(Number(e.target.value))}
                                    className="w-full accent-[#2D4B3A] cursor-pointer"
                                />
                            </div>
                        </div>
                    </SectionCard>
                )

            case 'ai-settings':
                return (
                    <SectionCard
                        key="ai-settings"
                        title="Assistant Preferences"
                        subtitle="Response tone and detail level."
                        icon={<Brain className="w-4 h-4 text-[#445642]" />}
                    >
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-xs text-[#4A5D4D] font-medium block">Response Style</label>
                                <select
                                    value={aiPersonality}
                                    onChange={(e) => setAiPersonality(e.target.value)}
                                    className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl px-3.5 py-2 text-xs text-[#2D4B3A] [color-scheme:light] focus:outline-none"
                                >
                                    {['Direct & Concise', 'Supportive Coach', 'Analytical'].map((p) => (
                                        <option key={p} value={p}>
                                            {p}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs text-[#4A5D4D] font-medium block">Detail Level</label>
                                <select
                                    value={aiDepth}
                                    onChange={(e) => setAiDepth(e.target.value)}
                                    className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl px-3.5 py-2 text-xs text-[#2D4B3A] [color-scheme:light] focus:outline-none"
                                >
                                    {['Beginner', 'Intermediate', 'Detailed'].map((d) => (
                                        <option key={d} value={d}>
                                            {d}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex items-center justify-between md:col-span-2 border-t border-[#2D4B3A]/12 pt-4 gap-3">
                                <div>
                                    <span className="text-xs font-semibold text-[#2D4B3A] block">
                                        Timing Suggestions
                                    </span>
                                    <span className="text-xs text-[#4A5D4D] block">
                                        Suggest supplement timing adjustments based on logged routines
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setPredictiveRecommendations(!predictiveRecommendations)}
                                    className={cn(
                                        'w-12 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 border border-[#2D4B3A]/25',
                                        predictiveRecommendations ? 'bg-[#2D4B3A]' : 'bg-[#D5DFCE]'
                                    )}
                                    aria-label="Toggle timing suggestions"
                                >
                                    <div
                                        className={cn(
                                            'w-4 h-4 rounded-full bg-white transition-transform',
                                            predictiveRecommendations ? 'translate-x-6' : 'translate-x-0'
                                        )}
                                    />
                                </button>
                            </div>
                        </div>
                    </SectionCard>
                )

            case 'notifications':
                return (
                    <SectionCard
                        key="notifications"
                        title="Notifications"
                        subtitle="Push reminders and quiet hours."
                        icon={<Bell className="w-4 h-4 text-[#2D4B3A]" />}
                    >
                        <div className="space-y-4">
                            {isPushSupported && (
                                <div className="flex items-center justify-between gap-3">
                                    <div>
                                        <span className="text-xs font-semibold text-[#2D4B3A] block">
                                            Push Notifications
                                        </span>
                                        <span className="text-xs text-[#4A5D4D] block">
                                            Receive scheduled supplement reminders in your browser
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={togglePush}
                                        className={cn(
                                            'w-12 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 border border-[#2D4B3A]/25',
                                            isPushEnabled ? 'bg-[#2D4B3A]' : 'bg-[#D5DFCE]'
                                        )}
                                        aria-label="Toggle push notifications"
                                    >
                                        <div
                                            className={cn(
                                                'w-4 h-4 rounded-full bg-white transition-transform',
                                                isPushEnabled ? 'translate-x-6' : 'translate-x-0'
                                            )}
                                        />
                                    </button>
                                </div>
                            )}

                            <div className="flex items-center justify-between border-t border-[#2D4B3A]/12 pt-4 gap-3">
                                <div>
                                    <span className="text-xs font-semibold text-[#2D4B3A] block">
                                        Dose Reminders
                                    </span>
                                    <span className="text-xs text-[#4A5D4D] block">
                                        Remind when morning or evening doses are due
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setSupplementReminders(!supplementReminders)}
                                    className={cn(
                                        'w-12 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 border border-[#2D4B3A]/25',
                                        supplementReminders ? 'bg-[#2D4B3A]' : 'bg-[#D5DFCE]'
                                    )}
                                    aria-label="Toggle dose reminders"
                                >
                                    <div
                                        className={cn(
                                            'w-4 h-4 rounded-full bg-white transition-transform',
                                            supplementReminders ? 'translate-x-6' : 'translate-x-0'
                                        )}
                                    />
                                </button>
                            </div>

                            <div className="flex items-center justify-between border-t border-[#2D4B3A]/12 pt-4 gap-3">
                                <div>
                                    <span className="text-xs font-semibold text-[#2D4B3A] block">
                                        Quiet Hours
                                    </span>
                                    <span className="text-xs text-[#4A5D4D] block">
                                        Mute non-urgent notifications from 10:00 PM to 7:00 AM
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setQuietHoursEnabled(!quietHoursEnabled)}
                                    className={cn(
                                        'w-12 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 border border-[#2D4B3A]/25',
                                        quietHoursEnabled ? 'bg-[#2D4B3A]' : 'bg-[#D5DFCE]'
                                    )}
                                    aria-label="Toggle quiet hours"
                                >
                                    <div
                                        className={cn(
                                            'w-4 h-4 rounded-full bg-white transition-transform',
                                            quietHoursEnabled ? 'translate-x-6' : 'translate-x-0'
                                        )}
                                    />
                                </button>
                            </div>
                        </div>
                    </SectionCard>
                )

            case 'privacy':
                return (
                    <SectionCard
                        key="privacy"
                        title="Privacy"
                        subtitle="Public profile visibility."
                        icon={<Shield className="w-4 h-4 text-[#445642]" />}
                    >
                        <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <span className="text-xs font-semibold text-[#2D4B3A] block">
                                    Public Profile Visibility
                                </span>
                                <span className="text-xs text-[#4A5D4D] block break-all">
                                    Allow others to view your public profile at /u/{userName || 'username'}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPublicProfile(!publicProfile)}
                                className={cn(
                                    'w-12 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 border border-[#2D4B3A]/25',
                                    publicProfile ? 'bg-[#2D4B3A]' : 'bg-[#D5DFCE]'
                                )}
                                aria-label="Toggle public profile"
                            >
                                <div
                                    className={cn(
                                        'w-4 h-4 rounded-full bg-white transition-transform',
                                        publicProfile ? 'translate-x-6' : 'translate-x-0'
                                    )}
                                />
                            </button>
                        </div>
                    </SectionCard>
                )

            case 'labs':
                return (
                    <SectionCard
                        key="labs"
                        title="Labs Preferences"
                        subtitle="Reference range display mode."
                        icon={<FlaskConical className="w-4 h-4 text-[#445642]" />}
                    >
                        <div className="space-y-1.5 max-w-sm">
                            <label className="text-xs text-[#4A5D4D] font-medium block">
                                Reference Range Style
                            </label>
                            <select
                                value={referenceRangeStyle}
                                onChange={(e) =>
                                    setReferenceRangeStyle(
                                        e.target.value as 'Standard Clinical' | 'Optimal Range'
                                    )
                                }
                                className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl px-3.5 py-2 text-xs text-[#2D4B3A] [color-scheme:light] focus:outline-none"
                            >
                                <option value="Optimal Range">Optimal Target Ranges</option>
                                <option value="Standard Clinical">Standard Lab Ranges</option>
                            </select>
                        </div>
                    </SectionCard>
                )

            case 'export':
                return (
                    <SectionCard
                        key="export"
                        title="Data Export & Backup"
                        subtitle="Download CSV records or JSON preferences."
                        icon={<Download className="w-4 h-4 text-[#445642]" />}
                    >
                        <div className="space-y-5">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                                <button
                                    type="button"
                                    onClick={() => handleCsvExport('logs')}
                                    disabled={isExporting !== null}
                                    className="p-4 bg-[#F6F1E5] border border-[#2D4B3A]/15 hover:bg-[#E4EBE0] rounded-xl text-left space-y-1 cursor-pointer"
                                >
                                    <span className="font-semibold text-[#2D4B3A] block">Dosage Logs</span>
                                    <span className="text-[#4A5D4D] block">Download CSV</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleCsvExport('biomarkers')}
                                    disabled={isExporting !== null}
                                    className="p-4 bg-[#F6F1E5] border border-[#2D4B3A]/15 hover:bg-[#E4EBE0] rounded-xl text-left space-y-1 cursor-pointer"
                                >
                                    <span className="font-semibold text-[#2D4B3A] block">Biomarkers</span>
                                    <span className="text-[#4A5D4D] block">Download CSV</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleCsvExport('scores')}
                                    disabled={isExporting !== null}
                                    className="p-4 bg-[#F6F1E5] border border-[#2D4B3A]/15 hover:bg-[#E4EBE0] rounded-xl text-left space-y-1 cursor-pointer"
                                >
                                    <span className="font-semibold text-[#2D4B3A] block">Check-in Scores</span>
                                    <span className="text-[#4A5D4D] block">Download CSV</span>
                                </button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2 border-t border-[#2D4B3A]/12">
                                <button
                                    type="button"
                                    onClick={triggerBackup}
                                    className="h-11 bg-[#F6F1E5] border border-[#2D4B3A]/15 hover:bg-[#E4EBE0] rounded-xl flex items-center justify-center space-x-2 text-[#2D4B3A] font-medium cursor-pointer"
                                >
                                    <Download className="w-4 h-4 text-[#445642]" />
                                    <span>Download Backup (JSON)</span>
                                </button>

                                <div className="relative h-11 bg-[#F6F1E5] border border-[#2D4B3A]/15 hover:bg-[#E4EBE0] rounded-xl flex items-center justify-center space-x-2 cursor-pointer">
                                    <Upload className="w-4 h-4 text-[#2D4B3A]" />
                                    <span className="text-[#2D4B3A] font-medium">Restore Backup (JSON)</span>
                                    <input
                                        type="file"
                                        accept=".json"
                                        onChange={triggerRestore}
                                        className="absolute inset-0 opacity-0 cursor-pointer"
                                    />
                                </div>
                            </div>
                        </div>
                    </SectionCard>
                )

            case 'personalization':
                return (
                    <SectionCard
                        key="personalization"
                        title="Appearance"
                        subtitle="Accent palette and font scale."
                        icon={<Palette className="w-4 h-4 text-[#2D4B3A]" />}
                    >
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <label className="text-xs text-[#4A5D4D] font-medium block">Accent Color</label>
                                <div className="flex items-center space-x-3">
                                    {ACCENT_COLORS.map((color) => (
                                        <button
                                            type="button"
                                            key={color.name}
                                            onClick={() => {
                                                setAccentColor(color.name)
                                                persistLocalAppearance(color.name, fontScale)
                                            }}
                                            style={{
                                                borderColor:
                                                    color.name === accentColor
                                                        ? color.color
                                                        : 'rgba(45, 75, 58,0.2)',
                                            }}
                                            className="w-9 h-9 rounded-full border-2 p-0.5 flex items-center justify-center cursor-pointer bg-white"
                                            aria-label={color.name}
                                        >
                                            <span
                                                style={{ backgroundColor: color.color }}
                                                className="w-full h-full rounded-full"
                                            />
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <div className="flex justify-between text-xs text-[#4A5D4D]">
                                    <span>Font Scale</span>
                                    <span className="font-semibold text-[#2D4B3A]">{fontScale}x</span>
                                </div>
                                <input
                                    type="range"
                                    min="0.85"
                                    max="1.15"
                                    step="0.05"
                                    value={fontScale}
                                    onChange={(e) => {
                                        const next = Number(e.target.value)
                                        setFontScale(next)
                                        persistLocalAppearance(accentColor, next)
                                    }}
                                    className="w-full accent-[#2D4B3A] cursor-pointer"
                                />
                            </div>
                        </div>
                    </SectionCard>
                )

            case 'troubleshooting':
                return (
                    <SectionCard
                        key="troubleshooting"
                        title="Troubleshooting"
                        subtitle="Reset locally stored display preferences or clear cached browser state."
                        icon={<Wrench className="w-4 h-4 text-[#7D2A1B]" />}
                    >
                        <div className="space-y-4">
                            <div className="p-4 rounded-xl bg-[#F6F1E5] border border-[#2D4B3A]/15 space-y-2 text-xs">
                                <p className="font-semibold text-[#2D4B3A]">Local Browser Storage</p>
                                <p className="text-[#4A5D4D] leading-relaxed">
                                    These actions only affect preferences cached in this browser and will not delete your cloud supplement logs, biomarkers, or account data.
                                </p>
                            </div>

                            <div className="flex flex-wrap gap-3 text-xs">
                                <button
                                    type="button"
                                    onClick={() => setDangerZoneAction('reset')}
                                    className="px-4 py-2.5 bg-[#9A3422] hover:bg-[#7D2A1B] text-white font-semibold rounded-xl cursor-pointer transition-colors"
                                >
                                    Reset Local Preferences
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setDangerZoneAction('clear_cache')}
                                    className="px-4 py-2.5 bg-[#F6F1E5] hover:bg-[#E4EBE0] border border-[#2D4B3A]/30 text-[#2D4B3A] font-semibold rounded-xl cursor-pointer transition-colors"
                                >
                                    Clear Local Cache
                                </button>
                            </div>
                        </div>
                    </SectionCard>
                )

            case 'about':
                return (
                    <SectionCard
                        key="about"
                        title="About SuppSync"
                        icon={<Info className="w-4 h-4 text-[#445642]" />}
                    >
                        <div className="space-y-4">
                            <p className="text-xs text-[#4A5D4D] leading-relaxed">
                                SuppSync helps you log daily supplement intake, review adherence trends, and track lab results in one place. It does not provide medical advice or diagnosis.
                            </p>

                            <div className="flex flex-wrap gap-4 text-xs font-semibold text-[#445642] pt-2 border-t border-[#2D4B3A]/12">
                                <Link href="/privacy" className="hover:underline">
                                    Privacy Policy
                                </Link>
                                <Link href="/terms" className="hover:underline">
                                    Terms of Service
                                </Link>
                                <Link href="/disclaimer" className="hover:underline">
                                    Medical Disclaimer
                                </Link>
                            </div>
                        </div>
                    </SectionCard>
                )

            default:
                return null
        }
    }

    return (
        <PageContainer
            style={{ fontSize: `${fontScale}rem` }}
            className="px-0 sm:px-0 lg:px-0 space-y-6 pb-24 text-[#2D4B3A] relative"
        >
            {toastMessage && (
                <div className="fixed bottom-28 lg:bottom-8 left-1/2 -translate-x-1/2 z-[9999] bg-[#2D4B3A] border border-[#1A2E23]/20 px-5 py-2.5 rounded-xl flex items-center space-x-2 shadow-2xl text-xs font-medium text-[#F6F1E5]">
                    <Check className="w-4 h-4 text-[#E4EBE0] shrink-0" />
                    <span>{toastMessage}</span>
                </div>
            )}

            <PageHeader
                title={
                    <span className="inline-flex items-center gap-2.5">
                        <Settings className="w-6 h-6 text-[#2D4B3A]" />
                        <span>Settings</span>
                    </span>
                }
                subtitle="Configure your profile, devices, notifications, appearance, and data exports."
                actions={
                    <div
                        className={cn(
                            'px-3 py-1.5 rounded-full flex items-center space-x-1.5 text-[11px] font-semibold border',
                            saveStatus === 'failed'
                                ? 'bg-[#9A3422]/10 border-[#9A3422]/30 text-[#7D2A1B]'
                                : saveStatus === 'saving'
                                ? 'bg-[#EFE2D6] border-[#2D4B3A]/20 text-[#2D4B3A]'
                                : 'bg-[#E4EBE0] border-[#445642]/25 text-[#445642]'
                        )}
                    >
                        {saveStatus === 'saving' && (
                            <>
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                <span>Saving...</span>
                            </>
                        )}
                        {saveStatus === 'saved' && (
                            <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Saved</span>
                            </>
                        )}
                        {saveStatus === 'failed' && (
                            <>
                                <X className="w-3.5 h-3.5" />
                                <span>Save Failed</span>
                            </>
                        )}
                    </div>
                }
            />

            <div className="flex flex-col lg:flex-row gap-8 items-start">
                {/* Left Navigation */}
                <div className="w-full lg:w-72 shrink-0 lg:sticky lg:top-8 h-fit space-y-4">
                    <div className="relative">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4A5D4D]" />
                        <input
                            ref={searchInputRef}
                            type="text"
                            aria-label="Search settings"
                            placeholder="Search settings..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] focus:border-[#9A3422] rounded-xl pl-10 pr-8 py-2.5 text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/30"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4A5D4D] hover:text-[#2D4B3A] cursor-pointer"
                                aria-label="Clear search"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>

                    {/* <1024px Mobile/Tablet Section Selector */}
                    {searchQuery.trim() === '' && (
                        <div className="lg:hidden space-y-2.5">
                            <label htmlFor="mobile-settings-section" className="sr-only">
                                Choose settings section
                            </label>
                            <select
                                id="mobile-settings-section"
                                aria-label="Settings section"
                                value={activeSection}
                                onChange={(e) => setActiveSection(e.target.value)}
                                className="w-full bg-white border border-[rgba(45, 75, 58,0.55)] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#2D4B3A] [color-scheme:light] focus:outline-none focus:ring-2 focus:ring-[#9A3422]/30"
                            >
                                {CATEGORIES.map((cat) => (
                                    <option key={cat.id} value={cat.id}>
                                        {cat.label}
                                    </option>
                                ))}
                            </select>

                            <div
                                role="tablist"
                                aria-label="Settings sections"
                                className="flex gap-1.5 overflow-x-auto pb-1"
                            >
                                {CATEGORIES.map((cat) => {
                                    const Icon = cat.icon
                                    const isActive = activeSection === cat.id
                                    return (
                                        <button
                                            key={cat.id}
                                            type="button"
                                            role="tab"
                                            aria-selected={isActive}
                                            onClick={() => setActiveSection(cat.id)}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap transition-colors cursor-pointer shrink-0',
                                                isActive
                                                    ? 'bg-[#2D4B3A] text-[#F6F1E5] border-[#2D4B3A]'
                                                    : 'bg-[#FCF9F2] text-[#2D4B3A] border-[#2D4B3A]/16 hover:bg-[#E4EBE0]'
                                            )}
                                        >
                                            <Icon className="w-3.5 h-3.5" />
                                            <span>{cat.label}</span>
                                        </button>
                                    )
                                })}
                            </div>
                        </div>
                    )}

                    {/* Desktop Section Nav */}
                    <div className="hidden lg:block bg-[#FCF9F2] border border-[#2D4B3A]/15 rounded-2xl p-3 space-y-1 shadow-xs">
                        {matchingCategories.map((cat) => {
                            const Icon = cat.icon
                            const isActive = searchQuery.trim() === '' && activeSection === cat.id
                            return (
                                <button
                                    type="button"
                                    key={cat.id}
                                    onClick={() => {
                                        setSearchQuery('')
                                        setActiveSection(cat.id)
                                    }}
                                    className={cn(
                                        'w-full flex items-center space-x-3 px-3 py-2 rounded-xl text-left transition-colors text-xs font-medium cursor-pointer',
                                        isActive
                                            ? 'bg-[#2D4B3A] text-[#F6F1E5]'
                                            : 'text-[#4A5D4D] hover:text-[#2D4B3A] hover:bg-[#E4EBE0]'
                                    )}
                                >
                                    <Icon
                                        className={cn('w-4 h-4 shrink-0', isActive ? 'text-[#E4EBE0]' : accentClass.class)}
                                    />
                                    <span className="truncate">{cat.label}</span>
                                </button>
                            )
                        })}
                    </div>

                    {/* Sync Status */}
                    <SectionCard padding="sm" className="text-xs">
                        <div className="flex items-center space-x-2 border-b border-[#2D4B3A]/12 pb-2.5 mb-2.5">
                            <Activity className="w-4 h-4 text-[#445642]" />
                            <span className="font-semibold text-[#2D4B3A]">Sync Status</span>
                        </div>
                        <div className="space-y-2 text-[#4A5D4D]">
                            <div className="flex justify-between items-center">
                                <span>Session</span>
                                <span
                                    className={
                                        userId ? 'text-[#445642] font-semibold flex items-center' : 'text-[#4A5D4D]'
                                    }
                                >
                                    <Wifi className="w-3.5 h-3.5 mr-1" /> {userId ? 'Signed in' : 'Signed out'}
                                </span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span>Notifications</span>
                                <span className={isPushEnabled ? 'text-[#445642] font-semibold' : 'text-[#4A5D4D]'}>
                                    {isPushEnabled ? 'Enabled' : 'Off'}
                                </span>
                            </div>
                        </div>
                    </SectionCard>
                </div>

                {/* Active Section Panel (One Section at a Time, or Matching Search Results) */}
                <div className="flex-grow space-y-6 w-full min-w-0">
                    {sectionsToRender.length === 0 ? (
                        <EmptyState
                            icon={<Search className="w-5 h-5" />}
                            title="No matching settings"
                            description={`No settings sections matched "${searchQuery}".`}
                            action={
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setSearchQuery('')}
                                >
                                    Clear Search
                                </Button>
                            }
                        />
                    ) : (
                        sectionsToRender.map((id) => renderSection(id))
                    )}
                </div>
            </div>

            {/* Confirmation Modal */}
            {dangerZoneAction !== null && (
                <div className="fixed inset-0 bg-[#1A2E23]/65 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Confirm local reset action"
                        className="bg-[#FCF9F2] border border-[#2D4B3A]/20 p-6 rounded-2xl max-w-sm w-full shadow-2xl space-y-4 text-xs"
                    >
                        <div className="text-center space-y-2">
                            <ShieldAlert className="w-7 h-7 text-[#7D2A1B] mx-auto" />
                            <h3 className="text-sm font-bold text-[#2D4B3A]">
                                {dangerZoneAction === 'reset' ? 'Reset Local Preferences?' : 'Clear Local Cache?'}
                            </h3>
                            <p className="text-[#4A5D4D]">
                                {dangerZoneAction === 'reset'
                                    ? 'This clears locally stored display preferences and reloads the page.'
                                    : 'This clears cached appearance settings stored in your browser.'}
                            </p>
                        </div>

                        <div className="flex space-x-2">
                            <button
                                type="button"
                                onClick={() => setDangerZoneAction(null)}
                                className="flex-1 h-10 border border-[#2D4B3A]/25 hover:bg-[#EFE2D6] text-[#2D4B3A] font-medium rounded-xl cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmDangerAction}
                                className="flex-1 h-10 bg-[#9A3422] hover:bg-[#7D2A1B] text-white font-semibold rounded-xl cursor-pointer"
                            >
                                Confirm
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {isSigningOut && (
                <div className="fixed inset-0 bg-[#1A2E23]/75 backdrop-blur-xl z-50 flex items-center justify-center p-4">
                    <div className="text-center space-y-3 bg-[#FCF9F2] border border-[#2D4B3A]/20 rounded-2xl px-8 py-6 shadow-2xl">
                        <RefreshCw className="w-7 h-7 text-[#2D4B3A] animate-spin mx-auto" />
                        <p className="text-xs font-semibold text-[#2D4B3A]">Signing out...</p>
                    </div>
                </div>
            )}
        </PageContainer>
    )
}
