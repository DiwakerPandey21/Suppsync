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
    { name: 'Indigo', class: 'text-indigo-400', color: '#6366f1' },
    { name: 'Cyan', class: 'text-cyan-400', color: '#06b6d4' },
    { name: 'Purple', class: 'text-purple-400', color: '#a855f7' },
    { name: 'Rose', class: 'text-rose-400', color: '#f43f5e' },
    { name: 'Emerald', class: 'text-emerald-400', color: '#10b981' },
]

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ''

const emptySubscribe = () => () => {}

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
    const [accentColor, setAccentColor] = useState('Indigo')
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
                        setMemberSince(date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }))
                    }
                }
            } catch (err) {
                console.error('Failed to load user settings:', err)
            }
        }
        fetchUser()

        const cachedAccent = localStorage.getItem('suppsync-accent-color')
        if (cachedAccent) setAccentColor(cachedAccent)
        const cachedFont = localStorage.getItem('suppsync-font-scale')
        if (cachedFont) setFontScale(Number(cachedFont))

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

    const persistLocalAppearance = useCallback(
        (nextAccent: string, nextFont: number) => {
            setSaveStatus('saving')
            try {
                localStorage.setItem('suppsync-accent-color', nextAccent)
                localStorage.setItem('suppsync-font-scale', String(nextFont))
                setSaveStatus('saved')
            } catch {
                setSaveStatus('failed')
            }
        },
        []
    )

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
                if (data.displayName) setDisplayName(data.displayName)
                if (data.userName) setUserName(data.userName)
                if (data.userBio) setUserBio(data.userBio)
                if (data.accentColor) setAccentColor(data.accentColor)
                if (data.fontScale) setFontScale(data.fontScale)
                if (data.preferredGoal) setPreferredGoal(data.preferredGoal)
                if (data.targetSleepHours) setTargetSleepHours(data.targetSleepHours)
                if (data.targetWaterLiters) setTargetWaterLiters(data.targetWaterLiters)
                if (data.systemUnits) setSystemUnits(data.systemUnits)
                if (data.aiPersonality) setAiPersonality(data.aiPersonality)
                if (data.aiDepth) setAiDepth(data.aiDepth)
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
                        description: `Connected via Web Bluetooth.`,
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
                        description: `Simulator device connected.`,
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
                    description: `Manual sync completed.`,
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
            localStorage.clear()
            triggerToast('Local preferences reset.')
            setTimeout(() => window.location.reload(), 800)
        } else if (dangerZoneAction === 'clear_cache') {
            localStorage.removeItem('suppsync-accent-color')
            localStorage.removeItem('suppsync-font-scale')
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
            className="flex min-h-screen flex-col lg:flex-row gap-8 px-4 sm:px-6 py-6 pb-32 text-slate-100 max-w-7xl mx-auto w-full relative"
        >
            {/* Status Indicator */}
            <div className="fixed top-6 right-6 z-50 bg-slate-950/85 backdrop-blur-md border border-white/[0.08] px-3.5 py-1.5 rounded-full flex items-center space-x-2 text-[11px] font-medium text-slate-300">
                {saveStatus === 'saving' && (
                    <>
                        <RefreshCw className="w-3.5 h-3.5 text-blue-400 animate-spin" />
                        <span>Saving...</span>
                    </>
                )}
                {saveStatus === 'saved' && (
                    <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Saved</span>
                    </>
                )}
                {saveStatus === 'failed' && (
                    <>
                        <X className="w-3.5 h-3.5 text-rose-400" />
                        <span>Save Failed</span>
                    </>
                )}
            </div>

            {toastMessage && (
                <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-[9999] bg-slate-900 border border-white/[0.12] px-5 py-2.5 rounded-xl flex items-center space-x-2 shadow-2xl text-xs font-medium text-slate-200">
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span>{toastMessage}</span>
                </div>
            )}

            {/* Left Navigation */}
            <div className="w-full lg:w-72 shrink-0 lg:sticky lg:top-8 h-fit space-y-5">
                <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                        ref={searchInputRef}
                        type="text"
                        placeholder="Search settings... (Ctrl+K)"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-[#0f172a] border border-white/[0.08] focus:border-blue-500/40 rounded-xl pl-10 pr-8 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none"
                    />
                    {searchQuery && (
                        <button
                            onClick={() => setSearchQuery('')}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                            aria-label="Clear search"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>

                <div className="hidden lg:block bg-[#0f172a] border border-white/[0.08] rounded-2xl p-3 space-y-1">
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
                                        ? 'bg-white/[0.06] text-white'
                                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.02]'
                                )}
                            >
                                <Icon className={cn('w-4 h-4', isActive ? accentClass.class : 'text-slate-500')} />
                                <span className="truncate">{cat.label}</span>
                            </button>
                        )
                    })}
                </div>

                <div className="bg-[#0f172a] border border-white/[0.08] rounded-2xl p-4 space-y-3 text-xs">
                    <div className="flex items-center space-x-2 border-b border-white/[0.06] pb-2.5">
                        <Activity className="w-4 h-4 text-emerald-400" />
                        <span className="font-semibold text-white">Sync Status</span>
                    </div>

                    <div className="space-y-2 text-slate-400">
                        <div className="flex justify-between items-center">
                            <span>Session</span>
                            <span className={userId ? 'text-emerald-400 flex items-center' : 'text-slate-500'}>
                                <Wifi className="w-3.5 h-3.5 mr-1" /> {userId ? 'Signed in' : 'Signed out'}
                            </span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span>Notifications</span>
                            <span className={isPushEnabled ? 'text-emerald-400' : 'text-slate-500'}>
                                {isPushEnabled ? 'Enabled' : 'Off'}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-grow space-y-6 max-w-4xl">
                <div className="p-5 bg-[#0f172a] border border-white/[0.08] rounded-2xl space-y-4">
                    <div className="flex items-center space-x-2">
                        <Settings className="w-5 h-5 text-blue-400" />
                        <h1 className="text-lg font-bold text-white">Settings</h1>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-medium">
                        <button
                            onClick={() => handleCsvExport('logs')}
                            className="h-10 bg-slate-900 border border-white/[0.08] hover:bg-slate-800 rounded-xl flex items-center justify-center space-x-1.5 text-slate-200 cursor-pointer"
                        >
                            <Download className="w-3.5 h-3.5 text-blue-400" />
                            <span>Export Logs</span>
                        </button>
                        <button
                            onClick={triggerBackup}
                            className="h-10 bg-slate-900 border border-white/[0.08] hover:bg-slate-800 rounded-xl flex items-center justify-center space-x-1.5 text-slate-200 cursor-pointer"
                        >
                            <Upload className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Backup JSON</span>
                        </button>
                        <button
                            onClick={() => scrollToSection('wearables')}
                            className="h-10 bg-slate-900 border border-white/[0.08] hover:bg-slate-800 rounded-xl flex items-center justify-center space-x-1.5 text-slate-200 cursor-pointer"
                        >
                            <Smartphone className="w-3.5 h-3.5 text-purple-400" />
                            <span>Devices</span>
                        </button>
                        <button
                            onClick={() => scrollToSection('security')}
                            className="h-10 bg-slate-900 border border-white/[0.08] hover:bg-slate-800 rounded-xl flex items-center justify-center space-x-1.5 text-slate-200 cursor-pointer"
                        >
                            <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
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
                        'p-6 rounded-2xl border bg-[#0f172a] space-y-5 transition-opacity',
                        searchQuery && !isMatched('account') && !isMatched('profile')
                            ? 'opacity-35 border-white/[0.04]'
                            : 'border-white/[0.08]'
                    )}
                >
                    <div className="border-b border-white/[0.06] pb-3">
                        <h2 className="text-sm font-bold text-white">Account Profile</h2>
                        <p className="text-xs text-slate-400 mt-0.5">
                            Manage your display profile, username, and password
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-xs text-slate-400 block">Display Name</label>
                            <input
                                type="text"
                                value={displayName}
                                onChange={(e) => setDisplayName(e.target.value)}
                                className="w-full bg-slate-900 border border-white/[0.08] focus:border-blue-500/40 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none"
                                placeholder="Display name"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs text-slate-400 block">Username</label>
                            <input
                                type="text"
                                value={userName}
                                onChange={(e) => setUserName(e.target.value)}
                                className="w-full bg-slate-900 border border-white/[0.08] focus:border-blue-500/40 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none"
                                placeholder="username"
                            />
                        </div>

                        <div className="space-y-1.5 md:col-span-2">
                            <label className="text-xs text-slate-400 block">Bio</label>
                            <textarea
                                value={userBio}
                                onChange={(e) => setUserBio(e.target.value)}
                                className="w-full bg-slate-900 border border-white/[0.08] focus:border-blue-500/40 rounded-xl p-3 text-xs text-white focus:outline-none min-h-[70px]"
                                placeholder="Training focus or goals..."
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs text-slate-400 block">Email Address</label>
                            <input
                                type="email"
                                value={email}
                                disabled
                                className="w-full bg-slate-950/60 border border-white/[0.05] text-slate-500 rounded-xl px-3.5 py-2 text-xs cursor-not-allowed"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs text-slate-400 block">New Password (optional)</label>
                            <div className="relative">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    className="w-full bg-slate-900 border border-white/[0.08] focus:border-blue-500/40 rounded-xl pl-3.5 pr-10 py-2 text-xs text-white focus:outline-none"
                                    placeholder="Minimum 6 characters"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                                    aria-label="Toggle password visibility"
                                >
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-between items-center pt-3 border-t border-white/[0.06]">
                        <span className="text-xs text-slate-500">Member since {memberSince}</span>
                        <button
                            onClick={saveProfileData}
                            className="bg-white hover:bg-slate-200 text-black text-xs font-semibold px-4 py-2 rounded-xl flex items-center space-x-1.5 cursor-pointer"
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
                        'p-6 rounded-2xl border bg-[#0f172a] space-y-5',
                        searchQuery && !isMatched('security') && !isMatched('session')
                            ? 'opacity-35 border-white/[0.04]'
                            : 'border-white/[0.08]'
                    )}
                >
                    <div className="border-b border-white/[0.06] pb-3">
                        <h2 className="text-sm font-bold text-white">Security &amp; Session</h2>
                        <p className="text-xs text-slate-400 mt-0.5">
                            Authentication is managed via Supabase Auth
                        </p>
                    </div>

                    <div className="p-4 bg-slate-900/60 border border-white/[0.06] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <span className="text-xs font-semibold text-white block">Current Browser Session</span>
                            <span className="text-xs text-slate-400 block mt-0.5">
                                {email ? `Authenticated as ${email}` : 'Not currently signed in'}
                            </span>
                        </div>
                        <button
                            onClick={handleSignOut}
                            disabled={isSigningOut}
                            className="px-4 py-2 bg-white hover:bg-slate-200 text-black rounded-xl text-xs font-semibold flex items-center space-x-1.5 cursor-pointer shrink-0"
                        >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>Sign Out</span>
                        </button>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-white/[0.06] text-xs">
                        <button
                            onClick={() => setDangerZoneAction('reset')}
                            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 border border-white/[0.08] text-slate-300 rounded-xl cursor-pointer"
                        >
                            Reset Local Preferences
                        </button>
                        <button
                            onClick={() => setDangerZoneAction('clear_cache')}
                            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 border border-white/[0.08] text-slate-300 rounded-xl cursor-pointer"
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
                        'p-6 rounded-2xl border bg-[#0f172a] space-y-5',
                        searchQuery && !isMatched('wearables') && !isMatched('device')
                            ? 'opacity-35 border-white/[0.04]'
                            : 'border-white/[0.08]'
                    )}
                >
                    <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-white/[0.06] pb-3 gap-3">
                        <div>
                            <h2 className="text-sm font-bold text-white">Connected Devices &amp; Wearables</h2>
                            <p className="text-xs text-slate-400 mt-0.5">
                                Connect Web Bluetooth sensors or preview supported device integrations
                            </p>
                        </div>

                        <div className="flex bg-slate-900 p-1 border border-white/[0.08] rounded-xl text-xs font-medium">
                            {(['active', 'marketplace', 'metrics', 'logs'] as const).map((tab) => (
                                <button
                                    key={tab}
                                    onClick={() => setWearablesTab(tab)}
                                    className={cn(
                                        'px-3 py-1 rounded-lg capitalize cursor-pointer',
                                        wearablesTab === tab
                                            ? 'bg-white/[0.1] text-white'
                                            : 'text-slate-400 hover:text-white'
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
                                <div className="p-8 border border-dashed border-white/10 rounded-xl text-center space-y-3">
                                    <Smartphone className="w-6 h-6 text-slate-500 mx-auto" />
                                    <p className="text-xs text-slate-400">
                                        No devices connected. Browse the Catalog tab to connect a Web Bluetooth sensor or simulator.
                                    </p>
                                    <button
                                        onClick={() => setWearablesTab('marketplace')}
                                        className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-medium cursor-pointer"
                                    >
                                        Browse Catalog
                                    </button>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {connectedDevices.map((device) => (
                                        <div
                                            key={device.id}
                                            className="p-4 bg-slate-900/60 border border-white/[0.08] rounded-xl space-y-3"
                                        >
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <span className="text-xs font-bold text-white block">{device.name}</span>
                                                    <span className="text-[11px] text-slate-400">{device.manufacturer}</span>
                                                </div>
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-medium border border-emerald-500/25 text-emerald-400 bg-emerald-500/10">
                                                    Connected
                                                </span>
                                            </div>
                                            <div className="text-[11px] text-slate-400 flex justify-between">
                                                <span>Last sync: {device.lastSyncTime || 'Just now'}</span>
                                                <span>Battery: {device.batteryLevel ? `${device.batteryLevel}%` : '—'}</span>
                                            </div>
                                            <div className="flex space-x-2 text-xs pt-2 border-t border-white/[0.06]">
                                                <button
                                                    onClick={() => handleDeviceSync(device)}
                                                    className="flex-1 h-8 bg-white hover:bg-slate-200 text-black font-semibold rounded-lg flex items-center justify-center space-x-1 cursor-pointer"
                                                >
                                                    <RefreshCcw className="w-3 h-3" />
                                                    <span>Sync</span>
                                                </button>
                                                <button
                                                    onClick={() => handleDeviceDisconnect(device)}
                                                    className="flex-1 h-8 border border-white/[0.1] hover:bg-slate-800 text-slate-300 rounded-lg cursor-pointer"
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
                                className="w-full bg-slate-900 border border-white/[0.08] rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none"
                            />
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                {filteredCatalog.map((device) => (
                                    <div
                                        key={device.id}
                                        className="p-4 bg-slate-900/60 border border-white/[0.06] rounded-xl flex flex-col justify-between space-y-3"
                                    >
                                        <div>
                                            <div className="flex justify-between items-center">
                                                <h3 className="text-xs font-bold text-white">{device.name}</h3>
                                                <span className="text-[10px] text-slate-400">{device.connectionType}</span>
                                            </div>
                                            <p className="text-[11px] text-slate-500 mt-0.5">{device.manufacturer}</p>
                                        </div>
                                        <button
                                            onClick={() => handleConnectDevice(device)}
                                            className="w-full h-8 rounded-lg bg-white hover:bg-slate-200 text-black text-xs font-semibold cursor-pointer"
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
                                        className="p-3.5 bg-slate-900/60 border border-white/[0.06] rounded-xl space-y-1.5"
                                    >
                                        <div className="flex justify-between items-center text-[11px] text-slate-400">
                                            <span>{m.label}</span>
                                            <MetricIcon className="w-3.5 h-3.5 text-blue-400" />
                                        </div>
                                        <div>
                                            <span className="text-lg font-bold text-white">{m.value}</span>
                                            {m.value !== '—' && (
                                                <span className="text-[11px] text-slate-400 ml-1">{m.unit}</span>
                                            )}
                                        </div>
                                        <div className="text-[10px] text-slate-500">{m.source}</div>
                                    </div>
                                )
                            })}
                        </div>
                    )}

                    {wearablesTab === 'logs' && (
                        <div className="space-y-2">
                            {syncLogs.length === 0 ? (
                                <p className="text-xs text-slate-500 text-center py-6">No device sync events yet.</p>
                            ) : (
                                syncLogs.map((log) => (
                                    <div
                                        key={log.id}
                                        className="p-3 bg-slate-900/60 border border-white/[0.06] rounded-xl flex justify-between text-xs"
                                    >
                                        <div>
                                            <span className="font-semibold text-white">{log.deviceName}</span>
                                            <span className="text-slate-400 ml-2">{log.description}</span>
                                        </div>
                                        <span className="text-slate-500">{log.timestamp}</span>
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
                    className="p-6 rounded-2xl border border-white/[0.08] bg-[#0f172a] space-y-5"
                >
                    <div className="border-b border-white/[0.06] pb-3">
                        <h2 className="text-sm font-bold text-white">Health &amp; Biological Goals</h2>
                        <p className="text-xs text-slate-400 mt-0.5">Target sleep, hydration, and display units</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-xs text-slate-400 block">Primary Focus</label>
                            <select
                                value={preferredGoal}
                                onChange={(e) => setPreferredGoal(e.target.value)}
                                className="w-full bg-slate-900 border border-white/[0.08] rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none"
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
                            <label className="text-xs text-slate-400 block">Units</label>
                            <div className="grid grid-cols-2 gap-2 bg-slate-900 p-1 border border-white/[0.08] rounded-xl text-xs font-medium">
                                <button
                                    onClick={() => setSystemUnits('Metric')}
                                    className={cn(
                                        'py-1.5 rounded-lg cursor-pointer',
                                        systemUnits === 'Metric' ? 'bg-white/[0.1] text-white' : 'text-slate-400'
                                    )}
                                >
                                    Metric (kg, ml)
                                </button>
                                <button
                                    onClick={() => setSystemUnits('Imperial')}
                                    className={cn(
                                        'py-1.5 rounded-lg cursor-pointer',
                                        systemUnits === 'Imperial' ? 'bg-white/[0.1] text-white' : 'text-slate-400'
                                    )}
                                >
                                    Imperial (lbs, oz)
                                </button>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between text-xs text-slate-400">
                                <span>Target Sleep</span>
                                <span>{targetSleepHours} hrs</span>
                            </div>
                            <input
                                type="range"
                                min="6.0"
                                max="10.0"
                                step="0.5"
                                value={targetSleepHours}
                                onChange={(e) => setTargetSleepHours(Number(e.target.value))}
                                className="w-full accent-blue-500 cursor-pointer"
                            />
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between text-xs text-slate-400">
                                <span>Target Water Intake</span>
                                <span>{targetWaterLiters} L</span>
                            </div>
                            <input
                                type="range"
                                min="1.5"
                                max="5.0"
                                step="0.5"
                                value={targetWaterLiters}
                                onChange={(e) => setTargetWaterLiters(Number(e.target.value))}
                                className="w-full accent-blue-500 cursor-pointer"
                            />
                        </div>
                    </div>
                </div>

                {/* 5. Assistant Settings */}
                <div
                    ref={(el) => {
                        sectionRefs.current['ai-settings'] = el
                    }}
                    className="p-6 rounded-2xl border border-white/[0.08] bg-[#0f172a] space-y-5"
                >
                    <div className="border-b border-white/[0.06] pb-3">
                        <h2 className="text-sm font-bold text-white">Assistant Preferences</h2>
                        <p className="text-xs text-slate-400 mt-0.5">Response tone and detail level</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-xs text-slate-400 block">Response Style</label>
                            <select
                                value={aiPersonality}
                                onChange={(e) => setAiPersonality(e.target.value)}
                                className="w-full bg-slate-900 border border-white/[0.08] rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none"
                            >
                                {['Direct & Concise', 'Supportive Coach', 'Analytical'].map((p) => (
                                    <option key={p} value={p}>
                                        {p}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs text-slate-400 block">Detail Level</label>
                            <select
                                value={aiDepth}
                                onChange={(e) => setAiDepth(e.target.value)}
                                className="w-full bg-slate-900 border border-white/[0.08] rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none"
                            >
                                {['Beginner', 'Intermediate', 'Detailed'].map((d) => (
                                    <option key={d} value={d}>
                                        {d}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex items-center justify-between md:col-span-2 border-t border-white/[0.06] pt-4">
                            <div>
                                <span className="text-xs font-semibold text-white block">Timing Suggestions</span>
                                <span className="text-xs text-slate-400 block">
                                    Suggest supplement timing adjustments based on logged routines
                                </span>
                            </div>
                            <button
                                onClick={() => setPredictiveRecommendations(!predictiveRecommendations)}
                                className={cn(
                                    'w-12 h-6 rounded-full p-1 transition-colors cursor-pointer',
                                    predictiveRecommendations ? 'bg-blue-600' : 'bg-slate-800'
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
                    className="p-6 rounded-2xl border border-white/[0.08] bg-[#0f172a] space-y-4"
                >
                    <div className="border-b border-white/[0.06] pb-3">
                        <h2 className="text-sm font-bold text-white">Notifications</h2>
                        <p className="text-xs text-slate-400 mt-0.5">Push reminders and quiet hours</p>
                    </div>

                    {isPushSupported && (
                        <div className="flex items-center justify-between">
                            <div>
                                <span className="text-xs font-semibold text-white block">Push Notifications</span>
                                <span className="text-xs text-slate-400 block">
                                    Receive scheduled supplement reminders in your browser
                                </span>
                            </div>
                            <button
                                onClick={togglePush}
                                className={cn(
                                    'w-12 h-6 rounded-full p-1 transition-colors cursor-pointer',
                                    isPushEnabled ? 'bg-blue-600' : 'bg-slate-800'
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

                    <div className="flex items-center justify-between border-t border-white/[0.06] pt-4">
                        <div>
                            <span className="text-xs font-semibold text-white block">Dose Reminders</span>
                            <span className="text-xs text-slate-400 block">
                                Remind when morning or evening doses are due
                            </span>
                        </div>
                        <button
                            onClick={() => setSupplementReminders(!supplementReminders)}
                            className={cn(
                                'w-12 h-6 rounded-full p-1 transition-colors cursor-pointer',
                                supplementReminders ? 'bg-blue-600' : 'bg-slate-800'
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

                    <div className="flex items-center justify-between border-t border-white/[0.06] pt-4">
                        <div>
                            <span className="text-xs font-semibold text-white block">Quiet Hours</span>
                            <span className="text-xs text-slate-400 block">
                                Mute non-urgent notifications from 10:00 PM to 7:00 AM
                            </span>
                        </div>
                        <button
                            onClick={() => setQuietHoursEnabled(!quietHoursEnabled)}
                            className={cn(
                                'w-12 h-6 rounded-full p-1 transition-colors cursor-pointer',
                                quietHoursEnabled ? 'bg-blue-600' : 'bg-slate-800'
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
                    className="p-6 rounded-2xl border border-white/[0.08] bg-[#0f172a] space-y-4"
                >
                    <div className="border-b border-white/[0.06] pb-3">
                        <h2 className="text-sm font-bold text-white">Privacy</h2>
                        <p className="text-xs text-slate-400 mt-0.5">Public profile visibility</p>
                    </div>

                    <div className="flex items-center justify-between">
                        <div>
                            <span className="text-xs font-semibold text-white block">Public Profile Visibility</span>
                            <span className="text-xs text-slate-400 block">
                                Allow others to view your public profile at /u/{userName || 'username'}
                            </span>
                        </div>
                        <button
                            onClick={() => setPublicProfile(!publicProfile)}
                            className={cn(
                                'w-12 h-6 rounded-full p-1 transition-colors cursor-pointer',
                                publicProfile ? 'bg-blue-600' : 'bg-slate-800'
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
                    className="p-6 rounded-2xl border border-white/[0.08] bg-[#0f172a] space-y-4"
                >
                    <div className="border-b border-white/[0.06] pb-3">
                        <h2 className="text-sm font-bold text-white">Labs Preferences</h2>
                        <p className="text-xs text-slate-400 mt-0.5">Reference range display mode</p>
                    </div>

                    <div className="space-y-1.5 max-w-sm">
                        <label className="text-xs text-slate-400 block">Reference Range Style</label>
                        <select
                            value={referenceRangeStyle}
                            onChange={(e) =>
                                setReferenceRangeStyle(e.target.value as 'Standard Clinical' | 'Optimal Range')
                            }
                            className="w-full bg-slate-900 border border-white/[0.08] rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none"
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
                    className="p-6 rounded-2xl border border-white/[0.08] bg-[#0f172a] space-y-5"
                >
                    <div className="border-b border-white/[0.06] pb-3">
                        <h2 className="text-sm font-bold text-white">Data Export &amp; Backup</h2>
                        <p className="text-xs text-slate-400 mt-0.5">Download CSV records or JSON preferences</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        <button
                            onClick={() => handleCsvExport('logs')}
                            disabled={isExporting !== null}
                            className="p-4 bg-slate-900/60 border border-white/[0.08] hover:bg-slate-800 rounded-xl text-left space-y-1 cursor-pointer"
                        >
                            <span className="font-semibold text-white block">Dosage Logs</span>
                            <span className="text-slate-400 block">Download CSV</span>
                        </button>
                        <button
                            onClick={() => handleCsvExport('biomarkers')}
                            disabled={isExporting !== null}
                            className="p-4 bg-slate-900/60 border border-white/[0.08] hover:bg-slate-800 rounded-xl text-left space-y-1 cursor-pointer"
                        >
                            <span className="font-semibold text-white block">Biomarkers</span>
                            <span className="text-slate-400 block">Download CSV</span>
                        </button>
                        <button
                            onClick={() => handleCsvExport('scores')}
                            disabled={isExporting !== null}
                            className="p-4 bg-slate-900/60 border border-white/[0.08] hover:bg-slate-800 rounded-xl text-left space-y-1 cursor-pointer"
                        >
                            <span className="font-semibold text-white block">Check-in Scores</span>
                            <span className="text-slate-400 block">Download CSV</span>
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2 border-t border-white/[0.06]">
                        <button
                            onClick={triggerBackup}
                            className="h-11 bg-slate-900 border border-white/[0.08] hover:bg-slate-800 rounded-xl flex items-center justify-center space-x-2 text-slate-200 cursor-pointer"
                        >
                            <Download className="w-4 h-4 text-emerald-400" />
                            <span>Download Backup (JSON)</span>
                        </button>

                        <div className="relative h-11 bg-slate-900 border border-white/[0.08] hover:bg-slate-800 rounded-xl flex items-center justify-center space-x-2 cursor-pointer">
                            <Upload className="w-4 h-4 text-blue-400" />
                            <span className="text-slate-200">Restore Backup (JSON)</span>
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
                    className="p-6 rounded-2xl border border-white/[0.08] bg-[#0f172a] space-y-5"
                >
                    <div className="border-b border-white/[0.06] pb-3">
                        <h2 className="text-sm font-bold text-white">Appearance</h2>
                        <p className="text-xs text-slate-400 mt-0.5">Accent palette and font scale</p>
                    </div>

                    <div className="space-y-4">
                        <div className="space-y-2">
                            <label className="text-xs text-slate-400 block">Accent Color</label>
                            <div className="flex items-center space-x-3">
                                {ACCENT_COLORS.map((color) => (
                                    <button
                                        key={color.name}
                                        onClick={() => {
                                            setAccentColor(color.name)
                                            persistLocalAppearance(color.name, fontScale)
                                        }}
                                        style={{ borderColor: color.name === accentColor ? color.color : 'transparent' }}
                                        className="w-9 h-9 rounded-full border-2 p-0.5 flex items-center justify-center cursor-pointer"
                                        aria-label={color.name}
                                    >
                                        <span style={{ backgroundColor: color.color }} className="w-full h-full rounded-full" />
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between text-xs text-slate-400">
                                <span>Font Scale</span>
                                <span>{fontScale}x</span>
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
                                className="w-full accent-blue-500 cursor-pointer"
                            />
                        </div>
                    </div>
                </div>

                {/* 11. About */}
                <div
                    ref={(el) => {
                        sectionRefs.current['about'] = el
                    }}
                    className="p-6 rounded-2xl border border-white/[0.08] bg-[#0f172a] space-y-4"
                >
                    <div className="border-b border-white/[0.06] pb-3">
                        <h2 className="text-sm font-bold text-white">About SuppSync</h2>
                    </div>

                    <p className="text-xs text-slate-400 leading-relaxed">
                        SuppSync helps you log daily supplement intake, review adherence trends, and track lab results in one place. It does not provide medical advice or diagnosis.
                    </p>

                    <div className="flex flex-wrap gap-4 text-xs font-medium text-blue-400 pt-2 border-t border-white/[0.06]">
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
                <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-[#0f172a] border border-white/[0.1] p-6 rounded-2xl max-w-sm w-full shadow-2xl space-y-4 text-xs">
                        <div className="text-center space-y-2">
                            <ShieldAlert className="w-7 h-7 text-amber-400 mx-auto" />
                            <h3 className="text-sm font-bold text-white">
                                {dangerZoneAction === 'reset' ? 'Reset Local Preferences?' : 'Clear Local Cache?'}
                            </h3>
                            <p className="text-slate-400">
                                {dangerZoneAction === 'reset'
                                    ? 'This clears locally stored display preferences and reloads the page.'
                                    : 'This clears cached appearance settings stored in your browser.'}
                            </p>
                        </div>

                        <div className="flex space-x-2">
                            <button
                                onClick={() => setDangerZoneAction(null)}
                                className="flex-1 h-10 border border-white/[0.1] hover:bg-slate-800 text-white rounded-xl cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmDangerAction}
                                className="flex-1 h-10 bg-amber-600 hover:bg-amber-500 text-white font-semibold rounded-xl cursor-pointer"
                            >
                                Confirm
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {isSigningOut && (
                <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-xl z-50 flex items-center justify-center p-4">
                    <div className="text-center space-y-3">
                        <RefreshCw className="w-7 h-7 text-blue-400 animate-spin mx-auto" />
                        <p className="text-xs font-medium text-white">Signing out...</p>
                    </div>
                </div>
            )}
        </div>
    )
}
