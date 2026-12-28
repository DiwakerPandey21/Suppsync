'use client'

import { createClient } from '@/utils/supabase/client'
import { useEffect, useState, useMemo, useCallback } from 'react'
import {
    Activity,
    Droplet,
    Dna,
    Trash2,
    ArrowUpRight,
    ArrowDownRight,
    CheckCircle2,
    AlertTriangle,
    FileText,
    UploadCloud,
    Loader2,
    FlaskConical,
} from 'lucide-react'
import { LogBiomarkerDialog } from '@/components/labs/log-biomarker-dialog'
import { BiomarkerChart } from '@/components/labs/biomarker-chart'
import { GenotypeLogger } from '@/components/labs/genotype-logger'
import { cn } from '@/lib/utils'

type Biomarker = {
    id: string
    name: string
    value: number
    unit: string
    record_date: string
    notes: string | null
}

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

function getReferenceRange(name: string): {
    min?: number
    max?: number
    range: string
    unit: string
    desc: string
} {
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

function evaluateMarkerStatus(name: string, value: number): {
    label: string
    tone: 'emerald' | 'amber' | 'slate'
} {
    const ref = getReferenceRange(name)
    if (ref.min === undefined || ref.max === undefined) {
        return { label: 'Logged', tone: 'slate' }
    }
    if (value < ref.min) return { label: 'Below Range', tone: 'amber' }
    if (value > ref.max) return { label: 'Above Range', tone: 'amber' }
    return { label: 'In Range', tone: 'emerald' }
}

export default function LabsPage() {
    const [supabase] = useState(() => createClient())
    const [biomarkers, setBiomarkers] = useState<Biomarker[]>([])
    const [genotypes, setGenotypes] = useState<Genotype[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [userId, setUserId] = useState<string | null>(null)
    const [activeTab, setActiveTab] = useState<'overview' | 'biomarkers' | 'genetics'>('overview')
    const [timeRanges, setTimeRanges] = useState<Record<string, 'W' | 'M' | 'Q' | 'Y' | 'ALL'>>({})

    // Lab report image upload state
    const [dragActive, setDragActive] = useState(false)
    const [uploadingFile, setUploadingFile] = useState(false)
    const [uploadError, setUploadError] = useState<string | null>(null)
    const [uploadedData, setUploadedData] = useState<UploadedLabPreview | null>(null)
    const [showUploadPreview, setShowUploadPreview] = useState(false)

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

            if (bioRes.data) setBiomarkers(bioRes.data as Biomarker[])
            if (genoRes.data) setGenotypes(genoRes.data as Genotype[])
        } catch (err) {
            console.error('Failed to load labs data:', err)
        } finally {
            setIsLoading(false)
        }
    }, [supabase])

    useEffect(() => {
        fetchData()
    }, [fetchData])

    const deleteGenotype = async (id: string) => {
        await supabase.from('genotypes').delete().eq('id', id)
        await fetchData()
    }

    const groupedBiomarkers = useMemo(() => {
        return biomarkers.reduce<Record<string, Biomarker[]>>((acc, current) => {
            if (!acc[current.name]) {
                acc[current.name] = []
            }
            acc[current.name].push(current)
            return acc
        }, {})
    }, [biomarkers])

    const latestByMarker = useMemo(() => {
        return Object.entries(groupedBiomarkers).map(([name, history]) => {
            const latest = history[0]
            const evaluation = evaluateMarkerStatus(name, latest.value)
            return { name, latest, history, evaluation }
        })
    }, [groupedBiomarkers])

    const summaryStats = useMemo(() => {
        const distinctCount = latestByMarker.length
        const inRangeCount = latestByMarker.filter((m) => m.evaluation.tone === 'emerald').length
        const outOfRangeCount = latestByMarker.filter((m) => m.evaluation.tone === 'amber').length
        const lastDraw = biomarkers[0]?.record_date
            ? new Date(biomarkers[0].record_date).toLocaleDateString(undefined, {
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
        if (!SUPPORTED_IMAGE_TYPES.includes(file.type)) {
            setUploadError(
                'Unsupported file format. Please upload a PNG, JPEG, or WebP screenshot/photo of your lab report, or log results manually.'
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

            const today = new Date().toISOString().split('T')[0]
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
                throw new Error('Could not parse structured lab results from this image. Try a clearer photo or manual entry.')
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
                        typeof item.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date)
                            ? item.date
                            : today,
                }))
                .filter((item) => item.name.length > 0 && item.unit.length > 0 && Number.isFinite(item.value))

            if (validated.length === 0) {
                setUploadError('No legible lab markers were found in this image. Please enter your results manually.')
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

    const saveExtractedBiomarkers = async () => {
        if (!userId || !uploadedData) return

        const insertPayload = uploadedData.biomarkers.map((b) => ({
            user_id: userId,
            name: b.name,
            value: b.value,
            unit: b.unit,
            record_date: b.date,
            notes: `Imported from ${uploadedData.fileName}`,
        }))

        await supabase.from('biomarkers').insert(insertPayload)
        setShowUploadPreview(false)
        setUploadedData(null)
        await fetchData()
    }

    return (
        <div className="flex min-h-screen flex-col pt-8 pb-32 px-4 max-w-6xl mx-auto space-y-8">
            {/* Header & Tabs */}
            <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
                <div>
                    <div className="flex items-center space-x-2">
                        <FlaskConical className="w-5 h-5 text-blue-400" />
                        <h1 className="text-2xl font-bold text-white tracking-tight">Labs &amp; Genetics</h1>
                    </div>
                    <p className="text-slate-400 text-xs mt-0.5">
                        Track bloodwork markers, reference ranges, and genetic variants.
                    </p>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                    <div className="flex bg-slate-900 border border-white/[0.08] p-1 rounded-xl text-xs font-medium">
                        {(['overview', 'biomarkers', 'genetics'] as const).map((tab) => (
                            <button
                                key={tab}
                                onClick={() => setActiveTab(tab)}
                                className={cn(
                                    'px-3.5 py-1.5 rounded-lg capitalize transition-colors cursor-pointer',
                                    activeTab === tab
                                        ? 'bg-blue-600 text-white'
                                        : 'text-slate-400 hover:text-white'
                                )}
                            >
                                {tab}
                            </button>
                        ))}
                    </div>
                    <LogBiomarkerDialog />
                </div>
            </div>

            {isLoading ? (
                <div className="w-full h-48 flex items-center justify-center">
                    <Loader2 className="w-7 h-7 text-blue-500 animate-spin" />
                </div>
            ) : (
                <>
                    {activeTab === 'overview' && (
                        <div className="space-y-6">
                            {/* Summary Metrics */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <div className="p-4 rounded-2xl bg-[#0f172a] border border-white/[0.08]">
                                    <span className="text-xs text-slate-400 block">Tracked Markers</span>
                                    <span className="text-2xl font-bold text-white mt-1 block">
                                        {summaryStats.distinctCount}
                                    </span>
                                    <span className="text-[11px] text-slate-500 block">
                                        {summaryStats.totalEntries} total entries
                                    </span>
                                </div>

                                <div className="p-4 rounded-2xl bg-[#0f172a] border border-white/[0.08]">
                                    <span className="text-xs text-slate-400 block">Within Reference</span>
                                    <span className="text-2xl font-bold text-emerald-400 mt-1 block">
                                        {summaryStats.inRangeCount}
                                    </span>
                                    <span className="text-[11px] text-slate-500 block">Known reference bounds</span>
                                </div>

                                <div className="p-4 rounded-2xl bg-[#0f172a] border border-white/[0.08]">
                                    <span className="text-xs text-slate-400 block">Needs Attention</span>
                                    <span className="text-2xl font-bold text-amber-400 mt-1 block">
                                        {summaryStats.outOfRangeCount}
                                    </span>
                                    <span className="text-[11px] text-slate-500 block">Outside reference range</span>
                                </div>

                                <div className="p-4 rounded-2xl bg-[#0f172a] border border-white/[0.08]">
                                    <span className="text-xs text-slate-400 block">Last Lab Draw</span>
                                    <span className="text-lg font-bold text-white mt-1 block">
                                        {summaryStats.lastDraw}
                                    </span>
                                    <span className="text-[11px] text-slate-500 block">
                                        {summaryStats.genotypeCount} DNA markers
                                    </span>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                {/* Left: Latest Marker Readings */}
                                <div className="lg:col-span-2 space-y-4">
                                    <div className="p-6 rounded-2xl bg-[#0f172a] border border-white/[0.08] space-y-4">
                                        <div className="flex items-center justify-between">
                                            <h2 className="text-sm font-semibold text-white">
                                                Latest Marker Summary
                                            </h2>
                                            <button
                                                onClick={() => setActiveTab('biomarkers')}
                                                className="text-xs text-blue-400 hover:text-blue-300 cursor-pointer"
                                            >
                                                View all charts
                                            </button>
                                        </div>

                                        {latestByMarker.length === 0 ? (
                                            <div className="py-10 text-center space-y-3 border border-dashed border-white/10 rounded-xl p-6">
                                                <Droplet className="w-8 h-8 text-blue-400 mx-auto" />
                                                <h3 className="text-sm font-semibold text-white">
                                                    No Lab Results Logged Yet
                                                </h3>
                                                <p className="text-xs text-slate-400 max-w-md mx-auto">
                                                    Log bloodwork readings manually or upload a photo of your lab report to start tracking biomarkers over time.
                                                </p>
                                            </div>
                                        ) : (
                                            <div className="space-y-3">
                                                {latestByMarker.map(({ name, latest, evaluation }) => {
                                                    const ref = getReferenceRange(name)
                                                    return (
                                                        <div
                                                            key={name}
                                                            className="p-4 rounded-xl bg-slate-900/70 border border-white/[0.06] flex items-center justify-between gap-4"
                                                        >
                                                            <div className="space-y-1">
                                                                <div className="flex items-center space-x-2">
                                                                    {evaluation.tone === 'emerald' ? (
                                                                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                                                                    ) : evaluation.tone === 'amber' ? (
                                                                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                                                                    ) : (
                                                                        <Activity className="w-4 h-4 text-slate-400 shrink-0" />
                                                                    )}
                                                                    <span className="text-sm font-semibold text-white">
                                                                        {name}
                                                                    </span>
                                                                </div>
                                                                <p className="text-xs text-slate-400">
                                                                    Reference: {ref.range} {ref.unit} • Logged {latest.record_date}
                                                                </p>
                                                            </div>

                                                            <div className="text-right shrink-0">
                                                                <span className="text-base font-bold text-white block">
                                                                    {latest.value}{' '}
                                                                    <span className="text-xs font-normal text-slate-400">
                                                                        {latest.unit}
                                                                    </span>
                                                                </span>
                                                                <span
                                                                    className={cn(
                                                                        'text-[11px] font-medium px-2 py-0.5 rounded-full inline-block mt-1',
                                                                        evaluation.tone === 'emerald'
                                                                            ? 'bg-emerald-500/10 text-emerald-400'
                                                                            : evaluation.tone === 'amber'
                                                                            ? 'bg-amber-500/10 text-amber-400'
                                                                            : 'bg-slate-800 text-slate-300'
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
                                    </div>
                                </div>

                                {/* Right: Upload Lab Report Image */}
                                <div className="space-y-4">
                                    <div className="p-6 rounded-2xl bg-[#0f172a] border border-white/[0.08] space-y-4">
                                        <div>
                                            <h2 className="text-sm font-semibold text-white">Import Lab Report Image</h2>
                                            <p className="text-xs text-slate-400 mt-1">
                                                Upload a clear PNG, JPEG, or WebP photo/screenshot to extract values for review.
                                            </p>
                                        </div>

                                        <div
                                            onDragEnter={handleDrag}
                                            onDragOver={handleDrag}
                                            onDragLeave={handleDrag}
                                            onDrop={handleDrop}
                                            className={cn(
                                                'relative border border-dashed rounded-2xl p-6 text-center transition-colors flex flex-col items-center justify-center min-h-[160px] bg-slate-900/50',
                                                dragActive
                                                    ? 'border-blue-500 bg-blue-500/5'
                                                    : 'border-white/15 hover:border-white/25'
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
                                                    <Loader2 className="w-7 h-7 text-blue-500 animate-spin mx-auto" />
                                                    <p className="text-xs font-medium text-slate-300">
                                                        Reading lab image...
                                                    </p>
                                                </div>
                                            ) : (
                                                <label htmlFor="file-upload" className="cursor-pointer space-y-2">
                                                    <UploadCloud className="w-8 h-8 text-slate-400 mx-auto" />
                                                    <div>
                                                        <span className="text-xs font-semibold text-white block">
                                                            Drop PNG, JPEG, or WebP image
                                                        </span>
                                                        <span className="text-[11px] text-slate-500 block mt-1">
                                                            or click to browse files
                                                        </span>
                                                    </div>
                                                </label>
                                            )}
                                        </div>

                                        {uploadError && (
                                            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300">
                                                {uploadError}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'biomarkers' && (
                        <div className="space-y-6">
                            <div className="w-full flex justify-between items-end pb-4 border-b border-white/[0.06]">
                                <div>
                                    <h2 className="text-lg font-bold text-white">Biomarker History</h2>
                                    <p className="text-slate-400 text-xs mt-0.5">
                                        Track specific panel metrics over time
                                    </p>
                                </div>
                            </div>

                            {Object.keys(groupedBiomarkers).length === 0 ? (
                                <div className="w-full bg-[#0f172a] border border-white/[0.08] rounded-2xl p-8 flex flex-col items-center justify-center text-center">
                                    <div className="w-14 h-14 bg-blue-500/10 rounded-full flex items-center justify-center mb-4 border border-blue-500/20">
                                        <Droplet className="w-7 h-7 text-blue-400" />
                                    </div>
                                    <h3 className="text-base font-bold text-white mb-2">No Lab Records Yet</h3>
                                    <p className="text-slate-400 text-xs mb-6 max-w-xs leading-relaxed">
                                        Log blood panel biomarkers (such as Vitamin D, Ferritin, or Lipids) to monitor trends over time.
                                    </p>
                                    <LogBiomarkerDialog />
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {Object.entries(groupedBiomarkers).map(([name, history]) => {
                                        const latest = history[0]
                                        const rangeInfo = getReferenceRange(name)
                                        const currentRange = timeRanges[name] || 'ALL'

                                        const differenceMetrics = (() => {
                                            if (history.length < 2) return null
                                            const prev = history[1].value
                                            if (prev === 0) return null
                                            const diff = latest.value - prev
                                            const percent = Math.round((diff / prev) * 100)
                                            return { diff, percent }
                                        })()

                                        return (
                                            <div
                                                key={name}
                                                className="bg-[#0f172a] border border-white/[0.08] rounded-2xl p-6 flex flex-col justify-between min-h-[320px] min-w-0"
                                            >
                                                <div>
                                                    <div className="flex justify-between items-start mb-4">
                                                        <div className="flex items-center space-x-3">
                                                            <div className="w-10 h-10 bg-slate-900 rounded-xl flex items-center justify-center border border-white/[0.08] shrink-0">
                                                                <Activity className="w-5 h-5 text-blue-400" />
                                                            </div>
                                                            <div>
                                                                <h3 className="font-bold text-white text-sm">{name}</h3>
                                                                <span className="text-[11px] text-slate-400 block mt-0.5">
                                                                    Last logged: {new Date(latest.record_date).toLocaleDateString()}
                                                                </span>
                                                            </div>
                                                        </div>

                                                        <div className="flex flex-col items-end">
                                                            <div className="flex items-baseline space-x-1 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-xl">
                                                                <span className="text-lg font-bold text-blue-400 leading-none">
                                                                    {latest.value}
                                                                </span>
                                                                <span className="text-[11px] font-medium text-blue-400">
                                                                    {latest.unit || rangeInfo.unit}
                                                                </span>
                                                            </div>

                                                            {differenceMetrics && (
                                                                <span
                                                                    className={cn(
                                                                        'text-[11px] font-medium mt-1.5 flex items-center space-x-0.5',
                                                                        differenceMetrics.diff >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                                                    )}
                                                                >
                                                                    {differenceMetrics.diff >= 0 ? (
                                                                        <ArrowUpRight className="w-3 h-3" />
                                                                    ) : (
                                                                        <ArrowDownRight className="w-3 h-3" />
                                                                    )}
                                                                    <span>{Math.abs(differenceMetrics.percent)}% vs prev</span>
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-2 gap-4 py-2.5 border-y border-white/[0.06] text-xs mb-3">
                                                        <div>
                                                            <span className="text-[11px] text-slate-500 block">Reference Range</span>
                                                            <span className="text-white font-mono">
                                                                {rangeInfo.range} {rangeInfo.unit}
                                                            </span>
                                                        </div>
                                                        <div>
                                                            <span className="text-[11px] text-slate-500 block">Previous Value</span>
                                                            <span className="text-slate-300 font-mono">
                                                                {history[1] ? `${history[1].value} ${history[1].unit}` : 'None'}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <p className="text-xs text-slate-400 leading-normal mb-4">{rangeInfo.desc}</p>
                                                </div>

                                                <div className="space-y-3">
                                                    <div className="flex justify-between items-center text-xs text-slate-400">
                                                        <span>History</span>
                                                        <div className="flex bg-slate-900 border border-white/[0.08] p-0.5 rounded-lg">
                                                            {(['W', 'M', 'Q', 'Y', 'ALL'] as const).map((scale) => (
                                                                <button
                                                                    key={scale}
                                                                    onClick={() =>
                                                                        setTimeRanges((prev) => ({ ...prev, [name]: scale }))
                                                                    }
                                                                    className={cn(
                                                                        'px-2 py-0.5 rounded text-[11px] cursor-pointer',
                                                                        currentRange === scale
                                                                            ? 'bg-blue-600 text-white'
                                                                            : 'hover:text-white'
                                                                    )}
                                                                >
                                                                    {scale}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    <div className="w-full h-32">
                                                        <BiomarkerChart data={history} timeRange={currentRange} />
                                                    </div>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'genetics' && (
                        <div className="space-y-6">
                            <div className="w-full flex justify-between items-end pb-4 border-b border-white/[0.06]">
                                <div>
                                    <h2 className="text-lg font-bold text-white">Genetics</h2>
                                    <p className="text-slate-400 text-xs mt-0.5">
                                        Keep track of genetic markers relevant to nutrition and supplementation.
                                    </p>
                                </div>
                                {userId && <GenotypeLogger userId={userId} onUpdate={fetchData} />}
                            </div>

                            {genotypes.length === 0 ? (
                                <div className="w-full bg-[#0f172a] border border-white/[0.08] rounded-2xl p-8 flex flex-col md:flex-row items-center gap-6">
                                    <div className="w-16 h-16 bg-indigo-500/10 rounded-2xl flex items-center justify-center border border-indigo-500/20 shrink-0">
                                        <Dna className="w-8 h-8 text-indigo-400" />
                                    </div>

                                    <div className="space-y-2 max-w-lg">
                                        <h3 className="text-base font-bold text-white">No DNA Markers Logged</h3>
                                        <p className="text-xs text-slate-400 leading-relaxed">
                                            Record variants such as MTHFR, COMT, or APOE4 alongside your bloodwork for context when reviewing your supplement stack.
                                        </p>
                                        <div className="pt-2">
                                            {userId && <GenotypeLogger userId={userId} onUpdate={fetchData} />}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {genotypes.map((g) => (
                                        <div
                                            key={g.id}
                                            className="bg-[#0f172a] border border-white/[0.08] rounded-2xl p-5 relative group hover:border-indigo-500/30 transition-colors flex flex-col justify-between"
                                        >
                                            <button
                                                onClick={() => deleteGenotype(g.id)}
                                                className="absolute top-3 right-3 p-1.5 bg-red-500/10 text-red-400 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                                aria-label={`Delete ${g.marker_name}`}
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>

                                            <div className="space-y-3">
                                                <div className="flex items-center space-x-2">
                                                    <Dna className="w-4 h-4 text-indigo-400" />
                                                    <h3 className="font-bold text-white text-sm">{g.marker_name}</h3>
                                                </div>

                                                <div className="inline-block px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/25 text-xs font-medium text-indigo-300">
                                                    {g.status}
                                                </div>

                                                {g.notes && (
                                                    <p className="text-xs text-slate-400">{g.notes}</p>
                                                )}
                                            </div>

                                            <div className="mt-5 border-t border-white/[0.06] pt-3 text-xs text-slate-400">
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
                        </div>
                    )}
                </>
            )}

            {/* Extracted Biomarker Preview Dialog */}
            {showUploadPreview && uploadedData && (
                <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center p-4 bg-slate-950/80 backdrop-blur-sm">
                    <div className="w-full max-w-md bg-slate-900 border border-white/[0.1] rounded-2xl p-6 shadow-2xl">
                        <div className="flex justify-between items-center border-b border-white/[0.08] pb-3 mb-4">
                            <div className="flex items-center space-x-2">
                                <FileText className="w-5 h-5 text-blue-400" />
                                <h3 className="font-bold text-white text-sm">Extracted Lab Markers</h3>
                            </div>
                            <button
                                onClick={() => setShowUploadPreview(false)}
                                className="p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
                                aria-label="Close preview"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>

                        <p className="text-xs text-slate-400 mb-4">
                            Review the values extracted from <strong className="text-white">{uploadedData.fileName}</strong> before importing:
                        </p>

                        <div className="space-y-2 mb-6 max-h-60 overflow-y-auto">
                            {uploadedData.biomarkers.map((b, idx) => (
                                <div
                                    key={idx}
                                    className="p-3 bg-slate-950/60 border border-white/[0.06] rounded-xl flex justify-between items-center text-xs"
                                >
                                    <div>
                                        <span className="font-semibold text-white block">{b.name}</span>
                                        <span className="text-[11px] text-slate-500">{b.date}</span>
                                    </div>
                                    <span className="font-bold text-blue-400 font-mono">
                                        {b.value} {b.unit}
                                    </span>
                                </div>
                            ))}
                        </div>

                        <div className="flex space-x-3">
                            <button
                                onClick={() => setShowUploadPreview(false)}
                                className="flex-1 bg-slate-800 hover:bg-slate-700 text-white h-10 rounded-xl text-xs font-medium transition-colors cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={saveExtractedBiomarkers}
                                className="flex-1 bg-blue-600 hover:bg-blue-500 text-white h-10 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                            >
                                Import Markers
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
