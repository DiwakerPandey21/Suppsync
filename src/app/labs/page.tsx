'use client'

import { createClient } from '@/utils/supabase/client'
import { Suspense, useEffect, useState, useMemo, useCallback, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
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
} from 'lucide-react'
import { LogBiomarkerDialog } from '@/components/labs/log-biomarker-dialog'
import { GenotypeLogger } from '@/components/labs/genotype-logger'
import {
    BiomarkerCard,
    type BiomarkerEvaluation,
    type BiomarkerRecord,
    type BiomarkerReferenceInfo,
} from '@/components/labs/biomarker-card'
import { PageContainer } from '@/components/ui/page-container'
import { PageHeader } from '@/components/ui/page-header'
import { SectionCard } from '@/components/ui/section-card'
import { StatTile } from '@/components/ui/stat-tile'
import { EmptyState } from '@/components/ui/empty-state'
import { Button } from '@/components/ui/button'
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

function getReferenceRange(name: string): BiomarkerReferenceInfo {
    const marker = name.toLowerCase()
    if (marker.includes('vitamin d')) {
        return {
            min: 40,
            max: 80,
            range: '40 - 80',
            unit: 'ng/mL',
            desc: 'Supports bone mineral density, immune regulation, and hormone balance.',
        }
    }
    if (marker.includes('testosterone') && marker.includes('free')) {
        return {
            min: 35,
            max: 155,
            range: '35 - 155',
            unit: 'pg/mL',
            desc: 'Unbound testosterone fraction available for tissue signaling.',
        }
    }
    if (marker.includes('testosterone')) {
        return {
            min: 350,
            max: 900,
            range: '350 - 900',
            unit: 'ng/dL',
            desc: 'Total testosterone supporting muscle protein synthesis and recovery.',
        }
    }
    if (marker.includes('cortisol')) {
        return {
            min: 6,
            max: 20,
            range: '6 - 20',
            unit: 'mcg/dL',
            desc: 'Morning adrenal stress marker tied to sleep and recovery.',
        }
    }
    if (marker.includes('hba1c')) {
        return {
            min: 4.5,
            max: 5.6,
            range: '4.5 - 5.6',
            unit: '%',
            desc: '90-day average blood glucose marker.',
        }
    }
    if (marker.includes('ldl')) {
        return {
            min: 40,
            max: 100,
            range: '< 100',
            unit: 'mg/dL',
            desc: 'Low-density lipoprotein cholesterol concentration.',
        }
    }
    if (marker.includes('ferritin') || marker.includes('iron')) {
        return {
            min: 30,
            max: 150,
            range: '30 - 150',
            unit: 'ng/mL',
            desc: 'Iron storage protein supporting oxygen transport and energy.',
        }
    }
    return {
        range: 'Custom',
        unit: '',
        desc: 'Logged lab marker tracked over time.',
    }
}

function evaluateMarkerStatus(name: string, value: number): BiomarkerEvaluation {
    const ref = getReferenceRange(name)
    if (ref.min === undefined || ref.max === undefined || !Number.isFinite(value)) {
        return { label: 'Logged', tone: 'neutral' }
    }
    if (value < ref.min) return { label: 'Below Range', tone: 'warning' }
    if (value > ref.max) return { label: 'Above Range', tone: 'warning' }
    return { label: 'In Range', tone: 'positive' }
}

export default function LabsPage() {
    const [supabase] = useState(() => createClient())
    const router = useRouter()
    const [biomarkers, setBiomarkers] = useState<BiomarkerRecord[]>([])
    const [genotypes, setGenotypes] = useState<Genotype[]>([])
    const [isLoading, setIsLoading] = useState(true)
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
                setActionError(bioRes.error.message || 'Unable to load biomarkers.')
            } else if (bioRes.data) {
                setBiomarkers(bioRes.data as BiomarkerRecord[])
            }

            if (genoRes.error) {
                setActionError(genoRes.error.message || 'Unable to load genetics.')
            } else if (genoRes.data) {
                setGenotypes(genoRes.data as Genotype[])
            }
        } catch (err) {
            console.error('Failed to load labs data:', err)
            setActionError('Failed to load labs data.')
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
            await fetchData()
        } catch (err) {
            setActionError(err instanceof Error ? err.message : 'Failed to delete genetic marker.')
        }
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
            const evaluation = evaluateMarkerStatus(name, safeVal)
            return { name, latest: { ...latest, value: safeVal }, history, evaluation }
        })
    }, [groupedBiomarkers])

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
        if (!SUPPORTED_IMAGE_TYPES.includes(file.type.trim().toLowerCase())) {
            setUploadError(
                'Unsupported file format. Please upload a PNG, JPEG, or WebP screenshot/photo of your lab report, or log results manually.'
            )
            return
        }

        if (file.size <= 0) {
            setUploadError('The selected file is empty. Please choose a valid PNG, JPEG, or WebP image.')
            return
        }

        if (file.size > MAX_IMAGE_BYTES) {
            setUploadError(
                'Image file exceeds the 5 MB size limit. Please compress or crop your lab report photo and try again.'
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

            const today = new Date().toLocaleDateString('en-CA')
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
            await fetchData()
        } finally {
            setIsImportingPreview(false)
        }
    }

    const openLogBiomarkerModal = () => {
        logBiomarkerTriggerRef.current?.querySelector<HTMLButtonElement>('button')?.click()
    }

    return (
        <PageContainer className="px-0 sm:px-0 lg:px-0 space-y-6 pb-24">
            <Suspense fallback={null}>
                <ActionQueryWatcher actionName="log-lab" onTrigger={handleLogLabQueryTrigger} />
            </Suspense>

            <PageHeader
                title={
                    <span className="inline-flex items-center gap-2.5">
                        <FlaskConical className="w-6 h-6 text-[#445642]" />
                        <span>Labs &amp; Genetics</span>
                    </span>
                }
                subtitle="Track bloodwork markers, reference ranges, and genetic variants."
                actions={
                    <div className="flex items-center gap-3 flex-wrap">
                        <div className="flex bg-[#FCF9F2] border border-[#2D4B3A]/16 p-1 rounded-xl text-xs font-semibold">
                            {(['overview', 'biomarkers', 'genetics'] as const).map((tab) => (
                                <button
                                    key={tab}
                                    type="button"
                                    onClick={() => setActiveTab(tab)}
                                    className={cn(
                                        'px-3.5 py-1.5 rounded-lg capitalize transition-colors cursor-pointer',
                                        activeTab === tab
                                            ? 'bg-[#2D4B3A] text-[#F6F1E5]'
                                            : 'text-[#4A5D4D] hover:text-[#2D4B3A] hover:bg-[#E4EBE0]/70'
                                    )}
                                >
                                    {tab}
                                </button>
                            ))}
                        </div>
                        <div ref={logBiomarkerTriggerRef}>
                            <LogBiomarkerDialog onSuccess={fetchData} />
                        </div>
                    </div>
                }
            />

            {/* Informational-Only Medical Disclaimer Banner */}
            <div
                role="note"
                className="p-4 rounded-2xl bg-[#E4EBE0] border border-[#445642]/25 flex items-start gap-3 text-xs text-[#2D4B3A]"
            >
                <ShieldAlert className="w-4 h-4 text-[#445642] shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                    <strong className="font-bold">Informational tracking only:</strong> Reference ranges,
                    trend indicators, and AI-extracted lab values are for personal recordkeeping and are not
                    medical advice, diagnosis, or treatment. Always review lab results with a qualified
                    healthcare professional.
                </p>
            </div>

            {actionError && (
                <div className="p-3.5 rounded-xl bg-[#9A3422]/10 border border-[#9A3422]/30 text-xs font-medium text-[#7D2A1B] flex items-center justify-between">
                    <span>{actionError}</span>
                    <button
                        type="button"
                        onClick={() => setActionError(null)}
                        aria-label="Dismiss error"
                        className="text-[#2D4B3A] hover:text-[#1A2E23] cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            {isLoading ? (
                <div className="w-full h-48 flex items-center justify-center">
                    <Loader2 className="w-7 h-7 text-[#2D4B3A] animate-spin" />
                </div>
            ) : (
                <>
                    {activeTab === 'overview' && (
                        <div className="space-y-6">
                            {/* Summary Metrics */}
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
                                    sublabel="Known reference bounds"
                                    icon={<CheckCircle2 className="w-4 h-4" />}
                                    tone="teal"
                                />
                                <StatTile
                                    label="Needs Attention"
                                    value={summaryStats.outOfRangeCount}
                                    sublabel="Outside reference range"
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
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab('biomarkers')}
                                                className="text-xs font-semibold text-[#445642] hover:text-[#2D4B3A] transition-colors cursor-pointer"
                                            >
                                                View all charts
                                            </button>
                                        }
                                    >
                                        {latestByMarker.length === 0 ? (
                                            <EmptyState
                                                icon={<Droplet className="w-5 h-5 text-[#445642]" />}
                                                title="No Lab Results Logged Yet"
                                                description="Log bloodwork readings manually or upload a photo of your lab report to start tracking biomarkers over time."
                                                action={
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        onClick={openLogBiomarkerModal}
                                                        className="bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5]"
                                                    >
                                                        Log Result
                                                    </Button>
                                                }
                                            />
                                        ) : (
                                            <div className="space-y-3">
                                                {latestByMarker.map(({ name, latest, evaluation }) => {
                                                    const ref = getReferenceRange(name)
                                                    return (
                                                        <div
                                                            key={name}
                                                            className="p-4 rounded-xl bg-[#F6F1E5] border border-[#2D4B3A]/12 flex items-center justify-between gap-4"
                                                        >
                                                            <div className="space-y-1 min-w-0">
                                                                <div className="flex items-center space-x-2">
                                                                    {evaluation.tone === 'positive' ? (
                                                                        <CheckCircle2 className="w-4 h-4 text-[#445642] shrink-0" />
                                                                    ) : evaluation.tone === 'warning' ? (
                                                                        <AlertTriangle className="w-4 h-4 text-[#7D2A1B] shrink-0" />
                                                                    ) : (
                                                                        <Activity className="w-4 h-4 text-[#4A5D4D] shrink-0" />
                                                                    )}
                                                                    <span className="text-sm font-semibold text-[#2D4B3A] truncate">
                                                                        {name}
                                                                    </span>
                                                                </div>
                                                                <p className="text-xs text-[#4A5D4D]">
                                                                    Reference: {ref.range} {ref.unit} &bull; Logged{' '}
                                                                    {formatSafeDate(latest.record_date)}
                                                                </p>
                                                            </div>

                                                            <div className="text-right shrink-0">
                                                                <span className="text-base font-bold text-[#2D4B3A] block">
                                                                    {latest.value}{' '}
                                                                    <span className="text-xs font-medium text-[#4A5D4D]">
                                                                        {latest.unit || ''}
                                                                    </span>
                                                                </span>
                                                                <span
                                                                    className={cn(
                                                                        'text-[11px] font-semibold px-2.5 py-0.5 rounded-full inline-block mt-1',
                                                                        evaluation.tone === 'positive'
                                                                            ? 'bg-[#E4EBE0] text-[#445642] border border-[#445642]/25'
                                                                            : evaluation.tone === 'warning'
                                                                            ? 'bg-[#D5DFCE]/65 text-[#1A2E23] border border-[#2D4B3A]/25'
                                                                            : 'bg-[#EFE2D6] text-[#2D4B3A] border border-[#2D4B3A]/15'
                                                                    )}
                                                                >
                                                                    {evaluation.label}
                                                                </span>
                                                            </div>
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
                                        subtitle="Upload a clear PNG, JPEG, or WebP photo/screenshot to extract values for review."
                                    >
                                        <div className="space-y-4">
                                            <div
                                                onDragEnter={handleDrag}
                                                onDragOver={handleDrag}
                                                onDragLeave={handleDrag}
                                                onDrop={handleDrop}
                                                className={cn(
                                                    'relative border border-dashed rounded-2xl p-6 text-center transition-colors flex flex-col items-center justify-center min-h-[160px] bg-[#F6F1E5]/70',
                                                    dragActive
                                                        ? 'border-[#445642] bg-[#E4EBE0]/70'
                                                        : 'border-[#2D4B3A]/30 hover:border-[#2D4B3A]/55'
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
                                                        <Loader2 className="w-7 h-7 text-[#2D4B3A] animate-spin mx-auto" />
                                                        <p className="text-xs font-medium text-[#2D4B3A]">
                                                            Reading lab image...
                                                        </p>
                                                    </div>
                                                ) : (
                                                    <label htmlFor="file-upload" className="cursor-pointer space-y-2">
                                                        <UploadCloud className="w-8 h-8 text-[#2D4B3A] mx-auto" />
                                                        <div>
                                                            <span className="text-xs font-semibold text-[#2D4B3A] block">
                                                                Drop PNG, JPEG, or WebP image
                                                            </span>
                                                            <span className="text-[11px] text-[#4A5D4D] block mt-1">
                                                                or click to browse files (max 5 MB)
                                                            </span>
                                                        </div>
                                                    </label>
                                                )}
                                            </div>

                                            {uploadError && (
                                                <div className="p-3 rounded-xl bg-[#9A3422]/10 border border-[#9A3422]/30 text-xs font-medium text-[#7D2A1B]">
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
                            subtitle="Track specific panel metrics, reference bounds, and trends over time."
                            icon={<Activity className="w-4 h-4 text-[#445642]" />}
                        >
                            {Object.keys(groupedBiomarkers).length === 0 ? (
                                <EmptyState
                                    icon={<Droplet className="w-5 h-5 text-[#445642]" />}
                                    title="No Lab Records Yet"
                                    description="Log blood panel biomarkers (such as Vitamin D, Ferritin, or Lipids) to monitor trends over time."
                                    action={
                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={openLogBiomarkerModal}
                                            className="bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5]"
                                        >
                                            Log Result
                                        </Button>
                                    }
                                />
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {Object.entries(groupedBiomarkers).map(([name, history]) => {
                                        const latest = history[0]
                                        const latestVal = Number(latest?.value ?? 0)
                                        const safeLatestVal = Number.isFinite(latestVal) ? latestVal : 0
                                        const rangeInfo = getReferenceRange(name)
                                        const evaluation = evaluateMarkerStatus(name, safeLatestVal)
                                        const currentRange = timeRanges[name] || 'ALL'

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
                            icon={<Dna className="w-4 h-4 text-[#445642]" />}
                            action={userId ? <GenotypeLogger userId={userId} onUpdate={fetchData} /> : undefined}
                        >
                            {genotypes.length === 0 ? (
                                <EmptyState
                                    icon={<Dna className="w-5 h-5 text-[#445642]" />}
                                    title="No DNA Markers Logged"
                                    description="Record variants such as MTHFR, COMT, or APOE4 alongside your bloodwork for context when reviewing your supplement stack."
                                    action={userId ? <GenotypeLogger userId={userId} onUpdate={fetchData} /> : undefined}
                                />
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {genotypes.map((g) => (
                                        <div
                                            key={g.id}
                                            className="bg-[#F6F1E5] border border-[#2D4B3A]/14 rounded-2xl p-5 relative group hover:border-[#2D4B3A]/30 transition-colors flex flex-col justify-between"
                                        >
                                            <button
                                                type="button"
                                                onClick={() => deleteGenotype(g.id)}
                                                className="absolute top-3 right-3 p-1.5 bg-[#9A3422]/10 hover:bg-[#9A3422]/20 text-[#7D2A1B] rounded-lg opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                                                aria-label={`Delete ${g.marker_name}`}
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>

                                            <div className="space-y-3 pr-7">
                                                <div className="flex items-center space-x-2">
                                                    <Dna className="w-4 h-4 text-[#445642] shrink-0" />
                                                    <h3 className="font-bold text-[#2D4B3A] text-sm">{g.marker_name}</h3>
                                                </div>

                                                <div className="inline-block px-2.5 py-1 rounded-full bg-[#E4EBE0] border border-[#445642]/25 text-xs font-semibold text-[#445642]">
                                                    {g.status}
                                                </div>

                                                {g.notes && <p className="text-xs text-[#4A5D4D]">{g.notes}</p>}
                                            </div>

                                            <div className="mt-5 border-t border-[#2D4B3A]/12 pt-3 text-xs text-[#4A5D4D]">
                                                {g.marker_name.includes('MTHFR') &&
                                                    'Note: Consider active methylfolate forms instead of synthetic folic acid.'}
                                                {g.marker_name.includes('COMT') &&
                                                    'Note: Monitor stimulant tolerance and magnesium intake.'}
                                                {g.marker_name.includes('APOE4') &&
                                                    'Note: Monitor lipid panel trends alongside saturated fat intake.'}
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

            {/* Extracted Biomarker Preview Dialog (Preserved Review Step with Validation) */}
            {showUploadPreview && uploadedData && (
                <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center p-4 bg-[#1A2E23]/45 backdrop-blur-xs">
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Review extracted lab markers"
                        className="w-full max-w-lg bg-[#FCF9F2] border border-[#2D4B3A]/20 rounded-2xl p-6 shadow-2xl shadow-[#1A2E23]/20 text-[#2D4B3A]"
                    >
                        <div className="flex justify-between items-center border-b border-[#2D4B3A]/14 pb-3 mb-4">
                            <div className="flex items-center space-x-2">
                                <FileText className="w-5 h-5 text-[#445642]" />
                                <h3 className="font-bold text-[#2D4B3A] text-sm">Review Extracted Lab Markers</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowUploadPreview(false)}
                                className="p-1 text-[#4A5D4D] hover:text-[#2D4B3A] transition-colors cursor-pointer"
                                aria-label="Close preview"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <p className="text-xs text-[#4A5D4D] mb-3">
                            Verify and edit the values extracted from{' '}
                            <strong className="text-[#2D4B3A]">{uploadedData.fileName}</strong> before importing:
                        </p>

                        <div className="space-y-2.5 mb-4 max-h-64 overflow-y-auto pr-1">
                            {uploadedData.biomarkers.map((b, idx) => (
                                <div
                                    key={idx}
                                    className="p-3 bg-[#F6F1E5] border border-[#2D4B3A]/14 rounded-xl space-y-2 text-xs"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <input
                                            type="text"
                                            aria-label={`Marker ${idx + 1} name`}
                                            value={b.name}
                                            onChange={(e) =>
                                                updatePreviewMarker(idx, { name: e.target.value })
                                            }
                                            className="flex-1 bg-[#FFFFFF] border border-[rgba(45, 75, 58,0.55)] rounded-lg px-2.5 py-1 text-xs font-semibold text-[#2D4B3A] focus:outline-none focus:border-[#9A3422]"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => removePreviewMarker(idx)}
                                            aria-label={`Remove ${b.name}`}
                                            className="p-1 text-[#4A5D4D] hover:text-[#7D2A1B] cursor-pointer"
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
                                            className="bg-[#FFFFFF] border border-[rgba(45, 75, 58,0.55)] rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-[#445642] focus:outline-none focus:border-[#9A3422]"
                                        />
                                        <input
                                            type="text"
                                            aria-label={`Marker ${idx + 1} unit`}
                                            value={b.unit}
                                            onChange={(e) =>
                                                updatePreviewMarker(idx, { unit: e.target.value })
                                            }
                                            className="bg-[#FFFFFF] border border-[rgba(45, 75, 58,0.55)] rounded-lg px-2.5 py-1 text-xs text-[#2D4B3A] focus:outline-none focus:border-[#9A3422]"
                                        />
                                        <input
                                            type="date"
                                            aria-label={`Marker ${idx + 1} date`}
                                            value={b.date}
                                            onChange={(e) =>
                                                updatePreviewMarker(idx, { date: e.target.value })
                                            }
                                            className="bg-[#FFFFFF] border border-[rgba(45, 75, 58,0.55)] rounded-lg px-2 py-1 text-xs text-[#2D4B3A] [color-scheme:light] focus:outline-none focus:border-[#9A3422]"
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>

                        {previewError && (
                            <div className="mb-4 p-2.5 rounded-xl bg-[#9A3422]/10 border border-[#9A3422]/30 text-xs font-semibold text-[#7D2A1B]">
                                {previewError}
                            </div>
                        )}

                        <div className="flex space-x-3">
                            <button
                                type="button"
                                onClick={() => setShowUploadPreview(false)}
                                className="flex-1 bg-[#EFE2D6] hover:bg-[#D5DFCE] text-[#2D4B3A] h-10 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={saveExtractedBiomarkers}
                                disabled={isImportingPreview}
                                className="flex-1 bg-[#2D4B3A] hover:bg-[#20372A] disabled:opacity-50 text-[#F6F1E5] h-10 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                            >
                                {isImportingPreview ? 'Importing...' : 'Import Markers'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </PageContainer>
    )
}
