'use client'

import { createClient } from '@/utils/supabase/client'
import { Suspense, useEffect, useState, useMemo, useCallback, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import {
    Activity,
    Droplet,
    Dna,
    Trash2,
    CheckCircle2,
    AlertTriangle,
    FileText,
    UploadCloud,
    Loader2,
    FlaskConical,
    X,
    ShieldAlert,
    LayoutGrid,
} from 'lucide-react'
import { LogBiomarkerDialog } from '@/components/labs/log-biomarker-dialog'
import { GenotypeLogger } from '@/components/labs/genotype-logger'
import { BiomarkerCard, type BiomarkerRecord } from '@/components/labs/biomarker-card'
import {
    checkImplausibleValue,
    clearCustomReferenceRange,
    evaluateMarkerStatus,
    loadCustomReferenceRanges,
    normalizeMarkerKey,
    resolveReferenceRange,
    saveCustomReferenceRange,
    type CustomRangeOverride,
} from '@/components/labs/biomarker-ranges'
import { PillTabs, Window } from '@/components/haven/haven-controls'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { PageHeader } from '@/components/ui/page-header'
import { SectionCard } from '@/components/ui/section-card'
import { StatTile } from '@/components/ui/stat-tile'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState, LoadingSkeleton } from '@/components/ui/haven-states'
import { Button } from '@/components/ui/button'
import { getLocalDateString } from '@/lib/stats-helpers'
import { cn } from '@/lib/utils'

type Genotype = {
    id: string
    marker_name: string
    status: string
    notes: string | null
}

type ExtractedMarker = {
    name: string
    value: number
    unit: string
    date: string
}

type UploadedLabPreview = {
    fileName: string
    biomarkers: ExtractedMarker[]
}

const SUPPORTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const MAX_IMAGE_BYTES = 5 * 1024 * 1024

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

function isValidCalendarDate(dateStr: string): boolean {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim())
    if (!match) return false
    const y = Number(match[1])
    const m = Number(match[2])
    const d = Number(match[3])
    if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false
    const dt = new Date(y, m - 1, d)
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

function formatSafeDate(
    dateStr: string | null | undefined,
    options?: Intl.DateTimeFormatOptions
): string {
    if (!dateStr) return 'None'
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr)
    const parsed = isoMatch
        ? new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]))
        : new Date(dateStr)
    if (Number.isNaN(parsed.getTime())) return String(dateStr)
    return parsed.toLocaleDateString(undefined, options)
}

export default function LabsPage() {
    const [supabase] = useState(() => createClient())
    const router = useRouter()
    const { setTabs, showToast } = useHavenShell()

    const [biomarkers, setBiomarkers] = useState<BiomarkerRecord[]>([])
    const [genotypes, setGenotypes] = useState<Genotype[]>([])
    const [customRanges, setCustomRanges] = useState<Record<string, CustomRangeOverride>>(() =>
        loadCustomReferenceRanges()
    )
    const [isLoading, setIsLoading] = useState(true)
    const [loadError, setLoadError] = useState<string | null>(null)
    const [userId, setUserId] = useState<string | null>(null)
    const [activeTab, setActiveTab] = useState<'overview' | 'biomarkers' | 'genetics'>('overview')
    const [timeRanges, setTimeRanges] = useState<Record<string, 'W' | 'M' | 'Q' | 'Y' | 'ALL'>>({})
    const [actionError, setActionError] = useState<string | null>(null)

    const logBiomarkerTriggerRef = useRef<HTMLDivElement>(null)
    const [pendingLogLabAction, setPendingLogLabAction] = useState(false)

    // Lab report image upload state
    const [dragActive, setDragActive] = useState(false)
    const [uploadingFile, setUploadingFile] = useState(false)
    const [uploadError, setUploadError] = useState<string | null>(null)
    const [uploadedData, setUploadedData] = useState<UploadedLabPreview | null>(null)
    const [showUploadPreview, setShowUploadPreview] = useState(false)
    const [previewError, setPreviewError] = useState<string | null>(null)
    const [isImportingPreview, setIsImportingPreview] = useState(false)
    const [implausibleImportConfirmed, setImplausibleImportConfirmed] = useState(false)

    useEffect(() => {
        setTabs(
            <PillTabs
                label="Labs sections"
                value={activeTab}
                onChange={(id) =>
                    setActiveTab(id as 'overview' | 'biomarkers' | 'genetics')
                }
                items={[
                    {
                        id: 'overview',
                        label: 'Overview',
                        icon: <LayoutGrid className="w-4 h-4" aria-hidden="true" />,
                    },
                    {
                        id: 'biomarkers',
                        label: 'Biomarkers',
                        icon: <Activity className="w-4 h-4" aria-hidden="true" />,
                    },
                    {
                        id: 'genetics',
                        label: 'Genetics',
                        icon: <Dna className="w-4 h-4" aria-hidden="true" />,
                    },
                ]}
            />
        )
        return () => setTabs(null)
    }, [activeTab, setTabs])

    const handleLogLabQueryTrigger = useCallback(() => {
        setPendingLogLabAction(true)
    }, [])

    useEffect(() => {
        if (!pendingLogLabAction) return
        const btn = logBiomarkerTriggerRef.current?.querySelector<HTMLButtonElement>('button')
        if (btn) {
            btn.click()
            setPendingLogLabAction(false)
            router.replace('/labs', { scroll: false })
        }
    }, [pendingLogLabAction, isLoading, router])

    const fetchData = useCallback(async () => {
        setLoadError(null)
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) return
            setUserId(user.id)

            const [bioRes, genoRes] = await Promise.all([
                supabase
                    .from('biomarkers')
                    .select('*')
                    .eq('user_id', user.id)
                    .order('record_date', { ascending: false }),
                supabase
                    .from('genotypes')
                    .select('*')
                    .eq('user_id', user.id)
                    .order('created_at', { ascending: false }),
            ])

            if (bioRes.error) {
                setLoadError(bioRes.error.message || 'Unable to load biomarkers.')
            } else if (bioRes.data) {
                setBiomarkers(bioRes.data as BiomarkerRecord[])
            }

            if (genoRes.error) {
                setLoadError((prev) => prev || genoRes.error.message || 'Unable to load genetics.')
            } else if (genoRes.data) {
                setGenotypes(genoRes.data as Genotype[])
            }
        } catch (err) {
            console.error('Failed to load labs data:', err)
            setLoadError('Failed to load labs data. Please try again.')
        } finally {
            setIsLoading(false)
        }
    }, [supabase])

    useEffect(() => {
        fetchData()
        const onBiomarkerLogged = () => {
            fetchData()
        }
        window.addEventListener('suppsync:biomarker-logged', onBiomarkerLogged)
        return () => {
            window.removeEventListener('suppsync:biomarker-logged', onBiomarkerLogged)
        }
    }, [fetchData])

    const deleteGenotype = async (id: string) => {
        setActionError(null)
        try {
            const { error } = await supabase.from('genotypes').delete().eq('id', id)
            if (error) {
                setActionError(error.message || 'Failed to delete genetic marker.')
                return
            }
            showToast('DNA marker removed')
            await fetchData()
        } catch (err) {
            setActionError(err instanceof Error ? err.message : 'Failed to delete genetic marker.')
        }
    }

    const handleSaveCustomRange = (
        markerName: string,
        patch: { min?: number; max?: number; unit?: string }
    ) => {
        const next = saveCustomReferenceRange(markerName, patch)
        setCustomRanges(next)
        showToast(`Saved report range for ${markerName}`)
    }

    const handleResetCustomRange = (markerName: string) => {
        const next = clearCustomReferenceRange(markerName)
        setCustomRanges(next)
        showToast(`Reset default range for ${markerName}`)
    }

    const groupedBiomarkers = useMemo(() => {
        return biomarkers.reduce<Record<string, BiomarkerRecord[]>>((acc, current) => {
            const key = current?.name || 'Unnamed Marker'
            if (!acc[key]) {
                acc[key] = []
            }
            acc[key].push(current)
            return acc
        }, {})
    }, [biomarkers])

    const latestByMarker = useMemo(() => {
        return Object.entries(groupedBiomarkers).map(([name, history]) => {
            const latest = history[0]
            const numericVal = Number(latest?.value ?? 0)
            const safeVal = Number.isFinite(numericVal) ? numericVal : 0
            const evaluation = evaluateMarkerStatus(name, safeVal, customRanges)
            return { name, latest: { ...latest, value: safeVal }, history, evaluation }
        })
    }, [groupedBiomarkers, customRanges])

    const summaryStats = useMemo(() => {
        const distinctCount = latestByMarker.length
        const inRangeCount = latestByMarker.filter((m) => m.evaluation.tone === 'positive').length
        const outOfRangeCount = latestByMarker.filter((m) => m.evaluation.tone === 'warning').length
        const lastDraw = biomarkers[0]?.record_date
            ? formatSafeDate(biomarkers[0].record_date, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
              })
            : 'None'

        return {
            distinctCount,
            totalEntries: biomarkers.length,
            inRangeCount,
            outOfRangeCount,
            lastDraw,
            genotypeCount: genotypes.length,
        }
    }, [latestByMarker, biomarkers, genotypes])

    const flaggedPreviewMarkers = useMemo(() => {
        if (!uploadedData) return []
        return uploadedData.biomarkers
            .map((b, index) => ({
                index,
                marker: b,
                check: checkImplausibleValue(b.name, b.value, customRanges),
            }))
            .filter((entry) => entry.check.implausible)
    }, [uploadedData, customRanges])

    const handleDrag = (e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        if (e.type === 'dragenter' || e.type === 'dragover') {
            setDragActive(true)
        } else if (e.type === 'dragleave') {
            setDragActive(false)
        }
    }

    const processFile = async (file: File) => {
        setUploadError(null)
        setPreviewError(null)
        setImplausibleImportConfirmed(false)
        if (!SUPPORTED_IMAGE_TYPES.includes(file.type.trim().toLowerCase())) {
            setUploadError(
                'Unsupported file format. Upload a PNG, JPEG, or WebP photo of your lab report, or log results manually.'
            )
            return
        }

        if (file.size <= 0) {
            setUploadError('The selected file is empty. Choose a valid PNG, JPEG, or WebP image.')
            return
        }

        if (file.size > MAX_IMAGE_BYTES) {
            setUploadError(
                'Image file exceeds the 5 MB size limit. Compress or crop your lab report photo and try again.'
            )
            return
        }

        setUploadingFile(true)
        try {
            const base64Image = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader()
                reader.onload = () => {
                    if (typeof reader.result === 'string') resolve(reader.result)
                    else reject(new Error('Failed to read image file.'))
                }
                reader.onerror = () => reject(new Error('Failed to read image file.'))
                reader.readAsDataURL(file)
            })

            const today = getLocalDateString()
            const prompt = `Extract any clearly legible bloodwork or lab biomarker measurements from this image. Return ONLY a JSON array of objects with fields: "name" (string), "value" (number), "unit" (string), "date" (YYYY-MM-DD, default "${today}" if not visible). If no biomarkers are legible, return [].`

            const res = await fetch('/api/gemini', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt, image: base64Image }),
            })

            if (!res.ok) {
                throw new Error('Could not extract biomarkers from image right now.')
            }

            const data = await res.json()
            let rawText = typeof data.response === 'string' ? data.response : ''
            rawText = rawText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()

            let parsed: unknown
            try {
                parsed = JSON.parse(rawText)
            } catch {
                throw new Error(
                    'Could not parse structured lab results from this image. Try a clearer photo or manual entry.'
                )
            }

            if (!Array.isArray(parsed)) {
                throw new Error('Unexpected response format while parsing lab results.')
            }

            const validated: ExtractedMarker[] = parsed
                .filter(
                    (item): item is { name: string; value: number | string; unit: string; date?: string } =>
                        typeof item === 'object' &&
                        item !== null &&
                        typeof (item as { name?: unknown }).name === 'string' &&
                        typeof (item as { unit?: unknown }).unit === 'string'
                )
                .map((item) => ({
                    name: item.name.trim(),
                    value: Number(item.value),
                    unit: item.unit.trim(),
                    date:
                        typeof item.date === 'string' && isValidCalendarDate(item.date)
                            ? item.date.trim()
                            : today,
                }))
                .filter(
                    (item) =>
                        item.name.length > 0 &&
                        item.unit.length > 0 &&
                        Number.isFinite(item.value) &&
                        item.value >= 0
                )

            if (validated.length === 0) {
                setUploadError(
                    'No legible lab markers were found in this image. Please enter your results manually.'
                )
                return
            }

            setUploadedData({ fileName: file.name, biomarkers: validated })
            setShowUploadPreview(true)
        } catch (err: unknown) {
            setUploadError(err instanceof Error ? err.message : 'Failed to process lab image.')
        } finally {
            setUploadingFile(false)
        }
    }

    const handleDrop = async (e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        setDragActive(false)
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            await processFile(e.dataTransfer.files[0])
        }
    }

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            await processFile(e.target.files[0])
            e.target.value = ''
        }
    }

    const updatePreviewMarker = (
        index: number,
        patch: Partial<{ name: string; value: number; unit: string; date: string }>
    ) => {
        setUploadedData((prev) => {
            if (!prev) return prev
            const next = prev.biomarkers.map((item, idx) =>
                idx === index ? { ...item, ...patch } : item
            )
            return { ...prev, biomarkers: next }
        })
        setImplausibleImportConfirmed(false)
        setPreviewError(null)
    }

    const removePreviewMarker = (index: number) => {
        setUploadedData((prev) => {
            if (!prev) return prev
            const next = prev.biomarkers.filter((_, idx) => idx !== index)
            if (next.length === 0) {
                setShowUploadPreview(false)
                return null
            }
            return { ...prev, biomarkers: next }
        })
        setImplausibleImportConfirmed(false)
    }

    const saveExtractedBiomarkers = async () => {
        if (!userId || !uploadedData) return
        setActionError(null)
        setPreviewError(null)

        for (const b of uploadedData.biomarkers) {
            if (!b.name.trim() || !b.unit.trim()) {
                setPreviewError('Every marker must have a non-empty name and unit.')
                return
            }
            if (!Number.isFinite(b.value) || b.value < 0) {
                setPreviewError(`Invalid numeric value for "${b.name}".`)
                return
            }
            if (!isValidCalendarDate(b.date)) {
                setPreviewError(`Invalid date "${b.date}" for "${b.name}". Use YYYY-MM-DD.`)
                return
            }
        }

        if (flaggedPreviewMarkers.length > 0 && !implausibleImportConfirmed) {
            setPreviewError(
                'Please confirm the flagged extreme values and units before importing.'
            )
            return
        }

        setIsImportingPreview(true)
        try {
            const insertPayload = uploadedData.biomarkers.map((b) => ({
                user_id: userId,
                name: b.name.trim(),
                value: b.value,
                unit: b.unit.trim(),
                record_date: b.date.trim(),
                notes: `Imported from ${uploadedData.fileName}`,
            }))

            const { error } = await supabase.from('biomarkers').insert(insertPayload)
            if (error) {
                setActionError(error.message || 'Failed to import extracted markers.')
                return
            }

            setShowUploadPreview(false)
            setUploadedData(null)
            setImplausibleImportConfirmed(false)
            showToast(`Imported ${insertPayload.length} lab markers`)
            await fetchData()
        } finally {
            setIsImportingPreview(false)
        }
    }

    const openLogBiomarkerModal = () => {
        logBiomarkerTriggerRef.current?.querySelector<HTMLButtonElement>('button')?.click()
    }

    return (
        <Window strong className="space-y-6">
            <Suspense fallback={null}>
                <ActionQueryWatcher actionName="log-lab" onTrigger={handleLogLabQueryTrigger} />
            </Suspense>

            <PageHeader
                title={
                    <span className="inline-flex items-center gap-2.5">
                        <FlaskConical className="w-6 h-6 text-[#7ee8d0]" aria-hidden="true" />
                        <span>Labs &amp; Genetics</span>
                    </span>
                }
                subtitle="Track bloodwork markers, lab report reference ranges, and genetic variants."
                actions={
                    <div className="flex items-center gap-2.5 flex-wrap">
                        <div ref={logBiomarkerTriggerRef}>
                            <LogBiomarkerDialog onSuccess={fetchData} />
                        </div>
                    </div>
                }
            />

            {/* Informational-Only Medical Disclaimer Banner with /disclaimer link */}
            <div
                role="note"
                className="p-4 rounded-[22px] bg-white/[0.08] border border-white/16 flex items-start gap-3 text-xs text-white/90"
            >
                <ShieldAlert className="w-4 h-4 text-[#7ee8d0] shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">
                    <strong className="font-semibold text-white">Informational tracking only:</strong>{' '}
                    Reference ranges vary between laboratories. Prefer the range printed on your report
                    and review results with a qualified clinician.{' '}
                    <Link
                        href="/disclaimer"
                        className="text-[#e3fbb0] font-semibold underline underline-offset-4 hover:text-white"
                    >
                        Read medical disclaimer
                    </Link>
                </p>
            </div>

            {actionError && (
                <div
                    role="alert"
                    className="p-3.5 rounded-2xl bg-[#e56b5e]/16 border border-[#ffd0ca]/35 text-xs font-medium text-[#ffd0ca] flex items-center justify-between gap-3"
                >
                    <span>{actionError}</span>
                    <button
                        type="button"
                        onClick={() => setActionError(null)}
                        aria-label="Dismiss error"
                        className="text-white/80 hover:text-white cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            {isLoading ? (
                <LoadingSkeleton rows={4} />
            ) : loadError ? (
                <ErrorState message={loadError} onRetry={fetchData} />
            ) : (
                <>
                    {activeTab === 'overview' && (
                        <div className="space-y-6">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                                <StatTile
                                    label="Tracked Markers"
                                    value={summaryStats.distinctCount}
                                    sublabel={`${summaryStats.totalEntries} total entries`}
                                    icon={<FlaskConical className="w-4 h-4" />}
                                />
                                <StatTile
                                    label="Within Reference"
                                    value={summaryStats.inRangeCount}
                                    sublabel="Active report bounds"
                                    icon={<CheckCircle2 className="w-4 h-4" />}
                                    tone="teal"
                                />
                                <StatTile
                                    label="Outside Range"
                                    value={summaryStats.outOfRangeCount}
                                    sublabel="Discuss with a doctor"
                                    icon={<AlertTriangle className="w-4 h-4" />}
                                    tone={summaryStats.outOfRangeCount > 0 ? 'ember' : 'default'}
                                />
                                <StatTile
                                    label="Last Lab Draw"
                                    value={summaryStats.lastDraw}
                                    sublabel={`${summaryStats.genotypeCount} DNA markers`}
                                    icon={<Activity className="w-4 h-4" />}
                                />
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                {/* Left: Latest Marker Readings */}
                                <div className="lg:col-span-2">
                                    <SectionCard
                                        title="Latest Marker Summary"
                                        action={
                                            <div className="flex items-center gap-3">
                                                <Link
                                                    href="/disclaimer"
                                                    className="text-xs font-medium text-white/75 hover:text-[#e3fbb0] underline underline-offset-4"
                                                >
                                                    Disclaimer
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveTab('biomarkers')}
                                                    className="text-xs font-semibold text-[#7ee8d0] hover:text-[#e3fbb0] transition-colors cursor-pointer"
                                                >
                                                    View all charts
                                                </button>
                                            </div>
                                        }
                                    >
                                        {latestByMarker.length === 0 ? (
                                            <EmptyState
                                                icon={<Droplet className="w-5 h-5" />}
                                                title="No lab results logged yet"
                                                description="Log bloodwork readings manually or upload a photo of your lab report to start tracking biomarkers over time."
                                                action={
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        onClick={openLogBiomarkerModal}
                                                    >
                                                        Log result
                                                    </Button>
                                                }
                                            />
                                        ) : (
                                            <div className="space-y-3">
                                                {latestByMarker.map(({ name, latest, evaluation }) => {
                                                    const ref = resolveReferenceRange(name, customRanges)
                                                    return (
                                                        <div
                                                            key={name}
                                                            className="p-4 rounded-2xl bg-white/[0.06] border border-white/14 space-y-2"
                                                        >
                                                            <div className="flex items-center justify-between gap-4">
                                                                <div className="space-y-1 min-w-0">
                                                                    <div className="flex items-center space-x-2">
                                                                        {evaluation.tone === 'positive' ? (
                                                                            <CheckCircle2
                                                                                className="w-4 h-4 text-[#7ee8d0] shrink-0"
                                                                                aria-hidden="true"
                                                                            />
                                                                        ) : evaluation.tone === 'warning' ? (
                                                                            <AlertTriangle
                                                                                className="w-4 h-4 text-[#ffd0ca] shrink-0"
                                                                                aria-hidden="true"
                                                                            />
                                                                        ) : (
                                                                            <Activity
                                                                                className="w-4 h-4 text-white/80 shrink-0"
                                                                                aria-hidden="true"
                                                                            />
                                                                        )}
                                                                        <span className="text-sm font-semibold text-white truncate">
                                                                            {name}
                                                                        </span>
                                                                    </div>
                                                                    <p className="text-xs text-white/80">
                                                                        Reference: {ref.range} {ref.unit} &bull; Logged{' '}
                                                                        {formatSafeDate(latest.record_date)}
                                                                    </p>
                                                                </div>

                                                                <div className="text-right shrink-0">
                                                                    <span className="text-base font-bold text-white block tabular-nums">
                                                                        {latest.value}{' '}
                                                                        <span className="text-xs font-medium text-[#7ee8d0]">
                                                                            {latest.unit || ''}
                                                                        </span>
                                                                    </span>
                                                                    <span
                                                                        className={cn(
                                                                            'text-[11px] font-semibold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 mt-1 border',
                                                                            evaluation.tone === 'positive'
                                                                                ? 'bg-[#3cc4b4]/20 text-[#e3fbb0] border-[#7ee8d0]/35'
                                                                                : evaluation.tone === 'warning'
                                                                                ? 'bg-[#e56b5e]/20 text-[#ffd0ca] border-[#ffd0ca]/35'
                                                                                : 'bg-white/10 text-white/85 border-white/18'
                                                                        )}
                                                                    >
                                                                        {evaluation.label}
                                                                    </span>
                                                                </div>
                                                            </div>

                                                            {evaluation.tone === 'warning' && (
                                                                <p className="text-xs font-medium text-[#ffd0ca] flex items-center gap-1.5 pt-1 border-t border-white/10">
                                                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                                                    <span>Outside the reference range. Discuss it with a doctor.</span>
                                                                </p>
                                                            )}
                                                        </div>
                                                    )
                                                })}
                                            </div>
                                        )}
                                    </SectionCard>
                                </div>

                                {/* Right: Upload Lab Report Image */}
                                <div>
                                    <SectionCard
                                        title="Import Lab Report Image"
                                        subtitle="Upload a clear PNG, JPEG, or WebP photo to extract values for review."
                                        action={
                                            <Link
                                                href="/disclaimer"
                                                className="text-xs font-medium text-[#7ee8d0] hover:text-[#e3fbb0] underline underline-offset-4"
                                            >
                                                Disclaimer
                                            </Link>
                                        }
                                    >
                                        <div className="space-y-4">
                                            <div
                                                onDragEnter={handleDrag}
                                                onDragOver={handleDrag}
                                                onDragLeave={handleDrag}
                                                onDrop={handleDrop}
                                                className={cn(
                                                    'relative border border-dashed rounded-2xl p-6 text-center transition-colors flex flex-col items-center justify-center min-h-[160px] bg-white/[0.05]',
                                                    dragActive
                                                        ? 'border-[#7ee8d0] bg-[#3cc4b4]/14'
                                                        : 'border-white/25 hover:border-white/45'
                                                )}
                                            >
                                                <input
                                                    type="file"
                                                    id="file-upload"
                                                    className="hidden"
                                                    onChange={handleFileChange}
                                                    accept="image/png,image/jpeg,image/webp"
                                                />

                                                {uploadingFile ? (
                                                    <div className="space-y-2">
                                                        <Loader2 className="w-7 h-7 text-[#7ee8d0] animate-spin mx-auto" />
                                                        <p className="text-xs font-medium text-white">
                                                            Reading lab image...
                                                        </p>
                                                    </div>
                                                ) : (
                                                    <label htmlFor="file-upload" className="cursor-pointer space-y-2">
                                                        <UploadCloud className="w-8 h-8 text-[#7ee8d0] mx-auto" aria-hidden="true" />
                                                        <div>
                                                            <span className="text-xs font-semibold text-white block">
                                                                Drop PNG, JPEG, or WebP image
                                                            </span>
                                                            <span className="text-[11px] text-white/75 block mt-1">
                                                                or click to browse files (max 5 MB)
                                                            </span>
                                                        </div>
                                                    </label>
                                                )}
                                            </div>

                                            <p className="text-[11px] text-white/75 leading-relaxed">
                                                AI extraction may misread handwritten or blurred scans. Always verify numbers and units against your printed report.{' '}
                                                <Link
                                                    href="/disclaimer"
                                                    className="text-[#e3fbb0] underline underline-offset-4"
                                                >
                                                    Medical disclaimer
                                                </Link>
                                            </p>

                                            {uploadError && (
                                                <div
                                                    role="alert"
                                                    className="p-3 rounded-2xl bg-[#e56b5e]/16 border border-[#ffd0ca]/35 text-xs font-medium text-[#ffd0ca]"
                                                >
                                                    {uploadError}
                                                </div>
                                            )}
                                        </div>
                                    </SectionCard>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'biomarkers' && (
                        <SectionCard
                            title="Biomarker History"
                            subtitle="Track panel metrics, customize report bounds, and review trends."
                            icon={<Activity className="w-4 h-4" />}
                            action={
                                <Link
                                    href="/disclaimer"
                                    className="text-xs font-medium text-[#7ee8d0] hover:text-[#e3fbb0] underline underline-offset-4"
                                >
                                    Medical disclaimer
                                </Link>
                            }
                        >
                            {Object.keys(groupedBiomarkers).length === 0 ? (
                                <EmptyState
                                    icon={<Droplet className="w-5 h-5" />}
                                    title="No lab records yet"
                                    description="Log blood panel biomarkers (such as Vitamin D, Ferritin, or Lipids) to monitor trends over time."
                                    action={
                                        <Button type="button" size="sm" onClick={openLogBiomarkerModal}>
                                            Log result
                                        </Button>
                                    }
                                />
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {Object.entries(groupedBiomarkers).map(([name, history]) => {
                                        const latest = history[0]
                                        const latestVal = Number(latest?.value ?? 0)
                                        const safeLatestVal = Number.isFinite(latestVal) ? latestVal : 0
                                        const rangeInfo = resolveReferenceRange(name, customRanges)
                                        const evaluation = evaluateMarkerStatus(
                                            name,
                                            safeLatestVal,
                                            customRanges
                                        )
                                        const currentRange = timeRanges[name] || 'ALL'
                                        const hasCustom = Boolean(
                                            customRanges[normalizeMarkerKey(name)]
                                        )

                                        return (
                                            <BiomarkerCard
                                                key={name}
                                                name={name}
                                                history={history}
                                                rangeInfo={rangeInfo}
                                                evaluation={evaluation}
                                                formattedLatestDate={formatSafeDate(latest?.record_date)}
                                                timeRange={currentRange}
                                                onTimeRangeChange={(scale) =>
                                                    setTimeRanges((prev) => ({ ...prev, [name]: scale }))
                                                }
                                                isCustomRange={hasCustom}
                                                onSaveCustomRange={(patch) =>
                                                    handleSaveCustomRange(name, patch)
                                                }
                                                onResetCustomRange={() =>
                                                    handleResetCustomRange(name)
                                                }
                                            />
                                        )
                                    })}
                                </div>
                            )}
                        </SectionCard>
                    )}

                    {activeTab === 'genetics' && (
                        <SectionCard
                            title="Genetics"
                            subtitle="Keep track of genetic markers relevant to nutrition and supplementation."
                            icon={<Dna className="w-4 h-4" />}
                            action={
                                <div className="flex items-center gap-3">
                                    <Link
                                        href="/disclaimer"
                                        className="text-xs font-medium text-[#7ee8d0] hover:text-[#e3fbb0] underline underline-offset-4"
                                    >
                                        Disclaimer
                                    </Link>
                                    {userId ? <GenotypeLogger userId={userId} onUpdate={fetchData} /> : null}
                                </div>
                            }
                        >
                            {genotypes.length === 0 ? (
                                <EmptyState
                                    icon={<Dna className="w-5 h-5" />}
                                    title="No DNA markers logged"
                                    description="Record variants such as MTHFR, COMT, or APOE4 alongside your bloodwork for context when reviewing your supplement stack."
                                    action={userId ? <GenotypeLogger userId={userId} onUpdate={fetchData} /> : undefined}
                                />
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {genotypes.map((g) => (
                                        <div
                                            key={g.id}
                                            className="bg-white/[0.06] border border-white/14 rounded-2xl p-5 relative group hover:border-white/28 transition-colors flex flex-col justify-between"
                                        >
                                            <button
                                                type="button"
                                                onClick={() => deleteGenotype(g.id)}
                                                className="absolute top-3 right-3 p-1.5 bg-[#e56b5e]/18 hover:bg-[#e56b5e]/30 text-[#ffd0ca] rounded-lg opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                                                aria-label={`Delete ${g.marker_name}`}
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>

                                            <div className="space-y-3 pr-7">
                                                <div className="flex items-center space-x-2">
                                                    <Dna className="w-4 h-4 text-[#7ee8d0] shrink-0" aria-hidden="true" />
                                                    <h3 className="font-semibold text-white text-sm">
                                                        {g.marker_name}
                                                    </h3>
                                                </div>

                                                <div className="inline-block px-2.5 py-1 rounded-full bg-[#3cc4b4]/20 border border-[#7ee8d0]/30 text-xs font-semibold text-[#e3fbb0]">
                                                    {g.status}
                                                </div>

                                                {g.notes && <p className="text-xs text-white/80">{g.notes}</p>}
                                            </div>

                                            <div className="mt-5 border-t border-white/12 pt-3 text-xs text-white/78">
                                                {g.marker_name.includes('MTHFR') &&
                                                    'Note: Discuss folate form preferences with your clinician.'}
                                                {g.marker_name.includes('COMT') &&
                                                    'Note: Monitor stimulant tolerance and sleep quality.'}
                                                {g.marker_name.includes('APOE4') &&
                                                    'Note: Monitor lipid panel trends with your clinician.'}
                                                {!g.marker_name.includes('MTHFR') &&
                                                    !g.marker_name.includes('COMT') &&
                                                    !g.marker_name.includes('APOE4') &&
                                                    'Saved to your personal genetics reference.'}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </SectionCard>
                    )}
                </>
            )}

            {/* Extracted Biomarker Preview Dialog (with implausible value confirmation) */}
            {showUploadPreview && uploadedData && (
                <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center p-4 bg-[#1b1d19]/70 backdrop-blur-xs">
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Review extracted lab markers"
                        className="hv-glass hv-strong w-full max-w-lg rounded-[28px] p-6 text-white space-y-4 max-h-[90vh] overflow-y-auto"
                    >
                        <div className="flex justify-between items-center border-b border-white/14 pb-3">
                            <div className="flex items-center space-x-2">
                                <FileText className="w-5 h-5 text-[#7ee8d0]" aria-hidden="true" />
                                <h3 className="font-semibold text-white text-base">
                                    Review extracted lab markers
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowUploadPreview(false)}
                                className="p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/14 transition-colors cursor-pointer"
                                aria-label="Close preview"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <p className="text-xs text-white/82">
                            Verify and edit the values extracted from{' '}
                            <strong className="text-white">{uploadedData.fileName}</strong> before importing.{' '}
                            <Link
                                href="/disclaimer"
                                className="text-[#e3fbb0] underline underline-offset-4"
                            >
                                Medical disclaimer
                            </Link>
                        </p>

                        <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                            {uploadedData.biomarkers.map((b, idx) => {
                                const check = checkImplausibleValue(b.name, b.value, customRanges)
                                return (
                                    <div
                                        key={idx}
                                        className={cn(
                                            'p-3 rounded-2xl border space-y-2 text-xs',
                                            check.implausible
                                                ? 'bg-[#e56b5e]/16 border-[#ffd0ca]/40'
                                                : 'bg-white/[0.06] border-white/14'
                                        )}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <input
                                                type="text"
                                                aria-label={`Marker ${idx + 1} name`}
                                                value={b.name}
                                                onChange={(e) =>
                                                    updatePreviewMarker(idx, { name: e.target.value })
                                                }
                                                className="flex-1 bg-white/10 border border-white/24 rounded-xl px-3 py-1.5 text-xs font-semibold text-white focus:outline-none focus:border-[#e3fbb0]"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => removePreviewMarker(idx)}
                                                aria-label={`Remove ${b.name}`}
                                                className="p-1.5 text-white/75 hover:text-[#ffd0ca] cursor-pointer"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2">
                                            <input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                aria-label={`Marker ${idx + 1} value`}
                                                value={Number.isFinite(b.value) ? b.value : ''}
                                                onChange={(e) =>
                                                    updatePreviewMarker(idx, {
                                                        value: parseFloat(e.target.value),
                                                    })
                                                }
                                                className="bg-white/10 border border-white/24 rounded-xl px-2.5 py-1.5 text-xs font-mono font-bold text-[#7ee8d0] focus:outline-none focus:border-[#e3fbb0]"
                                            />
                                            <input
                                                type="text"
                                                aria-label={`Marker ${idx + 1} unit`}
                                                value={b.unit}
                                                onChange={(e) =>
                                                    updatePreviewMarker(idx, { unit: e.target.value })
                                                }
                                                className="bg-white/10 border border-white/24 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#e3fbb0]"
                                            />
                                            <input
                                                type="date"
                                                aria-label={`Marker ${idx + 1} date`}
                                                value={b.date}
                                                onChange={(e) =>
                                                    updatePreviewMarker(idx, { date: e.target.value })
                                                }
                                                className="bg-white/10 border border-white/24 rounded-xl px-2 py-1.5 text-xs text-white [color-scheme:dark] focus:outline-none focus:border-[#e3fbb0]"
                                            />
                                        </div>
                                        {check.implausible && (
                                            <p className="text-[11px] text-[#ffd0ca] flex items-center gap-1.5">
                                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                                <span>
                                                    {b.value} {b.unit} is {check.reason}. Verify value and unit.
                                                </span>
                                            </p>
                                        )}
                                    </div>
                                )
                            })}
                        </div>

                        {flaggedPreviewMarkers.length > 0 && (
                            <div
                                role="alert"
                                className="p-3.5 rounded-2xl bg-[#e56b5e]/18 border border-[#ffd0ca]/40 space-y-2 text-xs text-[#ffd0ca]"
                            >
                                <p className="font-semibold text-white">
                                    Confirm extreme extracted values before saving
                                </p>
                                <label className="flex items-start gap-2 cursor-pointer text-white font-medium">
                                    <input
                                        type="checkbox"
                                        checked={implausibleImportConfirmed}
                                        onChange={(e) =>
                                            setImplausibleImportConfirmed(e.target.checked)
                                        }
                                        className="mt-0.5 size-4 accent-[#3cc4b4]"
                                    />
                                    <span>
                                        I verified the values and units for:{' '}
                                        {flaggedPreviewMarkers
                                            .map(
                                                (m) =>
                                                    `${m.marker.name} (${m.marker.value} ${m.marker.unit})`
                                            )
                                            .join(', ')}
                                    </span>
                                </label>
                            </div>
                        )}

                        {previewError && (
                            <div
                                role="alert"
                                className="p-3 rounded-2xl bg-[#e56b5e]/16 border border-[#ffd0ca]/35 text-xs font-semibold text-[#ffd0ca]"
                            >
                                {previewError}
                            </div>
                        )}

                        <div className="flex space-x-3 pt-1">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setShowUploadPreview(false)}
                                className="flex-1 h-10"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                onClick={saveExtractedBiomarkers}
                                disabled={
                                    isImportingPreview ||
                                    (flaggedPreviewMarkers.length > 0 && !implausibleImportConfirmed)
                                }
                                className="flex-1 h-10"
                            >
                                {isImportingPreview ? 'Importing...' : 'Import markers'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </Window>
    )
}
