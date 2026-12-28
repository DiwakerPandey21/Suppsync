'use client'

import { useState, useRef } from 'react'
import Image from 'next/image'
import { Camera, Loader2, X, ScanLine } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { motion, AnimatePresence } from 'framer-motion'
import { createClient } from '@/utils/supabase/client'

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

    const supabase = createClient()

    const handleCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        const reader = new FileReader()
        reader.onload = (ev) => {
            const base64 = ev.target?.result as string
            setPreview(base64)
            analyzeHandful(base64)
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

            const inventoryContext = schedules?.map(s => {
                const supp = Array.isArray(s.supplements) ? s.supplements[0] : s.supplements
                return `- ${supp?.name} (${s.dosage_amount}${s.dosage_unit}, Form: ${supp?.form}) [ID: ${s.id}]`
            }).join('\n') || 'None'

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

            if (!res.ok) throw new Error('Scan request failed')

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
            setScanError('Failed to analyze image. Please try again.')
        } finally {
            setIsScanning(false)
        }
    }

    const confirmAndLog = async () => {
        setIsScanning(true)
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            const dateStr = new Date().toLocaleDateString('en-CA')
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
            }

            setIsOpen(false)
            setPreview(null)
            setResults([])
            onLogsCompleted()
        } catch (err) {
            console.error('Error logging handful:', err)
        } finally {
            setIsScanning(false)
        }
    }

    return (
        <>
            <Button
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white border-none h-11 rounded-xl font-semibold"
                onClick={() => setIsOpen(true)}
            >
                <ScanLine className="w-4 h-4 mr-2" />
                Scan Handful Photo
            </Button>

            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/90 backdrop-blur-sm px-4"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                    >
                        <motion.div
                            className="w-full max-w-md bg-slate-900 border border-white/[0.08] rounded-3xl p-6 shadow-2xl relative overflow-hidden"
                            initial={{ scale: 0.97, y: 12 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.97, y: 12 }}
                        >
                            <div className="flex items-center justify-between mb-5">
                                <div className="flex items-center space-x-3">
                                    <div className="w-10 h-10 bg-indigo-500/15 rounded-xl flex items-center justify-center border border-indigo-500/25">
                                        <ScanLine className="w-5 h-5 text-indigo-400" />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-white text-base leading-tight">Handful Scanner</h3>
                                        <p className="text-xs text-slate-400">Match and log multiple pills from a photo</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => { setIsOpen(false); setPreview(null); setResults([]); setScanError(null) }}
                                    className="p-2 text-slate-400 hover:text-white transition-colors bg-slate-800/60 rounded-full"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {!preview ? (
                                <div className="text-center py-8 bg-slate-950/50 rounded-2xl border border-dashed border-slate-700">
                                    <div className="w-16 h-16 rounded-full bg-indigo-500/10 border border-indigo-500/20 mx-auto mb-4 flex items-center justify-center">
                                        <Camera className="w-7 h-7 text-indigo-400" />
                                    </div>
                                    <h4 className="text-white font-semibold mb-1.5">Place supplements in your palm</h4>
                                    <p className="text-xs text-slate-400 mb-6 max-w-[240px] mx-auto">
                                        Take a clear, well-lit photo to match pills against your active schedule.
                                    </p>

                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/*"
                                        capture="environment"
                                        className="hidden"
                                        onChange={handleCapture}
                                    />
                                    <Button
                                        className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-6 h-11 rounded-xl"
                                        onClick={() => fileInputRef.current?.click()}
                                    >
                                        <Camera className="w-4 h-4 mr-2" /> Choose or Take Photo
                                    </Button>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <div className="relative rounded-2xl overflow-hidden border border-slate-700 h-48">
                                        <Image src={preview} alt="Captured handful" fill className="object-cover" unoptimized />
                                        {isScanning && !results.length && (
                                            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center">
                                                <Loader2 className="w-8 h-8 text-indigo-400 animate-spin mb-2" />
                                                <p className="text-xs font-semibold text-indigo-300">Matching against your stack...</p>
                                            </div>
                                        )}
                                    </div>

                                    {scanError && (
                                        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-center justify-between">
                                            <span>{scanError}</span>
                                            <button onClick={() => { setPreview(null); setScanError(null) }} className="underline ml-2">Retry</button>
                                        </div>
                                    )}

                                    {results.length > 0 && (
                                        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 max-h-[250px] overflow-y-auto">
                                            <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Identified ({results.length})</h4>
                                            <div className="space-y-2">
                                                {results.map((pill, idx) => (
                                                    <div key={idx} className="flex flex-col p-3 rounded-xl bg-slate-900 border border-slate-800">
                                                        <div className="flex justify-between items-start mb-1">
                                                            <span className="text-sm font-semibold text-white">{pill.name}</span>
                                                            <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${pill.confidence > 80 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'}`}>
                                                                {pill.confidence}% Match
                                                            </span>
                                                        </div>
                                                        <span className="text-xs text-slate-400 truncate">{pill.reason}</span>
                                                    </div>
                                                ))}
                                            </div>

                                            <Button
                                                className="w-full mt-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold h-11 rounded-xl"
                                                onClick={confirmAndLog}
                                                disabled={isScanning}
                                            >
                                                {isScanning ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : `Log ${results.filter(r => r.schedule_id).length} Matched Items`}
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    )
}
