'use client'

import { useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Dna, Plus, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { cn } from '@/lib/utils'

const COMMON_MARKERS = [
    { name: 'MTHFR C677T', desc: 'Folate metabolism. Affects B-vitamin methylation.' },
    { name: 'COMT V158M', desc: 'Dopamine/Estrogen breakdown. Affects stress response to stimulants.' },
    { name: 'APOE4', desc: 'Lipid metabolism. Associated with saturated fat response.' },
    { name: 'VDR Taq', desc: 'Vitamin D receptor efficiency.' },
    { name: 'FTO', desc: 'Fat mass and obesity-associated.' },
    { name: 'CYP1A2', desc: 'Caffeine metabolism speed.' },
]

export function GenotypeLogger({ userId, onUpdate }: { userId: string; onUpdate: () => void }) {
    const supabase = createClient()
    const { showToast } = useHavenShell()
    const [isOpen, setIsOpen] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)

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
                notes: notes.trim() || null,
            })

            if (error) {
                setErrorMsg(error.message || 'Could not save DNA marker.')
                return
            }

            setIsOpen(false)
            showToast('DNA marker saved')
            onUpdate()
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
        <Dialog
            open={isOpen}
            onOpenChange={(next) => {
                setIsOpen(next)
                if (next) setErrorMsg(null)
            }}
        >
            <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="rounded-full font-semibold">
                    <Plus className="w-4 h-4" />
                    <span>Add DNA marker</span>
                </Button>
            </DialogTrigger>

            <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
                <DialogHeader className="text-left">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] rounded-2xl">
                            <Dna className="w-5 h-5 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                        </div>
                        <div>
                            <DialogTitle>Log DNA profile</DialogTitle>
                            <DialogDescription>
                                Save genetic variants to review alongside your lab history.
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                <div className="space-y-4 mt-2">
                    <div>
                        <Label htmlFor="dna-marker-select" className="text-xs text-[var(--hv-mute)] mb-2 block">
                            Genetic marker
                        </Label>
                        <select
                            id="dna-marker-select"
                            className="w-full h-10 rounded-[var(--radius-control)] border border-[var(--hv-input-border)] bg-[var(--hv-input-bg)] px-4 text-sm text-[var(--hv-text)] focus:outline-none focus:border-[var(--hv-ring)]"
                            value={selectedMarker}
                            onChange={(e) => setSelectedMarker(e.target.value)}
                        >
                            {COMMON_MARKERS.map((m) => (
                                <option key={m.name} value={m.name} className="bg-[var(--popover)] text-[var(--popover-foreground)]">
                                    {m.name}
                                </option>
                            ))}
                            <option value="custom" className="bg-[var(--popover)] text-[var(--popover-foreground)]">
                                -- Add custom marker --
                            </option>
                        </select>

                        {selectedMarker !== 'custom' && (
                            <p className="text-xs text-[var(--hv-accent-ink)] mt-2 px-1">
                                {COMMON_MARKERS.find((m) => m.name === selectedMarker)?.desc}
                            </p>
                        )}

                        {selectedMarker === 'custom' && (
                            <Input
                                placeholder="Enter marker name (e.g. BDNF Val66Met)"
                                className="mt-2"
                                value={customMarker}
                                onChange={(e) => setCustomMarker(e.target.value)}
                            />
                        )}
                    </div>

                    <div>
                        <span className="text-xs font-medium text-[var(--hv-mute)] mb-2 block">
                            Variant status
                        </span>
                        <div className="grid grid-cols-3 gap-2">
                            {['Normal', 'Heterozygous', 'Homozygous'].map((s) => (
                                <button
                                    type="button"
                                    key={s}
                                    onClick={() => setStatus(s)}
                                    className={cn(
                                        'py-2 px-2 text-xs rounded-full font-semibold transition-colors border cursor-pointer',
                                        status === s
                                            ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)] border-[var(--hv-btn-bg)]'
                                            : 'bg-[var(--hv-pill-bg)] text-[var(--hv-text)] border-[var(--hv-pill-border)] hover:bg-[var(--hv-card-hover)]'
                                    )}
                                >
                                    {s}
                                </button>
                            ))}
                        </div>
                        <p className="text-[11px] text-[var(--hv-mute)] mt-2 text-center">
                            {status === 'Normal' && 'No variant (wild type).'}
                            {status === 'Heterozygous' && 'One variant allele.'}
                            {status === 'Homozygous' && 'Two variant alleles.'}
                        </p>
                    </div>

                    <div>
                        <Label htmlFor="dna-notes" className="text-xs text-[var(--hv-mute)] mb-2 block">
                            Notes (optional)
                        </Label>
                        <textarea
                            id="dna-notes"
                            placeholder="E.g., Doctor advised monitoring folate form."
                            className="w-full rounded-[20px] border border-[var(--hv-input-border)] bg-[var(--hv-input-bg)] px-4 py-3 text-sm text-[var(--hv-text)] placeholder:text-[var(--hv-mute)] focus:outline-none focus:border-[var(--hv-ring)] resize-none h-20"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                        />
                    </div>

                    {errorMsg && (
                        <div
                            role="alert"
                            className="p-3 bg-[var(--hv-destructive-bg)] border border-[var(--hv-destructive-border)] rounded-2xl text-[var(--hv-destructive-text)] text-xs font-semibold"
                        >
                            {errorMsg}
                        </div>
                    )}
                </div>

                <Button
                    type="button"
                    variant="default"
                    className="w-full mt-2 h-11 font-bold"
                    onClick={handleSave}
                    disabled={isSubmitting || (selectedMarker === 'custom' && !customMarker.trim())}
                >
                    {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : 'Save DNA marker'}
                </Button>
            </DialogContent>
        </Dialog>
    )
}
