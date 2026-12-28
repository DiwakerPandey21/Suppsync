'use client'

import { useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { motion, AnimatePresence } from 'framer-motion'
import { Dna, Plus, X, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

const COMMON_MARKERS = [
    { name: 'MTHFR C677T', desc: 'Folate metabolism. Affects B-vitamin methylation.' },
    { name: 'COMT V158M', desc: 'Dopamine/Estrogen breakdown. Affects stress response to stimulants.' },
    { name: 'APOE4', desc: 'Lipid metabolism. Associated with saturated fat response.' },
    { name: 'VDR Taq', desc: 'Vitamin D receptor efficiency.' },
    { name: 'FTO', desc: 'Fat mass and obesity-associated.' },
    { name: 'CYP1A2', desc: 'Caffeine metabolism speed.' }
]

export function GenotypeLogger({ userId, onUpdate }: { userId: string; onUpdate: () => void }) {
    const supabase = createClient()
    const [isOpen, setIsOpen] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)

    // Form state
    const [selectedMarker, setSelectedMarker] = useState(COMMON_MARKERS[0].name)
    const [customMarker, setCustomMarker] = useState('')
    const [status, setStatus] = useState('Heterozygous')
    const [notes, setNotes] = useState('')

    const handleSave = async () => {
        setErrorMsg(null)
        const finalMarker = selectedMarker === 'custom' ? customMarker.trim() : selectedMarker

        if (!finalMarker) {
            setErrorMsg('Please enter a genetic marker name.')
            return
        }

        setIsSubmitting(true)
        try {
            const { error } = await supabase.from('genotypes').insert({
                user_id: userId,
                marker_name: finalMarker,
                status,
                notes: notes.trim() || null
            })

            if (error) {
                setErrorMsg(error.message || 'Could not save DNA marker.')
                return
            }

            setIsOpen(false)
            onUpdate()
            // Reset
            setSelectedMarker(COMMON_MARKERS[0].name)
            setCustomMarker('')
            setStatus('Heterozygous')
            setNotes('')
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Failed to save DNA marker.')
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <>
            <Button
                onClick={() => {
                    setErrorMsg(null)
                    setIsOpen(true)
                }}
                className="bg-[#E5F9FC] text-[#7B1928] hover:bg-[#7B1928] hover:text-[#F8ECE1] border border-[#7B1928]/25 h-9 font-semibold"
                size="sm"
            >
                <Plus className="w-4 h-4 mr-1.5" />
                Add DNA Marker
            </Button>

            <AnimatePresence>
                {isOpen && (
                    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center p-4 bg-[#3D0B13]/45 backdrop-blur-xs">
                        <motion.div
                            initial={{ opacity: 0, y: 100, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 100, scale: 0.95 }}
                            className="w-full max-w-md bg-[#FBF5EE] border border-[#7B1928]/20 text-[#7B1928] rounded-3xl p-6 shadow-2xl shadow-[#3D0B13]/20 relative overflow-hidden max-h-[90vh] overflow-y-auto"
                        >
                            {/* Header */}
                            <div className="flex justify-between items-center mb-6">
                                <div className="flex items-center space-x-3">
                                    <div className="p-2 bg-[#E5F9FC] border border-[#1B6B78]/20 rounded-xl">
                                        <Dna className="w-5 h-5 text-[#1B6B78]" />
                                    </div>
                                    <h2 className="text-xl font-black text-[#7B1928]">Log DNA Profile</h2>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsOpen(false)}
                                    aria-label="Close DNA profile modal"
                                    className="p-2 text-[#8B313C] hover:text-[#7B1928] transition-colors cursor-pointer"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="space-y-4">
                                {/* Search/Select Marker */}
                                <div>
                                    <label className="text-[11px] font-bold text-[#8B313C] uppercase tracking-wider mb-2 block">
                                        Genetic Marker
                                    </label>
                                    <select
                                        className="w-full bg-[#FFFFFF] border border-[rgba(123,25,40,0.55)] rounded-xl px-4 py-3 text-sm text-[#7B1928] focus:outline-none focus:ring-2 focus:ring-[#CF2D20]/40 [color-scheme:light]"
                                        value={selectedMarker}
                                        onChange={e => setSelectedMarker(e.target.value)}
                                    >
                                        {COMMON_MARKERS.map(m => (
                                            <option key={m.name} value={m.name} className="bg-[#FFFFFF] text-[#7B1928]">
                                                {m.name}
                                            </option>
                                        ))}
                                        <option value="custom" className="bg-[#FFFFFF] text-[#7B1928]">
                                            -- Add Custom Marker --
                                        </option>
                                    </select>

                                    {selectedMarker !== 'custom' && (
                                        <p className="text-xs text-[#1B6B78] mt-2 px-1 font-medium">
                                            {COMMON_MARKERS.find(m => m.name === selectedMarker)?.desc}
                                        </p>
                                    )}

                                    {selectedMarker === 'custom' && (
                                        <input
                                            placeholder="Enter marker name (e.g. BDNF Val66Met)"
                                            className="w-full bg-[#FFFFFF] border border-[rgba(123,25,40,0.55)] rounded-xl px-4 py-3 text-sm text-[#7B1928] placeholder:text-[#8B313C] mt-2 focus:outline-none focus:ring-2 focus:ring-[#CF2D20]/40"
                                            value={customMarker}
                                            onChange={e => setCustomMarker(e.target.value)}
                                        />
                                    )}
                                </div>

                                {/* Status */}
                                <div>
                                    <label className="text-[11px] font-bold text-[#8B313C] uppercase tracking-wider mb-2 block">
                                        Mutation Status
                                    </label>
                                    <div className="grid grid-cols-3 gap-2">
                                        {['Normal', 'Heterozygous', 'Homozygous'].map(s => (
                                            <button
                                                type="button"
                                                key={s}
                                                onClick={() => setStatus(s)}
                                                className={`py-2 px-1 text-xs rounded-lg font-bold transition-colors border cursor-pointer ${
                                                    status === s
                                                        ? 'bg-[#7B1928] text-[#F8ECE1] border-[#7B1928]'
                                                        : 'bg-[#F8ECE1] text-[#7B1928] border-[#7B1928]/20 hover:bg-[#E5F9FC]'
                                                }`}
                                            >
                                                {s}
                                            </button>
                                        ))}
                                    </div>
                                    <p className="text-[11px] text-[#8B313C] mt-2 text-center">
                                        {status === 'Normal' && 'No mutation (Wild type).'}
                                        {status === 'Heterozygous' && '1 mutated allele. Usually a ~30-40% reduction in enzyme function.'}
                                        {status === 'Homozygous' && '2 mutated alleles. Most significant impact (~70%+ reduction).'}
                                    </p>
                                </div>

                                {/* Notes */}
                                <div>
                                    <label className="text-[11px] font-bold text-[#8B313C] uppercase tracking-wider mb-2 block">
                                        Notes (Optional)
                                    </label>
                                    <textarea
                                        placeholder="E.g., Doctor advised avoiding synthetic folic acid."
                                        className="w-full bg-[#FFFFFF] border border-[rgba(123,25,40,0.55)] rounded-xl px-4 py-3 text-sm text-[#7B1928] placeholder:text-[#8B313C] focus:outline-none focus:ring-2 focus:ring-[#CF2D20]/40 resize-none h-20"
                                        value={notes}
                                        onChange={e => setNotes(e.target.value)}
                                    />
                                </div>

                                {errorMsg && (
                                    <div className="p-3 bg-[#CF2D20]/10 border border-[#CF2D20]/30 rounded-xl text-[#A82117] text-xs font-semibold">
                                        {errorMsg}
                                    </div>
                                )}
                            </div>

                            <Button
                                type="button"
                                className="w-full mt-6 bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] font-bold rounded-xl h-12"
                                onClick={handleSave}
                                disabled={isSubmitting || (selectedMarker === 'custom' && !customMarker.trim())}
                            >
                                {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : 'Save DNA Marker'}
                            </Button>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </>
    )
}
