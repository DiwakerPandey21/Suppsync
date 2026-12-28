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
    ShieldCheck,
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
} from 'lucide-react'
import { cn } from '@/lib/utils'
import Link from 'next/link'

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
    { name: 'Wine', class: 'text-[#7B1928]', color: '#7B1928' },
    { name: 'Ember', class: 'text-[#CF2D20]', color: '#CF2D20' },
    { name: 'DeepEmber', class: 'text-[#A82117]', color: '#A82117' },
    { name: 'GlacierTeal', class: 'text-[#1B6B78]', color: '#1B6B78' },
    { name: 'BlushDeep', class: 'text-[#9E5847]', color: '#9E5847' },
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
    const [referenceRangeStyle, setReferenceRangeStyle] = useState<'Standard Clinical' | 'Optimal Range'>('Optimal Range')

    // Export & Feedback
    const [isExporting, setIsExporting] = useState<string | null>(null)
    const [toastMessage, setToastMessage] = useState<string | null>(null)
    const [isSigningOut, setIsSigningOut] = useState(false)
    const [dangerZoneAction, setDangerZoneAction] = useState<'reset' | 'clear_cache' | null>(null)

    const searchInputRef = useRef<HTMLInputElement>(null)
    const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({})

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

                const { data: profile } = await supabase
                    .from('profiles')
                    .select('display_name, username, bio, is_public, created_at')
                    .eq('id', user.id)
                    .maybeSingle()

                if (profile) {
                    setDisplayName(profile.display_name || '')
                    setUserName(profile.username || '')
                    setUserBio(profile.bio || '')
                    setPublicProfile(Boolean(profile.is_public))
                    if (profile.created_at) {
                        const date = new Date(profile.created_at)
                        if (Number.isFinite(date.getTime())) {
                            setMemberSince(date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }))
                        }
                    }
                }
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

        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault()
                searchInputRef.current?.focus()
            }
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [supabase, checkPushSubscription])

    useEffect(() => {
        if (!isMounted) return
        const handleScroll = () => {
            const scrollPos = window.scrollY + 160
            for (const key of Object.keys(sectionRefs.current)) {
                const el = sectionRefs.current[key]
                if (el) {
                    const top = el.offsetTop
                    const height = el.offsetHeight
                    if (scrollPos >= top && scrollPos < top + height) {
                        setActiveSection(key)
                        break
                    }
                }
            }
        }
        window.addEventListener('scroll', handleScroll)
        return () => window.removeEventListener('scroll', handleScroll)
    }, [isMounted])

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
                        .map((s) => `${s.record_date},${s.energy_score ?? ''},${s.focus_score ?? ''},${s.sleep_score ?? ''}`)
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

    const scrollToSection = (id: string) => {
        setActiveSection(id)
        sectionRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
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
            { id: 'account', label: 'Account Profile', icon: User, desc: 'Display profile and password' },
            { id: 'security', label: 'Security & Session', icon: Lock, desc: 'Session status and sign out' },
            { id: 'wearables', label: 'Connected Devices', icon: Smartphone, desc: 'Web Bluetooth and wearable catalog' },
            { id: 'health-goals', label: 'Health & Goals', icon: Target, desc: 'Daily targets and units' },
            { id: 'ai-settings', label: 'Assistant Settings', icon: Brain, desc: 'Coaching tone and depth' },
            { id: 'notifications', label: 'Notifications', icon: Bell, desc: 'Push reminders and quiet hours' },
            { id: 'privacy', label: 'Privacy', icon: Shield, desc: 'Profile visibility and data consent' },
            { id: 'labs', label: 'Labs Preferences', icon: FlaskConical, desc: 'Reference range style' },
            { id: 'export', label: 'Export & Backup', icon: Download, desc: 'CSV exports and JSON backups' },
            { id: 'personalization', label: 'Appearance', icon: Palette, desc: 'Accent colors and font scale' },
            { id: 'about', label: 'About SuppSync', icon: Info, desc: 'Legal policies and disclaimers' },
        ],
        []
    )

    const filteredCategories = useMemo(() => {
        if (!searchQuery) return CATEGORIES
        return CATEGORIES.filter(
            (c) =>
                c.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
                c.desc.toLowerCase().includes(searchQuery.toLowerCase())
        )
    }, [CATEGORIES, searchQuery])

    const isMatched = (text: string) => {
        if (!searchQuery) return false
        return text.toLowerCase().includes(searchQuery.toLowerCase())
    }

    if (!isMounted) return null

    const accentClass = ACCENT_COLORS.find((c) => c.name === accentColor) || ACCENT_COLORS[0]
    const connectedDevices = activeDevices.filter((d) => d.connectionStatus === 'Connected')

    return (
        <div
            style={{ fontSize: `${fontScale}rem` }}
            className="flex min-h-screen flex-col lg:flex-row gap-8 py-6 pb-32 text-[#7B1928] max-w-7xl mx-auto w-full relative"
        >
            {toastMessage && (
                <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[9999] bg-[#7B1928] border border-[#3D0B13]/20 px-5 py-2.5 rounded-xl flex items-center space-x-2 shadow-2xl text-xs font-medium text-[#F8ECE1]">
                    <Check className="w-4 h-4 text-[#E5F9FC] shrink-0" />
                    <span>{toastMessage}</span>
                </div>
            )}

            {/* Left Navigation */}
            <div className="w-full lg:w-72 shrink-0 lg:sticky lg:top-8 h-fit space-y-5">
                <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8B313C]" />
                    <input
                        ref={searchInputRef}
                        type="text"
                        placeholder="Search settings... (Ctrl+K)"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-white border border-[rgba(123,25,40,0.55)] focus:border-[#CF2D20] rounded-xl pl-10 pr-8 py-2.5 text-xs text-[#7B1928] placeholder:text-[#8B313C] focus:outline-none focus:ring-2 focus:ring-[#CF2D20]/30"
                    />
                    {searchQuery && (
                        <button
                            onClick={() => setSearchQuery('')}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8B313C] hover:text-[#7B1928] cursor-pointer"
                            aria-label="Clear search"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>

                <div className="hidden lg:block bg-[#FBF5EE] border border-[#7B1928]/15 rounded-2xl p-3 space-y-1 shadow-xs">
                    {filteredCategories.map((cat) => {
                        const Icon = cat.icon
                        const isActive = activeSection === cat.id
                        return (
                            <button
                                key={cat.id}
                                onClick={() => scrollToSection(cat.id)}
                                className={cn(
                                    'w-full flex items-center space-x-3 px-3 py-2 rounded-xl text-left transition-colors text-xs font-medium cursor-pointer',
                                    isActive
                                        ? 'bg-[#7B1928] text-[#F8ECE1]'
                                        : 'text-[#8B313C] hover:text-[#7B1928] hover:bg-[#E5F9FC]'
                                )}
                            >
                                <Icon className={cn('w-4 h-4', isActive ? 'text-[#E5F9FC]' : accentClass.class)} />
                                <span className="truncate">{cat.label}</span>
                            </button>
                        )
                    })}
                </div>

                <div className="bg-[#FBF5EE] border border-[#7B1928]/15 rounded-2xl p-4 space-y-3 text-xs shadow-xs">
                    <div className="flex items-center space-x-2 border-b border-[#7B1928]/12 pb-2.5">
                        <Activity className="w-4 h-4 text-[#1B6B78]" />
                        <span className="font-semibold text-[#7B1928]">Sync Status</span>
                    </div>

                    <div className="space-y-2 text-[#8B313C]">
                        <div className="flex justify-between items-center">
                            <span>Session</span>
                            <span className={userId ? 'text-[#1B6B78] font-semibold flex items-center' : 'text-[#8B313C]'}>
                                <Wifi className="w-3.5 h-3.5 mr-1" /> {userId ? 'Signed in' : 'Signed out'}
                            </span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span>Notifications</span>
                            <span className={isPushEnabled ? 'text-[#1B6B78] font-semibold' : 'text-[#8B313C]'}>
                                {isPushEnabled ? 'Enabled' : 'Off'}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-grow space-y-6 max-w-4xl min-w-0">
                <div className="p-5 bg-[#FBF5EE] border border-[#7B1928]/15 rounded-2xl space-y-4 shadow-xs">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center space-x-2.5">
                            <Settings className="w-5 h-5 text-[#7B1928]" />
                            <h1 className="text-lg font-bold text-[#7B1928]">Settings</h1>
                        </div>

                        {/* Inline Save Status Pill (never overlaps mobile header) */}
                        <div
                            className={cn(
                                'px-3 py-1 rounded-full flex items-center space-x-1.5 text-[11px] font-semibold border',
                                saveStatus === 'failed'
                                    ? 'bg-[#CF2D20]/10 border-[#CF2D20]/30 text-[#A82117]'
                                    : saveStatus === 'saving'
                                    ? 'bg-[#F3DDD4] border-[#7B1928]/20 text-[#7B1928]'
                                    : 'bg-[#E5F9FC] border-[#1B6B78]/25 text-[#1B6B78]'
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
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-medium">
                        <button
                            onClick={() => handleCsvExport('logs')}
                            className="h-10 bg-[#F8ECE1] border border-[#7B1928]/15 hover:bg-[#E5F9FC] rounded-xl flex items-center justify-center space-x-1.5 text-[#7B1928] cursor-pointer"
                        >
                            <Download className="w-3.5 h-3.5 text-[#1B6B78]" />
                            <span>Export Logs</span>
                        </button>
                        <button
                            onClick={triggerBackup}
                            className="h-10 bg-[#F8ECE1] border border-[#7B1928]/15 hover:bg-[#E5F9FC] rounded-xl flex items-center justify-center space-x-1.5 text-[#7B1928] cursor-pointer"
                        >
                            <Upload className="w-3.5 h-3.5 text-[#7B1928]" />
                            <span>Backup JSON</span>
                        </button>
                        <button
                            onClick={() => scrollToSection('wearables')}
                            className="h-10 bg-[#F8ECE1] border border-[#7B1928]/15 hover:bg-[#E5F9FC] rounded-xl flex items-center justify-center space-x-1.5 text-[#7B1928] cursor-pointer"
                        >
                            <Smartphone className="w-3.5 h-3.5 text-[#A82117]" />
                            <span>Devices</span>
                        </button>
                        <button
                            onClick={() => scrollToSection('security')}
                            className="h-10 bg-[#F8ECE1] border border-[#7B1928]/15 hover:bg-[#E5F9FC] rounded-xl flex items-center justify-center space-x-1.5 text-[#7B1928] cursor-pointer"
                        >
                            <ShieldCheck className="w-3.5 h-3.5 text-[#1B6B78]" />
                            <span>Security</span>
                        </button>
                    </div>
                </div>

                {/* 1. Account Profile */}
                <div
                    ref={(el) => {
                        sectionRefs.current['account'] = el
                    }}
                    className={cn(
                        'p-6 rounded-2xl border space-y-5 transition-colors shadow-xs',
                        searchQuery && !isMatched('account') && !isMatched('profile')
                            ? 'bg-[#F3DDD4]/45 border-[#7B1928]/15'
                            : 'bg-[#FBF5EE] border-[#7B1928]/15'
                    )}
                >
                    <div className="border-b border-[#7B1928]/12 pb-3">
                        <h2 className="text-sm font-bold text-[#7B1928]">Account Profile</h2>
                        <p className="text-xs text-[#8B313C] mt-0.5">
                            Manage your display profile, username, and password
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-xs text-[#8B313C] font-medium block">Display Name</label>
                            <input
                                type="text"
                                value={displayName}
                                onChange={(e) => setDisplayName(e.target.value)}
                                className="w-full bg-white border border-[rgba(123,25,40,0.55)] focus:border-[#CF2D20] rounded-xl px-3.5 py-2 text-xs text-[#7B1928] placeholder:text-[#8B313C] focus:outline-none focus:ring-2 focus:ring-[#CF2D20]/30"
                                placeholder="Display name"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs text-[#8B313C] font-medium block">Username</label>
                            <input
                                type="text"
                                value={userName}
                                onChange={(e) => setUserName(e.target.value)}
                                className="w-full bg-white border border-[rgba(123,25,40,0.55)] focus:border-[#CF2D20] rounded-xl px-3.5 py-2 text-xs text-[#7B1928] placeholder:text-[#8B313C] focus:outline-none focus:ring-2 focus:ring-[#CF2D20]/30"
                                placeholder="username"
                            />
                        </div>

                        <div className="space-y-1.5 md:col-span-2">
                            <label className="text-xs text-[#8B313C] font-medium block">Bio</label>
                            <textarea
                                value={userBio}
                                onChange={(e) => setUserBio(e.target.value)}
                                className="w-full bg-white border border-[rgba(123,25,40,0.55)] focus:border-[#CF2D20] rounded-xl p-3 text-xs text-[#7B1928] placeholder:text-[#8B313C] focus:outline-none focus:ring-2 focus:ring-[#CF2D20]/30 min-h-[70px]"
                                placeholder="Training focus or goals..."
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs text-[#8B313C] font-medium block">Email Address</label>
                            <input
                                type="email"
                                value={email}
                                disabled
                                className="w-full bg-[#F3DDD4]/70 border border-[#7B1928]/25 text-[#8B313C] rounded-xl px-3.5 py-2 text-xs cursor-not-allowed"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs text-[#8B313C] font-medium block">
                                New Password (optional)
                            </label>
                            <div className="relative">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    className="w-full bg-white border border-[rgba(123,25,40,0.55)] focus:border-[#CF2D20] rounded-xl pl-3.5 pr-10 py-2 text-xs text-[#7B1928] placeholder:text-[#8B313C] focus:outline-none focus:ring-2 focus:ring-[#CF2D20]/30"
                                    placeholder="Minimum 6 characters"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8B313C] hover:text-[#7B1928] cursor-pointer"
                                    aria-label="Toggle password visibility"
                                >
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-between items-center pt-3 border-t border-[#7B1928]/12 gap-3 flex-wrap">
                        <span className="text-xs text-[#8B313C]">Member since {memberSince}</span>
                        <button
                            onClick={saveProfileData}
                            className="bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] text-xs font-semibold px-4 py-2 rounded-xl flex items-center space-x-1.5 cursor-pointer"
                        >
                            <Save className="w-3.5 h-3.5" />
                            <span>Save Changes</span>
                        </button>
                    </div>
                </div>

                {/* 2. Security & Session */}
                <div
                    ref={(el) => {
                        sectionRefs.current['security'] = el
                    }}
                    className={cn(
                        'p-6 rounded-2xl border space-y-5 shadow-xs',
                        searchQuery && !isMatched('security') && !isMatched('session')
                            ? 'bg-[#F3DDD4]/45 border-[#7B1928]/15'
                            : 'bg-[#FBF5EE] border-[#7B1928]/15'
                    )}
                >
                    <div className="border-b border-[#7B1928]/12 pb-3">
                        <h2 className="text-sm font-bold text-[#7B1928]">Security &amp; Session</h2>
                        <p className="text-xs text-[#8B313C] mt-0.5">
                            Authentication is managed via Supabase Auth
                        </p>
                    </div>

                    <div className="p-4 bg-[#F8ECE1] border border-[#7B1928]/15 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                            <span className="text-xs font-semibold text-[#7B1928] block">Current Browser Session</span>
                            <span className="text-xs text-[#8B313C] block mt-0.5 truncate">
                                {email ? `Authenticated as ${email}` : 'Not currently signed in'}
                            </span>
                        </div>
                        <button
                            onClick={handleSignOut}
                            disabled={isSigningOut}
                            className="px-4 py-2 bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] rounded-xl text-xs font-semibold flex items-center space-x-1.5 cursor-pointer shrink-0 w-fit"
                        >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>Sign Out</span>
                        </button>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-[#7B1928]/12 text-xs">
                        <button
                            onClick={() => setDangerZoneAction('reset')}
                            className="px-3.5 py-2 bg-[#F8ECE1] hover:bg-[#E5F9FC] border border-[#7B1928]/20 text-[#7B1928] font-medium rounded-xl cursor-pointer"
                        >
                            Reset Local Preferences
                        </button>
                        <button
                            onClick={() => setDangerZoneAction('clear_cache')}
                            className="px-3.5 py-2 bg-[#F8ECE1] hover:bg-[#E5F9FC] border border-[#7B1928]/20 text-[#7B1928] font-medium rounded-xl cursor-pointer"
                        >
                            Clear Local Cache
                        </button>
                    </div>
                </div>

                {/* 3. Connected Wearables */}
                <div
                    ref={(el) => {
                        sectionRefs.current['wearables'] = el
                    }}
                    className={cn(
                        'p-6 rounded-2xl border space-y-5 shadow-xs',
                        searchQuery && !isMatched('wearables') && !isMatched('device')
                            ? 'bg-[#F3DDD4]/45 border-[#7B1928]/15'
                            : 'bg-[#FBF5EE] border-[#7B1928]/15'
                    )}
                >
                    <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-[#7B1928]/12 pb-3 gap-3">
                        <div>
                            <h2 className="text-sm font-bold text-[#7B1928]">Connected Devices &amp; Wearables</h2>
                            <p className="text-xs text-[#8B313C] mt-0.5">
                                Connect Web Bluetooth sensors or preview supported device integrations
                            </p>
                        </div>

                        <div className="flex bg-[#F8ECE1] p-1 border border-[#7B1928]/15 rounded-xl text-xs font-medium overflow-x-auto">
                            {(['active', 'marketplace', 'metrics', 'logs'] as const).map((tab) => (
                                <button
                                    key={tab}
                                    onClick={() => setWearablesTab(tab)}
                                    className={cn(
                                        'px-3 py-1 rounded-lg capitalize cursor-pointer whitespace-nowrap',
                                        wearablesTab === tab
                                            ? 'bg-[#7B1928] text-[#F8ECE1]'
                                            : 'text-[#8B313C] hover:text-[#7B1928]'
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
                    </div>

                    {wearablesTab === 'active' && (
                        <div>
                            {connectedDevices.length === 0 ? (
                                <div className="p-8 border border-dashed border-[#7B1928]/25 bg-[#F8ECE1]/60 rounded-xl text-center space-y-3">
                                    <Smartphone className="w-6 h-6 text-[#8B313C] mx-auto" />
                                    <p className="text-xs text-[#8B313C]">
                                        No devices connected. Browse the Catalog tab to connect a Web Bluetooth sensor or simulator.
                                    </p>
                                    <button
                                        onClick={() => setWearablesTab('marketplace')}
                                        className="px-4 py-2 bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] rounded-xl text-xs font-semibold cursor-pointer"
                                    >
                                        Browse Catalog
                                    </button>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {connectedDevices.map((device) => (
                                        <div
                                            key={device.id}
                                            className="p-4 bg-[#F8ECE1] border border-[#7B1928]/15 rounded-xl space-y-3"
                                        >
                                            <div className="flex justify-between items-start gap-2">
                                                <div>
                                                    <span className="text-xs font-bold text-[#7B1928] block">
                                                        {device.name}
                                                    </span>
                                                    <span className="text-[11px] text-[#8B313C]">
                                                        {device.manufacturer}
                                                    </span>
                                                </div>
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold border border-[#1B6B78]/25 text-[#1B6B78] bg-[#E5F9FC]">
                                                    Connected
                                                </span>
                                            </div>
                                            <div className="text-[11px] text-[#8B313C] flex justify-between">
                                                <span>Last sync: {device.lastSyncTime || 'Just now'}</span>
                                                <span>
                                                    Battery: {device.batteryLevel ? `${device.batteryLevel}%` : '—'}
                                                </span>
                                            </div>
                                            <div className="flex space-x-2 text-xs pt-2 border-t border-[#7B1928]/12">
                                                <button
                                                    onClick={() => handleDeviceSync(device)}
                                                    className="flex-1 h-8 bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] font-semibold rounded-lg flex items-center justify-center space-x-1 cursor-pointer"
                                                >
                                                    <RefreshCcw className="w-3 h-3" />
                                                    <span>Sync</span>
                                                </button>
                                                <button
                                                    onClick={() => handleDeviceDisconnect(device)}
                                                    className="flex-1 h-8 border border-[#7B1928]/25 hover:bg-[#F3DDD4] text-[#7B1928] font-medium rounded-lg cursor-pointer"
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
                                className="w-full bg-white border border-[rgba(123,25,40,0.55)] rounded-xl px-3.5 py-2 text-xs text-[#7B1928] placeholder:text-[#8B313C] focus:outline-none focus:ring-2 focus:ring-[#CF2D20]/30"
                            />
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                {filteredCatalog.map((device) => (
                                    <div
                                        key={device.id}
                                        className="p-4 bg-[#F8ECE1] border border-[#7B1928]/15 rounded-xl flex flex-col justify-between space-y-3"
                                    >
                                        <div>
                                            <div className="flex justify-between items-center gap-2">
                                                <h3 className="text-xs font-bold text-[#7B1928]">{device.name}</h3>
                                                <span className="text-[10px] text-[#8B313C] font-medium">
                                                    {device.connectionType}
                                                </span>
                                            </div>
                                            <p className="text-[11px] text-[#8B313C] mt-0.5">{device.manufacturer}</p>
                                        </div>
                                        <button
                                            onClick={() => handleConnectDevice(device)}
                                            className="w-full h-8 rounded-lg bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] text-xs font-semibold cursor-pointer"
                                        >
                                            {device.connectionStatus === 'Connected' ? 'Reconnect' : 'Connect'}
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
                                    <div
                                        key={m.key}
                                        className="p-3.5 bg-[#F8ECE1] border border-[#7B1928]/15 rounded-xl space-y-1.5"
                                    >
                                        <div className="flex justify-between items-center text-[11px] text-[#8B313C]">
                                            <span>{m.label}</span>
                                            <MetricIcon className="w-3.5 h-3.5 text-[#1B6B78]" />
                                        </div>
                                        <div>
                                            <span className="text-lg font-bold text-[#7B1928]">{m.value}</span>
                                            {m.value !== '—' && (
                                                <span className="text-[11px] text-[#8B313C] ml-1">{m.unit}</span>
                                            )}
                                        </div>
                                        <div className="text-[10px] text-[#8B313C]">{m.source}</div>
                                    </div>
                                )
                            })}
                        </div>
                    )}

                    {wearablesTab === 'logs' && (
                        <div className="space-y-2">
                            {syncLogs.length === 0 ? (
                                <p className="text-xs text-[#8B313C] text-center py-6">No device sync events yet.</p>
                            ) : (
                                syncLogs.map((log) => (
                                    <div
                                        key={log.id}
                                        className="p-3 bg-[#F8ECE1] border border-[#7B1928]/15 rounded-xl flex justify-between text-xs gap-2"
                                    >
                                        <div>
                                            <span className="font-semibold text-[#7B1928]">{log.deviceName}</span>
                                            <span className="text-[#8B313C] ml-2">{log.description}</span>
                                        </div>
                                        <span className="text-[#8B313C] shrink-0">{log.timestamp}</span>
                                    </div>
                                ))
                            )}
                        </div>
                    )}
                </div>

                {/* 4. Health & Goals */}
                <div
                    ref={(el) => {
                        sectionRefs.current['health-goals'] = el
                    }}
                    className="p-6 rounded-2xl border border-[#7B1928]/15 bg-[#FBF5EE] space-y-5 shadow-xs"
                >
                    <div className="border-b border-[#7B1928]/12 pb-3">
                        <h2 className="text-sm font-bold text-[#7B1928]">Health &amp; Biological Goals</h2>
                        <p className="text-xs text-[#8B313C] mt-0.5">Target sleep, hydration, and display units</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-xs text-[#8B313C] font-medium block">Primary Focus</label>
                            <select
                                value={preferredGoal}
                                onChange={(e) => setPreferredGoal(e.target.value)}
                                className="w-full bg-white border border-[rgba(123,25,40,0.55)] rounded-xl px-3.5 py-2 text-xs text-[#7B1928] [color-scheme:light] focus:outline-none"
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
                            <label className="text-xs text-[#8B313C] font-medium block">Units</label>
                            <div className="grid grid-cols-2 gap-2 bg-[#F8ECE1] p-1 border border-[#7B1928]/15 rounded-xl text-xs font-medium">
                                <button
                                    onClick={() => setSystemUnits('Metric')}
                                    className={cn(
                                        'py-1.5 rounded-lg cursor-pointer',
                                        systemUnits === 'Metric'
                                            ? 'bg-[#7B1928] text-[#F8ECE1]'
                                            : 'text-[#8B313C] hover:text-[#7B1928]'
                                    )}
                                >
                                    Metric (kg, ml)
                                </button>
                                <button
                                    onClick={() => setSystemUnits('Imperial')}
                                    className={cn(
                                        'py-1.5 rounded-lg cursor-pointer',
                                        systemUnits === 'Imperial'
                                            ? 'bg-[#7B1928] text-[#F8ECE1]'
                                            : 'text-[#8B313C] hover:text-[#7B1928]'
                                    )}
                                >
                                    Imperial (lbs, oz)
                                </button>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between text-xs text-[#8B313C]">
                                <span>Target Sleep</span>
                                <span className="font-semibold text-[#7B1928]">{targetSleepHours} hrs</span>
                            </div>
                            <input
                                type="range"
                                min="6.0"
                                max="10.0"
                                step="0.5"
                                value={targetSleepHours}
                                onChange={(e) => setTargetSleepHours(Number(e.target.value))}
                                className="w-full accent-[#7B1928] cursor-pointer"
                            />
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between text-xs text-[#8B313C]">
                                <span>Target Water Intake</span>
                                <span className="font-semibold text-[#7B1928]">{targetWaterLiters} L</span>
                            </div>
                            <input
                                type="range"
                                min="1.5"
                                max="5.0"
                                step="0.5"
                                value={targetWaterLiters}
                                onChange={(e) => setTargetWaterLiters(Number(e.target.value))}
                                className="w-full accent-[#7B1928] cursor-pointer"
                            />
                        </div>
                    </div>
                </div>

                {/* 5. Assistant Settings */}
                <div
                    ref={(el) => {
                        sectionRefs.current['ai-settings'] = el
                    }}
                    className="p-6 rounded-2xl border border-[#7B1928]/15 bg-[#FBF5EE] space-y-5 shadow-xs"
                >
                    <div className="border-b border-[#7B1928]/12 pb-3">
                        <h2 className="text-sm font-bold text-[#7B1928]">Assistant Preferences</h2>
                        <p className="text-xs text-[#8B313C] mt-0.5">Response tone and detail level</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-xs text-[#8B313C] font-medium block">Response Style</label>
                            <select
                                value={aiPersonality}
                                onChange={(e) => setAiPersonality(e.target.value)}
                                className="w-full bg-white border border-[rgba(123,25,40,0.55)] rounded-xl px-3.5 py-2 text-xs text-[#7B1928] [color-scheme:light] focus:outline-none"
                            >
                                {['Direct & Concise', 'Supportive Coach', 'Analytical'].map((p) => (
                                    <option key={p} value={p}>
                                        {p}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs text-[#8B313C] font-medium block">Detail Level</label>
                            <select
                                value={aiDepth}
                                onChange={(e) => setAiDepth(e.target.value)}
                                className="w-full bg-white border border-[rgba(123,25,40,0.55)] rounded-xl px-3.5 py-2 text-xs text-[#7B1928] [color-scheme:light] focus:outline-none"
                            >
                                {['Beginner', 'Intermediate', 'Detailed'].map((d) => (
                                    <option key={d} value={d}>
                                        {d}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex items-center justify-between md:col-span-2 border-t border-[#7B1928]/12 pt-4 gap-3">
                            <div>
                                <span className="text-xs font-semibold text-[#7B1928] block">Timing Suggestions</span>
                                <span className="text-xs text-[#8B313C] block">
                                    Suggest supplement timing adjustments based on logged routines
                                </span>
                            </div>
                            <button
                                onClick={() => setPredictiveRecommendations(!predictiveRecommendations)}
                                className={cn(
                                    'w-12 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 border border-[#7B1928]/25',
                                    predictiveRecommendations ? 'bg-[#7B1928]' : 'bg-[#E7BCAD]'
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
                </div>

                {/* 6. Notifications */}
                <div
                    ref={(el) => {
                        sectionRefs.current['notifications'] = el
                    }}
                    className="p-6 rounded-2xl border border-[#7B1928]/15 bg-[#FBF5EE] space-y-4 shadow-xs"
                >
                    <div className="border-b border-[#7B1928]/12 pb-3">
                        <h2 className="text-sm font-bold text-[#7B1928]">Notifications</h2>
                        <p className="text-xs text-[#8B313C] mt-0.5">Push reminders and quiet hours</p>
                    </div>

                    {isPushSupported && (
                        <div className="flex items-center justify-between gap-3">
                            <div>
                                <span className="text-xs font-semibold text-[#7B1928] block">Push Notifications</span>
                                <span className="text-xs text-[#8B313C] block">
                                    Receive scheduled supplement reminders in your browser
                                </span>
                            </div>
                            <button
                                onClick={togglePush}
                                className={cn(
                                    'w-12 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 border border-[#7B1928]/25',
                                    isPushEnabled ? 'bg-[#7B1928]' : 'bg-[#E7BCAD]'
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

                    <div className="flex items-center justify-between border-t border-[#7B1928]/12 pt-4 gap-3">
                        <div>
                            <span className="text-xs font-semibold text-[#7B1928] block">Dose Reminders</span>
                            <span className="text-xs text-[#8B313C] block">
                                Remind when morning or evening doses are due
                            </span>
                        </div>
                        <button
                            onClick={() => setSupplementReminders(!supplementReminders)}
                            className={cn(
                                'w-12 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 border border-[#7B1928]/25',
                                supplementReminders ? 'bg-[#7B1928]' : 'bg-[#E7BCAD]'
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

                    <div className="flex items-center justify-between border-t border-[#7B1928]/12 pt-4 gap-3">
                        <div>
                            <span className="text-xs font-semibold text-[#7B1928] block">Quiet Hours</span>
                            <span className="text-xs text-[#8B313C] block">
                                Mute non-urgent notifications from 10:00 PM to 7:00 AM
                            </span>
                        </div>
                        <button
                            onClick={() => setQuietHoursEnabled(!quietHoursEnabled)}
                            className={cn(
                                'w-12 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 border border-[#7B1928]/25',
                                quietHoursEnabled ? 'bg-[#7B1928]' : 'bg-[#E7BCAD]'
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

                {/* 7. Privacy */}
                <div
                    ref={(el) => {
                        sectionRefs.current['privacy'] = el
                    }}
                    className="p-6 rounded-2xl border border-[#7B1928]/15 bg-[#FBF5EE] space-y-4 shadow-xs"
                >
                    <div className="border-b border-[#7B1928]/12 pb-3">
                        <h2 className="text-sm font-bold text-[#7B1928]">Privacy</h2>
                        <p className="text-xs text-[#8B313C] mt-0.5">Public profile visibility</p>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                            <span className="text-xs font-semibold text-[#7B1928] block">
                                Public Profile Visibility
                            </span>
                            <span className="text-xs text-[#8B313C] block break-all">
                                Allow others to view your public profile at /u/{userName || 'username'}
                            </span>
                        </div>
                        <button
                            onClick={() => setPublicProfile(!publicProfile)}
                            className={cn(
                                'w-12 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 border border-[#7B1928]/25',
                                publicProfile ? 'bg-[#7B1928]' : 'bg-[#E7BCAD]'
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
                </div>

                {/* 8. Labs Preferences */}
                <div
                    ref={(el) => {
                        sectionRefs.current['labs'] = el
                    }}
                    className="p-6 rounded-2xl border border-[#7B1928]/15 bg-[#FBF5EE] space-y-4 shadow-xs"
                >
                    <div className="border-b border-[#7B1928]/12 pb-3">
                        <h2 className="text-sm font-bold text-[#7B1928]">Labs Preferences</h2>
                        <p className="text-xs text-[#8B313C] mt-0.5">Reference range display mode</p>
                    </div>

                    <div className="space-y-1.5 max-w-sm">
                        <label className="text-xs text-[#8B313C] font-medium block">Reference Range Style</label>
                        <select
                            value={referenceRangeStyle}
                            onChange={(e) =>
                                setReferenceRangeStyle(e.target.value as 'Standard Clinical' | 'Optimal Range')
                            }
                            className="w-full bg-white border border-[rgba(123,25,40,0.55)] rounded-xl px-3.5 py-2 text-xs text-[#7B1928] [color-scheme:light] focus:outline-none"
                        >
                            <option value="Optimal Range">Optimal Target Ranges</option>
                            <option value="Standard Clinical">Standard Lab Ranges</option>
                        </select>
                    </div>
                </div>

                {/* 9. Data Export & Backup */}
                <div
                    ref={(el) => {
                        sectionRefs.current['export'] = el
                    }}
                    className="p-6 rounded-2xl border border-[#7B1928]/15 bg-[#FBF5EE] space-y-5 shadow-xs"
                >
                    <div className="border-b border-[#7B1928]/12 pb-3">
                        <h2 className="text-sm font-bold text-[#7B1928]">Data Export &amp; Backup</h2>
                        <p className="text-xs text-[#8B313C] mt-0.5">Download CSV records or JSON preferences</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        <button
                            onClick={() => handleCsvExport('logs')}
                            disabled={isExporting !== null}
                            className="p-4 bg-[#F8ECE1] border border-[#7B1928]/15 hover:bg-[#E5F9FC] rounded-xl text-left space-y-1 cursor-pointer"
                        >
                            <span className="font-semibold text-[#7B1928] block">Dosage Logs</span>
                            <span className="text-[#8B313C] block">Download CSV</span>
                        </button>
                        <button
                            onClick={() => handleCsvExport('biomarkers')}
                            disabled={isExporting !== null}
                            className="p-4 bg-[#F8ECE1] border border-[#7B1928]/15 hover:bg-[#E5F9FC] rounded-xl text-left space-y-1 cursor-pointer"
                        >
                            <span className="font-semibold text-[#7B1928] block">Biomarkers</span>
                            <span className="text-[#8B313C] block">Download CSV</span>
                        </button>
                        <button
                            onClick={() => handleCsvExport('scores')}
                            disabled={isExporting !== null}
                            className="p-4 bg-[#F8ECE1] border border-[#7B1928]/15 hover:bg-[#E5F9FC] rounded-xl text-left space-y-1 cursor-pointer"
                        >
                            <span className="font-semibold text-[#7B1928] block">Check-in Scores</span>
                            <span className="text-[#8B313C] block">Download CSV</span>
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2 border-t border-[#7B1928]/12">
                        <button
                            onClick={triggerBackup}
                            className="h-11 bg-[#F8ECE1] border border-[#7B1928]/15 hover:bg-[#E5F9FC] rounded-xl flex items-center justify-center space-x-2 text-[#7B1928] font-medium cursor-pointer"
                        >
                            <Download className="w-4 h-4 text-[#1B6B78]" />
                            <span>Download Backup (JSON)</span>
                        </button>

                        <div className="relative h-11 bg-[#F8ECE1] border border-[#7B1928]/15 hover:bg-[#E5F9FC] rounded-xl flex items-center justify-center space-x-2 cursor-pointer">
                            <Upload className="w-4 h-4 text-[#7B1928]" />
                            <span className="text-[#7B1928] font-medium">Restore Backup (JSON)</span>
                            <input
                                type="file"
                                accept=".json"
                                onChange={triggerRestore}
                                className="absolute inset-0 opacity-0 cursor-pointer"
                            />
                        </div>
                    </div>
                </div>

                {/* 10. Appearance */}
                <div
                    ref={(el) => {
                        sectionRefs.current['personalization'] = el
                    }}
                    className="p-6 rounded-2xl border border-[#7B1928]/15 bg-[#FBF5EE] space-y-5 shadow-xs"
                >
                    <div className="border-b border-[#7B1928]/12 pb-3">
                        <h2 className="text-sm font-bold text-[#7B1928]">Appearance</h2>
                        <p className="text-xs text-[#8B313C] mt-0.5">Accent palette and font scale</p>
                    </div>

                    <div className="space-y-4">
                        <div className="space-y-2">
                            <label className="text-xs text-[#8B313C] font-medium block">Accent Color</label>
                            <div className="flex items-center space-x-3">
                                {ACCENT_COLORS.map((color) => (
                                    <button
                                        key={color.name}
                                        onClick={() => {
                                            setAccentColor(color.name)
                                            persistLocalAppearance(color.name, fontScale)
                                        }}
                                        style={{
                                            borderColor: color.name === accentColor ? color.color : 'rgba(123,25,40,0.2)',
                                        }}
                                        className="w-9 h-9 rounded-full border-2 p-0.5 flex items-center justify-center cursor-pointer bg-white"
                                        aria-label={color.name}
                                    >
                                        <span style={{ backgroundColor: color.color }} className="w-full h-full rounded-full" />
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between text-xs text-[#8B313C]">
                                <span>Font Scale</span>
                                <span className="font-semibold text-[#7B1928]">{fontScale}x</span>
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
                                className="w-full accent-[#7B1928] cursor-pointer"
                            />
                        </div>
                    </div>
                </div>

                {/* 11. About */}
                <div
                    ref={(el) => {
                        sectionRefs.current['about'] = el
                    }}
                    className="p-6 rounded-2xl border border-[#7B1928]/15 bg-[#FBF5EE] space-y-4 shadow-xs"
                >
                    <div className="border-b border-[#7B1928]/12 pb-3">
                        <h2 className="text-sm font-bold text-[#7B1928]">About SuppSync</h2>
                    </div>

                    <p className="text-xs text-[#8B313C] leading-relaxed">
                        SuppSync helps you log daily supplement intake, review adherence trends, and track lab results in one place. It does not provide medical advice or diagnosis.
                    </p>

                    <div className="flex flex-wrap gap-4 text-xs font-semibold text-[#1B6B78] pt-2 border-t border-[#7B1928]/12">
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
            </div>

            {/* Confirmation Modal */}
            {dangerZoneAction !== null && (
                <div className="fixed inset-0 bg-[#3D0B13]/65 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-[#FBF5EE] border border-[#7B1928]/20 p-6 rounded-2xl max-w-sm w-full shadow-2xl space-y-4 text-xs">
                        <div className="text-center space-y-2">
                            <ShieldAlert className="w-7 h-7 text-[#A82117] mx-auto" />
                            <h3 className="text-sm font-bold text-[#7B1928]">
                                {dangerZoneAction === 'reset' ? 'Reset Local Preferences?' : 'Clear Local Cache?'}
                            </h3>
                            <p className="text-[#8B313C]">
                                {dangerZoneAction === 'reset'
                                    ? 'This clears locally stored display preferences and reloads the page.'
                                    : 'This clears cached appearance settings stored in your browser.'}
                            </p>
                        </div>

                        <div className="flex space-x-2">
                            <button
                                onClick={() => setDangerZoneAction(null)}
                                className="flex-1 h-10 border border-[#7B1928]/25 hover:bg-[#F3DDD4] text-[#7B1928] font-medium rounded-xl cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmDangerAction}
                                className="flex-1 h-10 bg-[#CF2D20] hover:bg-[#A82117] text-white font-semibold rounded-xl cursor-pointer"
                            >
                                Confirm
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {isSigningOut && (
                <div className="fixed inset-0 bg-[#3D0B13]/75 backdrop-blur-xl z-50 flex items-center justify-center p-4">
                    <div className="text-center space-y-3 bg-[#FBF5EE] border border-[#7B1928]/20 rounded-2xl px-8 py-6 shadow-2xl">
                        <RefreshCw className="w-7 h-7 text-[#7B1928] animate-spin mx-auto" />
                        <p className="text-xs font-semibold text-[#7B1928]">Signing out...</p>
                    </div>
                </div>
            )}
        </div>
    )
}
