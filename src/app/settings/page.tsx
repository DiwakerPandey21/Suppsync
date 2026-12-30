'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createClient } from '@/utils/supabase/client'
import { escapeCsvCell } from '@/lib/csv'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
    Activity,
    Bell,
    Brain,
    CheckCircle2,
    Download,
    Droplets,
    Eye,
    EyeOff,
    FlaskConical,
    Footprints,
    Heart,
    Info,
    Lock,
    LogOut,
    Moon,
    Palette,
    RefreshCcw,
    RefreshCw,
    Save,
    Search,
    Settings,
    Shield,
    ShieldAlert,
    Smartphone,
    Target,
    TrendingUp,
    Upload,
    User,
    Wifi,
    Wrench,
    X,
    Zap,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Toggle, Window } from '@/components/haven/haven-controls'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { PageContainer } from '@/components/ui/page-container'
import { PageHeader } from '@/components/ui/page-header'
import { SectionCard } from '@/components/ui/section-card'
import { StatTile } from '@/components/ui/stat-tile'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState, LoadingSkeleton } from '@/components/ui/haven-states'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ensureUserProfile, resolveProfileIdentity } from '@/lib/profile-helpers'
import { syncUserStatsToProfileAndLeaderboard } from '@/lib/stats-helpers'

import { getDeviceCatalog } from '@/lib/wearables/registry'
import {
    ConnectionStatus,
    DeviceHealthState,
    SyncLogEntry,
    WearableDevice,
} from '@/lib/wearables/types'
import {
    DemoDeviceSimulator,
    GenericBleAdapter,
    isWebBluetoothSupported,
} from '@/lib/wearables/adapters'

const ACCENT_COLORS = [
    { name: 'Mint', textClass: 'text-[var(--hv-accent-ink)]', color: '#7ee8d0' },
    { name: 'Teal', textClass: 'text-[var(--hv-accent-ink)]', color: '#3cc4b4' },
    { name: 'Lime', textClass: 'text-[var(--hv-accent-warm)]', color: '#e3fbb0' },
    { name: 'Aqua', textClass: 'text-[var(--hv-accent-ink)]', color: '#8ef0d6' },
    { name: 'Sage', textClass: 'text-[var(--hv-mute)]', color: '#9fb8ad' },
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
    const { showToast } = useHavenShell()
    const router = useRouter()
    const isMounted = useSyncExternalStore(emptySubscribe, () => true, () => false)

    const [activeSection, setActiveSection] = useState('account')
    const [searchQuery, setSearchQuery] = useState('')
    const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'failed'>('saved')
    const [isLoading, setIsLoading] = useState(true)
    const [loadError, setLoadError] = useState<string | null>(null)

    // Account details
    const [displayName, setDisplayName] = useState('')
    const [userName, setUserName] = useState('')
    const [userBio, setUserBio] = useState('')
    const [email, setEmail] = useState('')
    const [memberSince, setMemberSince] = useState('—')
    const [userId, setUserId] = useState<string | null>(null)
    const [showPassword, setShowPassword] = useState(false)
    const [newPassword, setNewPassword] = useState('')

    // Appearance
    const [accentColor, setAccentColor] = useState('Mint')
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
    const [isSigningOut, setIsSigningOut] = useState(false)
    const [dangerZoneAction, setDangerZoneAction] = useState<'reset' | 'clear_cache' | null>(null)

    const searchInputRef = useRef<HTMLInputElement>(null)

    // Wearables state
    const [activeDevices, setActiveDevices] = useState<WearableDevice[]>(() => getDeviceCatalog())
    const [marketplaceSearch, setMarketplaceSearch] = useState('')
    const [wearablesTab, setWearablesTab] = useState<'active' | 'marketplace' | 'metrics' | 'logs'>('active')
    const [syncLogs, setSyncLogs] = useState<SyncLogEntry[]>([])

    const checkPushSubscription = useCallback(async () => {
        try {
            const registration = await navigator.serviceWorker.ready
            const subscription = await registration.pushManager.getSubscription()
            setIsPushEnabled(!!subscription)
        } catch {
            // ignore unsupported SW state
        }
    }, [])

    const loadUserSettings = useCallback(async () => {
        setIsLoading(true)
        setLoadError(null)
        try {
            const {
                data: { user },
                error,
            } = await supabase.auth.getUser()
            if (error) throw error
            if (!user) {
                setLoadError('Sign in to manage your account preferences and exports.')
                return
            }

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
            setLoadError('Unable to load account settings right now. Check your connection and try again.')
        } finally {
            setIsLoading(false)
        }
    }, [supabase])

    useEffect(() => {
        if ('serviceWorker' in navigator && 'PushManager' in window) {
            setIsPushSupported(true)
            void checkPushSubscription()
        }

        void loadUserSettings()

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
    }, [checkPushSubscription, loadUserSettings])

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
                showToast('Push reminders disabled')
            } catch (err) {
                console.error(err)
                showToast('Could not disable push notifications')
            }
        } else {
            if (!VAPID_PUBLIC_KEY) {
                showToast('Push notifications are not configured on this server')
                return
            }
            try {
                const registration = await navigator.serviceWorker.register('/sw.js')
                await navigator.serviceWorker.ready
                const permission = await Notification.requestPermission()
                if (permission !== 'granted') {
                    showToast('Notification permission denied in browser')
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
                showToast('Push reminders enabled')
            } catch (err) {
                console.error(err)
                showToast('Failed to enable push notifications')
            }
        }
    }

    const handleCsvExport = async (type: 'logs' | 'biomarkers' | 'scores') => {
        setIsExporting(type)
        try {
            if (!userId) {
                showToast('Sign in to export your records')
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
                            return [
                                escapeCsvCell(log.log_date),
                                escapeCsvCell(suppName || 'Unknown'),
                                escapeCsvCell(`${sched?.dosage_amount || ''}${sched?.dosage_unit || ''}`),
                                escapeCsvCell(log.status),
                            ].join(',')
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
                    rows
                        .map((b) =>
                            [
                                escapeCsvCell(b.record_date),
                                escapeCsvCell(b.name),
                                escapeCsvCell(b.value),
                                escapeCsvCell(b.unit),
                            ].join(',')
                        )
                        .join('\n')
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
                        .map((s) =>
                            [
                                escapeCsvCell(s.record_date),
                                escapeCsvCell(s.energy_score ?? ''),
                                escapeCsvCell(s.focus_score ?? ''),
                                escapeCsvCell(s.sleep_score ?? ''),
                            ].join(',')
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
            showToast(`Exported ${type} CSV`)
        } catch (err) {
            console.error(err)
            showToast('Export failed')
        } finally {
            setIsExporting(null)
        }
    }

    const saveProfileData = async () => {
        if (!userId) return
        setSaveStatus('saving')
        try {
            const trimmedDisplay = displayName.trim() || userName.trim() || 'Account'
            const trimmedUsername = userName.trim()

            const { error } = await supabase.from('profiles').upsert({
                id: userId,
                display_name: trimmedDisplay,
                username: trimmedUsername,
                bio: userBio,
                is_public: publicProfile,
            })
            if (error) throw error

            if (newPassword.trim().length >= 6) {
                const { error: pwErr } = await supabase.auth.updateUser({ password: newPassword.trim() })
                if (pwErr) throw pwErr
                setNewPassword('')
            }

            setDisplayName(trimmedDisplay)
            setUserName(trimmedUsername)
            setSaveStatus('saved')
            showToast('Profile saved')
            void syncUserStatsToProfileAndLeaderboard(supabase, userId, {
                displayName: trimmedDisplay,
            })
        } catch {
            setSaveStatus('failed')
            showToast('Could not save profile changes')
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
        link.setAttribute('download', `suppsync_settings_${userName || 'account'}.json`)
        link.click()
        showToast('Settings backup downloaded')
    }

    const triggerRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return
        const reader = new FileReader()
        reader.onload = (event) => {
            try {
                const data = JSON.parse(event.target?.result as string)
                if (!data || typeof data !== 'object') {
                    showToast('Invalid JSON backup file')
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
                showToast('Settings restored')
            } catch {
                showToast('Invalid JSON backup file')
            }
        }
        reader.readAsText(file)
        e.target.value = ''
    }

    const handleConnectDevice = async (device: WearableDevice) => {
        try {
            if (device.connectionType === 'BLE') {
                if (!isWebBluetoothSupported()) {
                    showToast('Web Bluetooth is not supported in this browser')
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
                showToast(`${device.name} connected`)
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
                showToast(`${device.name} connected`)
            } else {
                showToast(`${device.name} (${device.connectionType}) requires companion credentials`)
            }
        } catch (err: unknown) {
            showToast(err instanceof Error ? err.message : `Could not connect ${device.name}`)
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
            showToast(`${device.name} synced`)
        } catch (err: unknown) {
            setActiveDevices((prev) =>
                prev.map((d) => (d.id === device.id ? { ...d, healthState: 'Good' as DeviceHealthState } : d))
            )
            showToast(err instanceof Error ? err.message : `Sync unavailable for ${device.name}`)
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
        showToast(`${device.name} disconnected`)
    }

    const handleConfirmDangerAction = () => {
        if (dangerZoneAction === 'reset') {
            try {
                localStorage.clear()
            } catch {
                // ignore storage clear error
            }
            showToast('Local preferences reset')
            setTimeout(() => window.location.reload(), 800)
        } else if (dangerZoneAction === 'clear_cache') {
            safeRemoveStorage('suppsync-accent-color')
            safeRemoveStorage('suppsync-font-scale')
            showToast('Local cache cleared')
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
                label: 'Account Session',
                icon: Lock,
                desc: 'Active browser session and sign out',
                keywords: 'session account sign out logout security',
            },
            {
                id: 'wearables',
                label: 'Connected Devices',
                icon: Smartphone,
                desc: 'Web Bluetooth sensors and wearable catalog',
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
                label: 'AI Assistant',
                icon: Brain,
                desc: 'Coaching tone, detail level, and timing suggestions',
                keywords: 'ai assistant coach personality depth recommendations',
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

    const accentEntry = ACCENT_COLORS.find((c) => c.name === accentColor) || ACCENT_COLORS[0]
    const connectedDevices = activeDevices.filter((d) => d.connectionStatus === 'Connected')

    const renderSection = (sectionId: string) => {
        switch (sectionId) {
            case 'account':
                return (
                    <SectionCard
                        key="account"
                        title="Account Profile"
                        subtitle="Manage your display name, public handle, bio, and password."
                        icon={<User className="w-4 h-4" />}
                    >
                        <div className="space-y-5">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label
                                        htmlFor="settings-display-name"
                                        className="text-xs text-[var(--hv-mute)] font-medium block"
                                    >
                                        Display Name
                                    </label>
                                    <Input
                                        id="settings-display-name"
                                        type="text"
                                        value={displayName}
                                        onChange={(e) => setDisplayName(e.target.value)}
                                        placeholder="Display name"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label
                                        htmlFor="settings-username"
                                        className="text-xs text-[var(--hv-mute)] font-medium block"
                                    >
                                        Username
                                    </label>
                                    <Input
                                        id="settings-username"
                                        type="text"
                                        value={userName}
                                        onChange={(e) => setUserName(e.target.value)}
                                        placeholder="username"
                                    />
                                </div>

                                <div className="space-y-1.5 md:col-span-2">
                                    <label
                                        htmlFor="settings-bio"
                                        className="text-xs text-[var(--hv-mute)] font-medium block"
                                    >
                                        Bio
                                    </label>
                                    <textarea
                                        id="settings-bio"
                                        value={userBio}
                                        onChange={(e) => setUserBio(e.target.value)}
                                        className="w-full rounded-[22px] border border-[var(--hv-input-border)] bg-[var(--hv-input-bg)] p-3.5 text-sm text-[var(--hv-text)] placeholder:text-[var(--hv-mute)] focus:outline-none focus-visible:border-[var(--hv-ring)] focus-visible:ring-[3px] focus-visible:ring-[var(--hv-ring)]/35 min-h-[76px]"
                                        placeholder="Training focus or goals..."
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label
                                        htmlFor="settings-email"
                                        className="text-xs text-[var(--hv-mute)] font-medium block"
                                    >
                                        Email Address
                                    </label>
                                    <Input
                                        id="settings-email"
                                        type="email"
                                        value={email}
                                        disabled
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label
                                        htmlFor="settings-new-password"
                                        className="text-xs text-[var(--hv-mute)] font-medium block"
                                    >
                                        New Password (optional)
                                    </label>
                                    <div className="relative">
                                        <Input
                                            id="settings-new-password"
                                            type={showPassword ? 'text' : 'password'}
                                            value={newPassword}
                                            onChange={(e) => setNewPassword(e.target.value)}
                                            className="pr-10"
                                            placeholder="Minimum 6 characters"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--hv-mute)] hover:text-[var(--hv-text)] cursor-pointer"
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

                            <div className="flex justify-between items-center pt-3 border-t border-[var(--hv-line)] gap-3 flex-wrap">
                                <span className="text-xs text-[var(--hv-mute)]">Member since {memberSince}</span>
                                <Button
                                    type="button"
                                    variant="mint"
                                    onClick={saveProfileData}
                                >
                                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Save profile</span>
                                </Button>
                            </div>
                        </div>
                    </SectionCard>
                )

            case 'security':
                return (
                    <SectionCard
                        key="security"
                        title="Account Session"
                        subtitle="Manage your active browser session and cloud sync connection."
                        icon={<Lock className="w-4 h-4" />}
                    >
                        <div className="p-4 bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-[22px] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="min-w-0">
                                <span className="text-sm font-semibold text-[var(--hv-text)] block">
                                    Current Browser Session
                                </span>
                                <span className="text-xs text-[var(--hv-mute)] block mt-0.5 truncate">
                                    {email ? `Signed in as ${email}` : 'Not currently signed in'}
                                </span>
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handleSignOut}
                                disabled={isSigningOut}
                                className="shrink-0 w-fit"
                            >
                                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Sign out</span>
                            </Button>
                        </div>
                    </SectionCard>
                )

            case 'wearables':
                return (
                    <SectionCard
                        key="wearables"
                        title="Connected Devices & Wearables"
                        subtitle="Connect Web Bluetooth sensors or preview supported device integrations."
                        icon={<Smartphone className="w-4 h-4" />}
                        action={
                            <div className="flex bg-[var(--hv-pill-bg)] p-1 border border-[var(--hv-pill-border)] rounded-full text-xs font-semibold overflow-x-auto">
                                {(['active', 'marketplace', 'metrics', 'logs'] as const).map((tab) => (
                                    <button
                                        type="button"
                                        key={tab}
                                        onClick={() => setWearablesTab(tab)}
                                        className={cn(
                                            'px-3.5 py-1.5 rounded-full capitalize cursor-pointer whitespace-nowrap transition-colors',
                                            wearablesTab === tab
                                                ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)]'
                                                : 'text-[var(--hv-mute)] hover:text-[var(--hv-text)]'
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
                                        action={
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="mint"
                                                onClick={() => setWearablesTab('marketplace')}
                                            >
                                                Browse catalog
                                            </Button>
                                        }
                                    />
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {connectedDevices.map((device) => (
                                            <div
                                                key={device.id}
                                                className="p-4 bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-[22px] space-y-3"
                                            >
                                                <div className="flex justify-between items-start gap-2">
                                                    <div>
                                                        <span className="text-sm font-semibold text-[var(--hv-text)] block">
                                                            {device.name}
                                                        </span>
                                                        <span className="text-xs text-[var(--hv-mute)]">
                                                            {device.manufacturer}
                                                        </span>
                                                    </div>
                                                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#e3fbb0] text-[#1d3a35]">
                                                        Connected
                                                    </span>
                                                </div>
                                                <div className="text-xs text-[var(--hv-mute)] flex justify-between">
                                                    <span>Last sync: {device.lastSyncTime || 'Just now'}</span>
                                                    <span>
                                                        Battery:{' '}
                                                        {device.batteryLevel ? `${device.batteryLevel}%` : '—'}
                                                    </span>
                                                </div>
                                                <div className="flex gap-2 pt-2 border-t border-[var(--hv-line)]">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="mint"
                                                        onClick={() => handleDeviceSync(device)}
                                                        className="flex-1"
                                                    >
                                                        <RefreshCcw className="w-3 h-3" aria-hidden="true" />
                                                        <span>Sync</span>
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => handleDeviceDisconnect(device)}
                                                        className="flex-1"
                                                    >
                                                        Disconnect
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {wearablesTab === 'marketplace' && (
                            <div className="space-y-4">
                                <Input
                                    type="text"
                                    placeholder="Filter devices..."
                                    aria-label="Filter wearable devices"
                                    value={marketplaceSearch}
                                    onChange={(e) => setMarketplaceSearch(e.target.value)}
                                />
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                    {filteredCatalog.map((device) => (
                                        <div
                                            key={device.id}
                                            className="p-4 bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-[22px] flex flex-col justify-between space-y-3"
                                        >
                                            <div>
                                                <div className="flex justify-between items-center gap-2">
                                                    <h3 className="text-sm font-semibold text-[var(--hv-text)]">
                                                        {device.name}
                                                    </h3>
                                                    <span className="text-[11px] text-[var(--hv-accent-ink)] font-medium">
                                                        {device.connectionType}
                                                    </span>
                                                </div>
                                                <p className="text-xs text-[var(--hv-mute)] mt-0.5">
                                                    {device.manufacturer}
                                                </p>
                                            </div>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant={device.connectionStatus === 'Connected' ? 'outline' : 'mint'}
                                                onClick={() => handleConnectDevice(device)}
                                                className="w-full"
                                            >
                                                {device.connectionStatus === 'Connected'
                                                    ? 'Reconnect'
                                                    : 'Connect'}
                                            </Button>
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
                                        className="py-6"
                                    />
                                ) : (
                                    syncLogs.map((log) => (
                                        <div
                                            key={log.id}
                                            className="p-3.5 bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-[18px] flex justify-between text-xs gap-2"
                                        >
                                            <div>
                                                <span className="font-semibold text-[var(--hv-text)]">
                                                    {log.deviceName}
                                                </span>
                                                <span className="text-[var(--hv-mute)] ml-2">{log.description}</span>
                                            </div>
                                            <span className="text-[var(--hv-mute)] shrink-0 tabular-nums">
                                                {log.timestamp}
                                            </span>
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
                        icon={<Target className="w-4 h-4" />}
                    >
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <div className="space-y-1.5">
                                <label
                                    htmlFor="settings-primary-focus"
                                    className="text-xs text-[var(--hv-mute)] font-medium block"
                                >
                                    Primary Focus
                                </label>
                                <select
                                    id="settings-primary-focus"
                                    value={preferredGoal}
                                    onChange={(e) => setPreferredGoal(e.target.value)}
                                    className="h-10 w-full rounded-[40px] border border-[var(--hv-input-border)] bg-[var(--hv-input-bg)] px-4 text-sm text-[var(--hv-text)] focus:outline-none focus-visible:border-[var(--hv-ring)]"
                                >
                                    {[
                                        'Strength & Recovery',
                                        'Sleep & Stress',
                                        'Cognitive Focus',
                                        'General Wellness',
                                    ].map((g) => (
                                        <option key={g} value={g} className="bg-[var(--popover)] text-[var(--popover-foreground)]">
                                            {g}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <span className="text-xs text-[var(--hv-mute)] font-medium block">Units</span>
                                <div className="grid grid-cols-2 gap-1.5 bg-[var(--hv-pill-bg)] p-1 border border-[var(--hv-pill-border)] rounded-full text-xs font-semibold">
                                    <button
                                        type="button"
                                        onClick={() => setSystemUnits('Metric')}
                                        className={cn(
                                            'py-2 rounded-full cursor-pointer transition-colors',
                                            systemUnits === 'Metric'
                                                ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)]'
                                                : 'text-[var(--hv-mute)] hover:text-[var(--hv-text)]'
                                        )}
                                    >
                                        Metric (kg, ml)
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSystemUnits('Imperial')}
                                        className={cn(
                                            'py-2 rounded-full cursor-pointer transition-colors',
                                            systemUnits === 'Imperial'
                                                ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)]'
                                                : 'text-[var(--hv-mute)] hover:text-[var(--hv-text)]'
                                        )}
                                    >
                                        Imperial (lbs, oz)
                                    </button>
                                </div>
                            </div>

                            <div className="hv-slider">
                                <div
                                    className="hv-slider-fill"
                                    style={{
                                        width: `${Math.max(34, ((targetSleepHours - 6) / 4) * 100)}%`,
                                    }}
                                />
                                <span className="hv-slider-name">Target Sleep</span>
                                <span
                                    className="hv-slider-value"
                                    style={{
                                        color:
                                            ((targetSleepHours - 6) / 4) * 100 > 78
                                                ? 'var(--hv-ink-grad)'
                                                : 'var(--hv-text)',
                                    }}
                                >
                                    {targetSleepHours} hrs
                                </span>
                                <input
                                    type="range"
                                    aria-label="Target sleep hours"
                                    min="6.0"
                                    max="10.0"
                                    step="0.5"
                                    value={targetSleepHours}
                                    onChange={(e) => setTargetSleepHours(Number(e.target.value))}
                                />
                            </div>

                            <div className="hv-slider">
                                <div
                                    className="hv-slider-fill"
                                    style={{
                                        width: `${Math.max(34, ((targetWaterLiters - 1.5) / 3.5) * 100)}%`,
                                    }}
                                />
                                <span className="hv-slider-name">Target Water</span>
                                <span
                                    className="hv-slider-value"
                                    style={{
                                        color:
                                            ((targetWaterLiters - 1.5) / 3.5) * 100 > 78
                                                ? 'var(--hv-ink-grad)'
                                                : 'var(--hv-text)',
                                    }}
                                >
                                    {targetWaterLiters} L
                                </span>
                                <input
                                    type="range"
                                    aria-label="Target water intake in liters"
                                    min="1.5"
                                    max="5.0"
                                    step="0.5"
                                    value={targetWaterLiters}
                                    onChange={(e) => setTargetWaterLiters(Number(e.target.value))}
                                />
                            </div>
                        </div>
                    </SectionCard>
                )

            case 'ai-settings':
                return (
                    <SectionCard
                        key="ai-settings"
                        title="AI Assistant Preferences"
                        subtitle="Customize coaching response tone, depth, and timing hints."
                        icon={<Brain className="w-4 h-4" />}
                    >
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label
                                    htmlFor="settings-ai-tone"
                                    className="text-xs text-[var(--hv-mute)] font-medium block"
                                >
                                    Response Style
                                </label>
                                <select
                                    id="settings-ai-tone"
                                    value={aiPersonality}
                                    onChange={(e) => setAiPersonality(e.target.value)}
                                    className="h-10 w-full rounded-[40px] border border-[var(--hv-input-border)] bg-[var(--hv-input-bg)] px-4 text-sm text-[var(--hv-text)] focus:outline-none focus-visible:border-[var(--hv-ring)]"
                                >
                                    {['Direct & Concise', 'Supportive Coach', 'Analytical'].map((p) => (
                                        <option key={p} value={p} className="bg-[var(--popover)] text-[var(--popover-foreground)]">
                                            {p}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label
                                    htmlFor="settings-ai-depth"
                                    className="text-xs text-[var(--hv-mute)] font-medium block"
                                >
                                    Detail Level
                                </label>
                                <select
                                    id="settings-ai-depth"
                                    value={aiDepth}
                                    onChange={(e) => setAiDepth(e.target.value)}
                                    className="h-10 w-full rounded-[40px] border border-[var(--hv-input-border)] bg-[var(--hv-input-bg)] px-4 text-sm text-[var(--hv-text)] focus:outline-none focus-visible:border-[var(--hv-ring)]"
                                >
                                    {['Beginner', 'Intermediate', 'Detailed'].map((d) => (
                                        <option key={d} value={d} className="bg-[var(--popover)] text-[var(--popover-foreground)]">
                                            {d}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex items-center justify-between md:col-span-2 border-t border-[var(--hv-line)] pt-4 gap-3">
                                <div>
                                    <span className="text-sm font-semibold text-[var(--hv-text)] block">
                                        Timing Suggestions
                                    </span>
                                    <span className="text-xs text-[var(--hv-mute)] block">
                                        Suggest supplement timing adjustments based on logged routines
                                    </span>
                                </div>
                                <Toggle
                                    checked={predictiveRecommendations}
                                    onChange={setPredictiveRecommendations}
                                    label="Toggle timing suggestions"
                                />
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
                        icon={<Bell className="w-4 h-4" />}
                    >
                        <div className="space-y-4">
                            {isPushSupported && (
                                <div className="flex items-center justify-between gap-3">
                                    <div>
                                        <span className="text-sm font-semibold text-[var(--hv-text)] block">
                                            Push Notifications
                                        </span>
                                        <span className="text-xs text-[var(--hv-mute)] block">
                                            Receive scheduled supplement reminders in your browser
                                        </span>
                                    </div>
                                    <Toggle
                                        checked={isPushEnabled}
                                        onChange={() => void togglePush()}
                                        label="Toggle push notifications"
                                    />
                                </div>
                            )}

                            <div className="flex items-center justify-between border-t border-[var(--hv-line)] pt-4 gap-3">
                                <div>
                                    <span className="text-sm font-semibold text-[var(--hv-text)] block">
                                        Dose Reminders
                                    </span>
                                    <span className="text-xs text-[var(--hv-mute)] block">
                                        Remind when morning or evening doses are due
                                    </span>
                                </div>
                                <Toggle
                                    checked={supplementReminders}
                                    onChange={setSupplementReminders}
                                    label="Toggle dose reminders"
                                />
                            </div>

                            <div className="flex items-center justify-between border-t border-[var(--hv-line)] pt-4 gap-3">
                                <div>
                                    <span className="text-sm font-semibold text-[var(--hv-text)] block">
                                        Quiet Hours
                                    </span>
                                    <span className="text-xs text-[var(--hv-mute)] block">
                                        Mute non-urgent notifications from 10:00 PM to 7:00 AM
                                    </span>
                                </div>
                                <Toggle
                                    checked={quietHoursEnabled}
                                    onChange={setQuietHoursEnabled}
                                    label="Toggle quiet hours"
                                />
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
                        icon={<Shield className="w-4 h-4" />}
                    >
                        <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <span className="text-sm font-semibold text-[var(--hv-text)] block">
                                    Public Profile Visibility
                                </span>
                                <span className="text-xs text-[var(--hv-mute)] block break-all">
                                    Allow others to view your public profile at /u/{userName || 'username'}
                                </span>
                            </div>
                            <Toggle
                                checked={publicProfile}
                                onChange={setPublicProfile}
                                label="Toggle public profile visibility"
                            />
                        </div>
                    </SectionCard>
                )

            case 'labs':
                return (
                    <SectionCard
                        key="labs"
                        title="Labs Preferences"
                        subtitle="Reference range display mode."
                        icon={<FlaskConical className="w-4 h-4" />}
                    >
                        <div className="space-y-1.5 max-w-sm">
                            <label
                                htmlFor="settings-lab-range-style"
                                className="text-xs text-[var(--hv-mute)] font-medium block"
                            >
                                Reference Range Style
                            </label>
                            <select
                                id="settings-lab-range-style"
                                value={referenceRangeStyle}
                                onChange={(e) =>
                                    setReferenceRangeStyle(
                                        e.target.value as 'Standard Clinical' | 'Optimal Range'
                                    )
                                }
                                className="h-10 w-full rounded-[40px] border border-[var(--hv-input-border)] bg-[var(--hv-input-bg)] px-4 text-sm text-[var(--hv-text)] focus:outline-none focus-visible:border-[var(--hv-ring)]"
                            >
                                <option value="Optimal Range" className="bg-[var(--popover)] text-[var(--popover-foreground)]">
                                    Optimal Target Ranges
                                </option>
                                <option value="Standard Clinical" className="bg-[var(--popover)] text-[var(--popover-foreground)]">
                                    Standard Lab Ranges
                                </option>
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
                        icon={<Download className="w-4 h-4" />}
                    >
                        <div className="space-y-5">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                                <button
                                    type="button"
                                    onClick={() => handleCsvExport('logs')}
                                    disabled={isExporting !== null}
                                    className="p-4 bg-[var(--hv-card)] border border-[var(--hv-line)] hover:bg-[var(--hv-card-hover)] rounded-[22px] text-left space-y-1 cursor-pointer transition-colors"
                                >
                                    <span className="text-sm font-semibold text-[var(--hv-text)] block">
                                        Dosage Logs
                                    </span>
                                    <span className="text-[var(--hv-mute)] block">Download CSV</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleCsvExport('biomarkers')}
                                    disabled={isExporting !== null}
                                    className="p-4 bg-[var(--hv-card)] border border-[var(--hv-line)] hover:bg-[var(--hv-card-hover)] rounded-[22px] text-left space-y-1 cursor-pointer transition-colors"
                                >
                                    <span className="text-sm font-semibold text-[var(--hv-text)] block">
                                        Biomarkers
                                    </span>
                                    <span className="text-[var(--hv-mute)] block">Download CSV</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleCsvExport('scores')}
                                    disabled={isExporting !== null}
                                    className="p-4 bg-[var(--hv-card)] border border-[var(--hv-line)] hover:bg-[var(--hv-card-hover)] rounded-[22px] text-left space-y-1 cursor-pointer transition-colors"
                                >
                                    <span className="text-sm font-semibold text-[var(--hv-text)] block">
                                        Check-in Scores
                                    </span>
                                    <span className="text-[var(--hv-mute)] block">Download CSV</span>
                                </button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-3 border-t border-[var(--hv-line)]">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={triggerBackup}
                                    className="h-11"
                                >
                                    <Download className="w-4 h-4 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                                    <span>Download backup (JSON)</span>
                                </Button>

                                <div className="relative h-11 rounded-[40px] border border-[var(--hv-pill-border)] bg-[var(--hv-pill-bg)] hover:bg-[var(--hv-card-hover)] flex items-center justify-center gap-2 cursor-pointer transition-colors">
                                    <Upload className="w-4 h-4 text-[var(--hv-accent-warm)]" aria-hidden="true" />
                                    <span className="text-sm font-semibold text-[var(--hv-text)]">
                                        Restore backup (JSON)
                                    </span>
                                    <input
                                        type="file"
                                        accept=".json"
                                        aria-label="Restore settings backup JSON file"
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
                        subtitle="Accent highlight and font scale."
                        icon={<Palette className="w-4 h-4" />}
                    >
                        <div className="space-y-5">
                            <div className="space-y-2.5">
                                <span className="text-xs text-[var(--hv-mute)] font-medium block">
                                    Accent Highlight
                                </span>
                                <div className="flex items-center gap-3">
                                    {ACCENT_COLORS.map((color) => (
                                        <button
                                            type="button"
                                            key={color.name}
                                            onClick={() => {
                                                setAccentColor(color.name)
                                                persistLocalAppearance(color.name, fontScale)
                                                showToast(`Accent set to ${color.name}`)
                                            }}
                                            style={{
                                                borderColor:
                                                    color.name === accentColor
                                                        ? color.color
                                                        : 'var(--hv-border-strong)',
                                            }}
                                            className="w-10 h-10 rounded-full border-2 p-1 flex items-center justify-center cursor-pointer bg-[var(--hv-card)]"
                                            aria-label={color.name}
                                            aria-pressed={color.name === accentColor}
                                        >
                                            <span
                                                style={{ backgroundColor: color.color }}
                                                className="w-full h-full rounded-full"
                                            />
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="hv-slider">
                                <div
                                    className="hv-slider-fill"
                                    style={{
                                        width: `${Math.max(34, ((fontScale - 0.85) / 0.3) * 100)}%`,
                                    }}
                                />
                                <span className="hv-slider-name">Font Scale</span>
                                <span
                                    className="hv-slider-value"
                                    style={{
                                        color:
                                            ((fontScale - 0.85) / 0.3) * 100 > 78
                                                ? 'var(--hv-ink-grad)'
                                                : 'var(--hv-text)',
                                    }}
                                >
                                    {fontScale.toFixed(2)}x
                                </span>
                                <input
                                    type="range"
                                    aria-label="Font scale"
                                    min="0.85"
                                    max="1.15"
                                    step="0.05"
                                    value={fontScale}
                                    onChange={(e) => {
                                        const next = Number(e.target.value)
                                        setFontScale(next)
                                        persistLocalAppearance(accentColor, next)
                                    }}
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
                        icon={<Wrench className="w-4 h-4" />}
                    >
                        <div className="space-y-4">
                            <div className="p-4 rounded-[22px] bg-[var(--hv-card)] border border-[var(--hv-line)] space-y-2 text-xs">
                                <p className="text-sm font-semibold text-[var(--hv-text)]">Local Browser Storage</p>
                                <p className="text-[var(--hv-mute)] leading-relaxed">
                                    These actions only affect preferences cached in this browser (theme choices, font scale, and local progress photos). Your cloud-synced supplement logs, schedules, and lab entries will not be deleted.
                                </p>
                            </div>

                            <div className="flex flex-wrap gap-3">
                                <Button
                                    type="button"
                                    variant="destructive"
                                    onClick={() => setDangerZoneAction('reset')}
                                >
                                    Reset local preferences
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setDangerZoneAction('clear_cache')}
                                >
                                    Clear local cache
                                </Button>
                            </div>
                        </div>
                    </SectionCard>
                )

            case 'about':
                return (
                    <SectionCard
                        key="about"
                        title="About SuppSync"
                        icon={<Info className="w-4 h-4" />}
                    >
                        <div className="space-y-4">
                            <p className="text-xs text-[var(--hv-mute)] leading-relaxed">
                                SuppSync helps you log daily supplement intake, review adherence trends, and track lab results in one place. It does not provide medical advice or diagnosis.
                            </p>

                            <div className="flex flex-wrap gap-4 text-xs font-semibold text-[var(--hv-accent-ink)] pt-3 border-t border-[var(--hv-line)]">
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
                        title="Could not load settings"
                        message={loadError}
                        onRetry={() => void loadUserSettings()}
                    />
                </PageContainer>
            </Window>
        )
    }

    return (
        <Window strong>
            <PageContainer
                style={{ fontSize: `${fontScale}rem` }}
                className="space-y-6 text-[var(--hv-text)] relative"
            >
                <PageHeader
                    title={
                        <span className="inline-flex items-center gap-2.5">
                            <Settings className="w-6 h-6 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                            <span>Settings</span>
                        </span>
                    }
                    subtitle="Configure your profile, devices, notifications, appearance, and data exports."
                    actions={
                        <div
                            className={cn(
                                'px-3.5 py-1.5 rounded-full flex items-center gap-1.5 text-xs font-semibold border',
                                saveStatus === 'failed'
                                    ? 'bg-[var(--hv-destructive-bg)] border-[var(--hv-destructive-border)] text-[var(--hv-destructive-text)]'
                                    : saveStatus === 'saving'
                                    ? 'bg-[var(--hv-pill-bg)] border-[var(--hv-pill-border)] text-[var(--hv-text)]'
                                    : 'bg-[var(--hv-badge-bg)] border-[var(--hv-badge-border)] text-[var(--hv-accent-ink)]'
                            )}
                        >
                            {saveStatus === 'saving' && (
                                <>
                                    <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                    <span>Saving...</span>
                                </>
                            )}
                            {saveStatus === 'saved' && (
                                <>
                                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Saved</span>
                                </>
                            )}
                            {saveStatus === 'failed' && (
                                <>
                                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Save failed</span>
                                </>
                            )}
                        </div>
                    }
                />

                <div className="flex flex-col lg:flex-row gap-6 items-start">
                    {/* Left Navigation */}
                    <div className="w-full lg:w-72 shrink-0 lg:sticky lg:top-6 h-fit space-y-4">
                        <div className="relative">
                            <Search
                                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--hv-mute)]"
                                aria-hidden="true"
                            />
                            <Input
                                ref={searchInputRef}
                                type="text"
                                aria-label="Search settings"
                                placeholder="Search settings..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="pl-10 pr-9"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--hv-mute)] hover:text-[var(--hv-text)] cursor-pointer"
                                    aria-label="Clear search"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>

                        {/* Mobile/Tablet (<=1023px / <=900px) Section Switcher */}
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
                                    className="h-10 w-full rounded-[40px] border border-[var(--hv-input-border)] bg-[var(--hv-input-bg)] px-4 text-sm font-semibold text-[var(--hv-text)] focus:outline-none focus-visible:border-[var(--hv-ring)]"
                                >
                                    {CATEGORIES.map((cat) => (
                                        <option
                                            key={cat.id}
                                            value={cat.id}
                                            className="bg-[var(--popover)] text-[var(--popover-foreground)]"
                                        >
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
                                                    'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border whitespace-nowrap transition-colors cursor-pointer shrink-0',
                                                    isActive
                                                        ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)] border-[var(--hv-btn-bg)]'
                                                        : 'bg-[var(--hv-pill-bg)] text-[var(--hv-text)] border-[var(--hv-pill-border)] hover:bg-[var(--hv-card-hover)]'
                                                )}
                                            >
                                                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                                                <span>{cat.label}</span>
                                            </button>
                                        )
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Desktop Section List */}
                        <div className="hidden lg:block bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-[28px] p-2.5 space-y-1">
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
                                            'w-full flex items-center gap-3 px-3.5 py-2.5 rounded-full text-left transition-colors text-xs font-semibold cursor-pointer',
                                            isActive
                                                ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)]'
                                                : 'text-[var(--hv-mute)] hover:text-[var(--hv-text)] hover:bg-[var(--hv-pill-bg)]'
                                        )}
                                    >
                                        <Icon
                                            className={cn(
                                                'w-4 h-4 shrink-0',
                                                isActive ? 'text-[var(--hv-btn-ink)]' : accentEntry.textClass
                                            )}
                                            aria-hidden="true"
                                        />
                                        <span className="truncate">{cat.label}</span>
                                    </button>
                                )
                            })}
                        </div>

                        {/* Cloud Sync Status */}
                        <SectionCard padding="sm" className="text-xs">
                            <div className="flex items-center gap-2 border-b border-[var(--hv-line)] pb-2.5 mb-2.5">
                                <Activity className="w-4 h-4 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                                <span className="font-semibold text-[var(--hv-text)]">Cloud Sync</span>
                            </div>
                            <div className="space-y-2 text-[var(--hv-mute)]">
                                <div className="flex justify-between items-center">
                                    <span>Account session</span>
                                    <span
                                        className={cn(
                                            'font-semibold flex items-center gap-1',
                                            userId ? 'text-[var(--hv-accent-warm)]' : 'text-[var(--hv-mute)]'
                                        )}
                                    >
                                        <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
                                        {userId ? 'Signed in' : 'Signed out'}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span>Notifications</span>
                                    <span
                                        className={
                                            isPushEnabled ? 'text-[var(--hv-accent-ink)] font-semibold' : 'text-[var(--hv-mute)]'
                                        }
                                    >
                                        {isPushEnabled ? 'Enabled' : 'Off'}
                                    </span>
                                </div>
                            </div>
                        </SectionCard>
                    </div>

                    {/* Active Section Panel (Strictly One Section at a Time unless searching) */}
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
                                        Clear search
                                    </Button>
                                }
                            />
                        ) : (
                            sectionsToRender.map((id) => renderSection(id))
                        )}
                    </div>
                </div>
            </PageContainer>

            {/* Destructive Action Confirmation Modal */}
            {dangerZoneAction !== null && (
                <div className="fixed inset-0 bg-[var(--hv-overlay)] z-50 flex items-center justify-center p-4">
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Confirm local reset action"
                        className="hv-glass hv-strong p-6 rounded-[28px] max-w-sm w-full space-y-4 text-[var(--hv-text)]"
                    >
                        <div className="text-center space-y-2">
                            <div className="mx-auto size-11 rounded-full bg-[var(--hv-destructive-bg)] border border-[var(--hv-destructive-border)] flex items-center justify-center text-[var(--hv-destructive-text)]">
                                <ShieldAlert className="w-5 h-5" aria-hidden="true" />
                            </div>
                            <h3 className="text-base font-bold text-[var(--hv-text)]">
                                {dangerZoneAction === 'reset'
                                    ? 'Reset local preferences?'
                                    : 'Clear local cache?'}
                            </h3>
                            <p className="text-xs text-[var(--hv-mute)] leading-relaxed">
                                {dangerZoneAction === 'reset'
                                    ? 'You will lose all locally saved display preferences, cover theme settings, and local progress photos in this browser, and the page will reload. Cloud-synced supplement logs and lab entries are unaffected.'
                                    : 'You will lose your cached accent highlight and font scale settings stored in this browser.'}
                            </p>
                        </div>

                        <div className="flex gap-2.5">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setDangerZoneAction(null)}
                                className="flex-1 h-10"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                variant="destructive"
                                onClick={handleConfirmDangerAction}
                                className="flex-1 h-10"
                            >
                                Confirm
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {isSigningOut && (
                <div className="fixed inset-0 bg-[var(--hv-overlay)] z-50 flex items-center justify-center p-4">
                    <div className="hv-glass hv-strong text-center space-y-3 rounded-[28px] px-8 py-6">
                        <RefreshCw className="w-7 h-7 text-[var(--hv-accent-ink)] animate-spin mx-auto" />
                        <p className="text-xs font-semibold text-[var(--hv-text)]">Signing out...</p>
                    </div>
                </div>
            )}
        </Window>
    )
}
