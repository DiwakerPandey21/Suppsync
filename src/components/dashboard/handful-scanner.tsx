'use client'

import { useState, useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Camera, Loader2, X, ScanLine, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { motion, AnimatePresence } from 'framer-motion'
import { createClient } from '@/utils/supabase/client'
import { getLocalDateString } from '@/lib/stats-helpers'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { cn } from '@/lib/utils'

const ALLOWED_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const
const MAX_IMAGE_BYTES = 5 * 1024 * 1024

type IdentifiedPill = {
    name: string
    dosage_amount: number
    dosage_unit: string
    confidence: number
    reason: string
    schedule_id?: string
}

export function HandfulScanner({ onLogsCompleted }: { onLogsCompleted: () => void }) {
    const [isOpen, setIsOpen] = useState(false)
    const [isScanning, setIsScanning] = useState(false)
    const [preview, setPreview] = useState<string | null>(null)
    const [results, setResults] = useState<IdentifiedPill[]>([])
    const [scanError, setScanError] = useState<string | null>(null)
    const fileInputRef = useRef<HTMLInputElement>(null)
    const { showToast } = useHavenShell()

    const supabase = createClient()

    const handleCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (!file) return

        setScanError(null)
        const mime = (file.type || '').toLowerCase()
        if (!ALLOWED_IMAGE_MIME_TYPES.includes(mime as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
            setPreview(null)
            setResults([])
            setScanError('Unsupported image type. Please select a PNG, JPEG, or WebP image.')
            return
        }

        if (file.size <= 0) {
            setPreview(null)
            setResults([])
            setScanError('The selected image file is empty.')
            return
        }

        if (file.size > MAX_IMAGE_BYTES) {
            setPreview(null)
            setResults([])
            setScanError('Image exceeds the 5.0 MB limit. Please choose a smaller photo.')
            return
        }

        const reader = new FileReader()
        reader.onload = (ev) => {
            const base64 = ev.target?.result as string
            if (!base64) {
                setScanError('Unable to read the selected image.')
                return
            }
            setPreview(base64)
            void analyzeHandful(base64)
        }
        reader.onerror = () => {
            setScanError('Failed to read image file. Please try another photo.')
        }
        reader.readAsDataURL(file)
    }

    const analyzeHandful = async (base64: string) => {
        setIsScanning(true)
        setResults([])
        setScanError(null)
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('Not authenticated')

            const { data: schedules } = await supabase
                .from('schedules')
                .select('id, dosage_amount, dosage_unit, supplements(name, form)')
                .eq('user_id', user.id)
                .eq('is_active', true)

            const inventoryContext = Array.isArray(schedules) && schedules.length > 0
                ? schedules.map(s => {
                    const supp = Array.isArray(s.supplements) ? s.supplements[0] : s.supplements
                    return `- ${supp?.name || 'Supplement'} (${s.dosage_amount}${s.dosage_unit}, Form: ${supp?.form || 'unit'}) [ID: ${s.id}]`
                }).join('\n')
                : 'None'

            const prompt = `Identify supplements in this photo of a user's hand.
Active user schedules:
${inventoryContext}

Respond with ONLY a JSON array of objects (no markdown, no backticks):
[
  {
    "name": "Matched Supplement Name",
    "dosage_amount": 1,
    "dosage_unit": "pill",
    "confidence": 95,
    "reason": "Clear visual match",
    "schedule_id": "matching schedule ID if applicable"
  }
]`

            const res = await fetch('/api/gemini', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt, image: base64 })
            })

            if (!res.ok) {
                const errPayload = await res.json().catch(() => null)
                throw new Error(
                    typeof errPayload?.error === 'string' && errPayload.error.trim()
                        ? errPayload.error
                        : `Scan request failed (HTTP ${res.status})`
                )
            }

            const data = await res.json()
            let parsed = data.response
            if (typeof parsed === 'string') {
                parsed = parsed.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
                parsed = JSON.parse(parsed)
            }
            if (Array.isArray(parsed)) {
                setResults(parsed)
            } else {
                setScanError('Could not parse scan results. Try another photo.')
            }
        } catch (err) {
            console.error('Handful scanner error:', err)
            setScanError(err instanceof Error && err.message ? err.message : 'Failed to analyze image. Please try again.')
        } finally {
            setIsScanning(false)
        }
    }

    const confirmAndLog = async () => {
        setIsScanning(true)
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            const dateStr = getLocalDateString()
            const validLogs = results
                .filter(r => r.schedule_id)
                .map(r => ({
                    user_id: user.id,
                    schedule_id: r.schedule_id,
                    log_date: dateStr,
                    status: 'taken'
                }))

            if (validLogs.length > 0) {
                await supabase.from('logs').upsert(validLogs, { onConflict: 'schedule_id,log_date' })
                if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('suppsync:logs-updated'))
                }
                showToast(`Logged ${validLogs.length} scanned ${validLogs.length === 1 ? 'dose' : 'doses'}`)
            }

            setIsOpen(false)
            setPreview(null)
            setResults([])
            onLogsCompleted()
        } catch (err) {
            console.error('Error logging handful:', err)
            setScanError(err instanceof Error && err.message ? err.message : 'Unable to save scanned logs.')
        } finally {
            setIsScanning(false)
        }
    }

    return (
        <>
            <Button
                type="button"
                variant="mint"
                className="w-full h-11 font-semibold"
                onClick={() => setIsOpen(true)}
            >
                <ScanLine className="w-4 h-4 mr-2" />
                Scan Handful Photo
            </Button>

            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        className="fixed inset-0 z-[100] flex items-center justify-center bg-[#1b1d19]/65 px-4"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                    >
                        <motion.div
                            role="dialog"
                            aria-modal="true"
                            aria-label="Handful Scanner"
                            className="hv-glass hv-strong w-full max-w-md rounded-[28px] p-6 shadow-[var(--shadow-elevated)] relative overflow-hidden text-[var(--hv-text)]"
                            initial={{ scale: 0.97, y: 12 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.97, y: 12 }}
                        >
                            <div className="flex items-center justify-between mb-5">
                                <div className="flex items-center space-x-3 min-w-0">
                                    <div className="w-10 h-10 bg-[var(--hv-pill-bg)] rounded-full flex items-center justify-center border border-[var(--hv-pill-border)] shrink-0">
                                        <ScanLine className="w-5 h-5 text-[var(--hv-accent-ink)]" />
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="font-semibold text-[var(--hv-text)] text-base leading-tight">
                                            Handful Scanner
                                        </h3>
                                        <p className="text-xs text-[var(--hv-mute)] truncate">
                                            Match and log multiple pills from a photo
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => { setIsOpen(false); setPreview(null); setResults([]); setScanError(null) }}
                                    aria-label="Close scanner"
                                    className="p-2 text-[var(--hv-mute)] hover:text-[var(--hv-text)] hover:bg-[var(--hv-pill-bg)] transition-colors bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] rounded-full shrink-0 cursor-pointer"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {!preview ? (
                                <div className="space-y-3">
                                    {scanError && (
                                        <div role="alert" className="p-3 rounded-2xl bg-[var(--destructive)]/15 border border-[var(--destructive)]/35 text-xs font-medium text-[var(--destructive-text)] flex items-start gap-2">
                                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[var(--destructive-text)]" />
                                            <span>{scanError}</span>
                                        </div>
                                    )}
                                    <div className="text-center py-8 bg-[var(--hv-card)] rounded-[24px] border border-dashed border-[var(--hv-pill-border)] px-4">
                                        <div className="w-16 h-16 rounded-full bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] mx-auto mb-4 flex items-center justify-center">
                                            <Camera className="w-7 h-7 text-[var(--hv-accent-ink)]" />
                                        </div>
                                        <h4 className="text-[var(--hv-text)] font-semibold mb-1.5">
                                            Place supplements in your palm
                                        </h4>
                                        <p className="text-xs text-[var(--hv-mute)] mb-6 max-w-[240px] mx-auto">
                                            Upload a clear PNG, JPEG, or WebP photo (max 5 MB) to match pills against your active schedule.
                                        </p>

                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept="image/png,image/jpeg,image/webp"
                                            capture="environment"
                                            className="hidden"
                                            onChange={handleCapture}
                                        />
                                        <Button
                                            type="button"
                                            className="px-6 h-11"
                                            onClick={() => fileInputRef.current?.click()}
                                        >
                                            <Camera className="w-4 h-4 mr-2" /> Choose or Take Photo
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <div className="relative rounded-2xl overflow-hidden border border-[var(--hv-line)] h-48">
                                        <Image src={preview} alt="Captured handful" fill className="object-cover" unoptimized />
                                        {isScanning && !results.length && (
                                            <div className="absolute inset-0 bg-[#1b1d19]/80 flex flex-col items-center justify-center">
                                                <Loader2 className="w-8 h-8 text-[#7ee8d0] animate-spin mb-2" />
                                                <p className="text-xs font-semibold text-white">Matching against your stack...</p>
                                            </div>
                                        )}
                                    </div>

                                    {scanError && (
                                        <div role="alert" className="p-3 rounded-2xl bg-[var(--destructive)]/15 border border-[var(--destructive)]/35 text-xs font-medium text-[var(--destructive-text)] flex items-center justify-between gap-2">
                                            <span className="flex items-center gap-2">
                                                <AlertCircle className="w-4 h-4 shrink-0 text-[var(--destructive-text)]" />
                                                <span>{scanError}</span>
                                            </span>
                                            <button type="button" onClick={() => { setPreview(null); setScanError(null) }} className="underline font-semibold shrink-0 cursor-pointer">
                                                Retry
                                            </button>
                                        </div>
                                    )}

                                    {results.length > 0 && (
                                        <div className="bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-2xl p-4 max-h-[250px] overflow-y-auto">
                                            <h4 className="text-[11px] font-semibold text-[var(--hv-mute)] mb-3">
                                                Identified ({results.length})
                                            </h4>
                                            <div className="space-y-2">
                                                {results.map((pill, idx) => (
                                                    <div key={idx} className="flex flex-col p-3 rounded-xl bg-[var(--hv-card)] border border-[var(--hv-line)]">
                                                        <div className="flex justify-between items-start gap-2 mb-1">
                                                            <span className="text-sm font-semibold text-[var(--hv-text)] truncate">
                                                                {pill.name || 'Supplement'}
                                                            </span>
                                                            <span
                                                                className={cn(
                                                                    'text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 tabular-nums',
                                                                    pill.confidence > 80
                                                                        ? 'bg-[image:var(--hv-grad)] text-[var(--hv-ink-grad)]'
                                                                        : 'bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] text-[var(--hv-text)]'
                                                                )}
                                                            >
                                                                {pill.confidence}% Match
                                                            </span>
                                                        </div>
                                                        <span className="text-xs text-[var(--hv-mute)] truncate">
                                                            {pill.reason}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>

                                            <Button
                                                type="button"
                                                variant="mint"
                                                className="w-full mt-4 h-11 font-semibold"
                                                onClick={confirmAndLog}
                                                disabled={isScanning}
                                            >
                                                {isScanning ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : `Log ${results.filter(r => r.schedule_id).length} Matched Items`}
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            )}

                            <p className="text-[11px] text-[var(--hv-mute)] mt-4 text-center">
                                Verify pill identity before taking.{' '}
                                <Link
                                    href="/disclaimer"
                                    className="text-[var(--hv-accent-ink)] underline underline-offset-2 hover:text-[var(--hv-accent-warm)]"
                                >
                                    Health disclaimer
                                </Link>
                            </p>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    )
}
