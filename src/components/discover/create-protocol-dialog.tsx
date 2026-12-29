'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { Plus, Loader2, X, Layers } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { HAVEN_SUPPLEMENT_COLORS } from '@/lib/library-helpers'

type ProtocolSupplement = {
    name: string
    brand: string
    dosage: string
    timing: string
}

export function CreateProtocolDialog() {
    const [supabase] = useState(() => createClient())
    const router = useRouter()
    const [isOpen, setIsOpen] = useState(false)
    const [step, setStep] = useState(1)
    const [isSaving, setIsSaving] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)

    const [protocolName, setProtocolName] = useState('')
    const [description, setDescription] = useState('')
    const [supplements, setSupplements] = useState<ProtocolSupplement[]>([
        { name: '', brand: '', dosage: '', timing: '' },
    ])

    const addSupplement = () => {
        setSupplements((prev) => [...prev, { name: '', brand: '', dosage: '', timing: '' }])
    }

    const updateSupplement = (index: number, field: keyof ProtocolSupplement, value: string) => {
        setSupplements((prev) => prev.map((s, i) => (i === index ? { ...s, [field]: value } : s)))
    }

    const removeSupplement = (index: number) => {
        if (supplements.length <= 1) return
        setSupplements((prev) => prev.filter((_, i) => i !== index))
    }

    const save = async () => {
        setErrorMsg(null)
        setIsSaving(true)
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) {
                setErrorMsg('Please sign in to publish a protocol.')
                return
            }

            const { data: profile } = await supabase
                .from('profiles')
                .select('display_name, username')
                .eq('id', user.id)
                .maybeSingle()

            const author =
                profile?.display_name ||
                profile?.username ||
                user.email?.split('@')[0] ||
                'Account'

            const formattedSupplements = supplements
                .filter((s) => s.name.trim())
                .map((s, index) => {
                    const match = s.dosage.trim().match(/^(\d+(?:\.\d+)?)\s*(.*)$/)
                    return {
                        name: s.name.trim(),
                        brand: s.brand.trim(),
                        category: 'General',
                        form: 'pill',
                        color_hex: HAVEN_SUPPLEMENT_COLORS[index % HAVEN_SUPPLEMENT_COLORS.length],
                        dosage_amount: match ? parseFloat(match[1]) : 1,
                        dosage_unit: match && match[2] ? match[2].trim() : s.dosage.trim() || 'serving',
                        frequency: 'daily',
                        time_of_day: s.timing.trim().toLowerCase() || 'morning',
                    }
                })

            const { error } = await supabase.from('protocols').insert({
                title: protocolName.trim(),
                description: description.trim(),
                author,
                tags: ['community'],
                supplements: formattedSupplements,
            })

            if (error) {
                setErrorMsg(error.message || 'Failed to publish protocol.')
                return
            }

            setIsOpen(false)
            setStep(1)
            setProtocolName('')
            setDescription('')
            setSupplements([{ name: '', brand: '', dosage: '', timing: '' }])
            router.refresh()
        } catch (err: unknown) {
            setErrorMsg(err instanceof Error ? err.message : 'Failed to publish protocol.')
        } finally {
            setIsSaving(false)
        }
    }

    return (
        <>
            <Button
                onClick={() => {
                    setErrorMsg(null)
                    setIsOpen(true)
                }}
                className="h-11 w-full font-semibold cursor-pointer"
            >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Create protocol</span>
            </Button>

            <Dialog open={isOpen} onOpenChange={setIsOpen}>
                <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Layers className="w-5 h-5 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                            <span>{step === 1 ? 'Protocol details' : 'Add supplements'}</span>
                        </DialogTitle>
                        <DialogDescription>
                            {step === 1
                                ? 'Name and describe the supplement protocol you want to share.'
                                : 'Add each supplement with optional brand, dosage, and time window.'}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="flex gap-2">
                        {[1, 2].map((s) => (
                            <div
                                key={s}
                                className={`flex-1 h-1.5 rounded-full ${s <= step ? 'bg-[var(--hv-accent-ink)]' : 'bg-[var(--hv-track)]'}`}
                            />
                        ))}
                    </div>

                    {step === 1 ? (
                        <div className="space-y-4">
                            <div>
                                <label htmlFor="protocol-title" className="text-xs font-semibold text-[var(--hv-text)] mb-1.5 block">
                                    Protocol Title
                                </label>
                                <Input
                                    id="protocol-title"
                                    value={protocolName}
                                    onChange={(e) => setProtocolName(e.target.value)}
                                    placeholder="e.g. Morning Focus Stack"
                                />
                            </div>
                            <div>
                                <label htmlFor="protocol-desc" className="text-xs font-semibold text-[var(--hv-text)] mb-1.5 block">
                                    Description
                                </label>
                                <Input
                                    id="protocol-desc"
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    placeholder="What this protocol supports..."
                                />
                            </div>
                            <Button
                                type="button"
                                onClick={() => setStep(2)}
                                disabled={!protocolName.trim()}
                                className="w-full h-11 cursor-pointer"
                            >
                                Next: Add supplements
                            </Button>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {supplements.map((supp, i) => (
                                <div key={i} className="bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-2xl p-3 space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs text-[var(--hv-mute)] font-semibold">
                                            Supplement {i + 1}
                                        </span>
                                        {supplements.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => removeSupplement(i)}
                                                className="text-[var(--hv-mute)] hover:text-[var(--hv-destructive-text)] cursor-pointer p-1 rounded-full"
                                                aria-label={`Remove supplement ${i + 1}`}
                                            >
                                                <X className="w-3.5 h-3.5" />
                                            </button>
                                        )}
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <Input
                                            value={supp.name}
                                            onChange={(e) => updateSupplement(i, 'name', e.target.value)}
                                            placeholder="Supplement name"
                                            className="text-xs h-9"
                                        />
                                        <Input
                                            value={supp.brand}
                                            onChange={(e) => updateSupplement(i, 'brand', e.target.value)}
                                            placeholder="Brand (optional)"
                                            className="text-xs h-9"
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        <Input
                                            value={supp.dosage}
                                            onChange={(e) => updateSupplement(i, 'dosage', e.target.value)}
                                            placeholder="Dosage (e.g. 200 mg)"
                                            className="text-xs h-9"
                                        />
                                        <Input
                                            value={supp.timing}
                                            onChange={(e) => updateSupplement(i, 'timing', e.target.value)}
                                            placeholder="Timing (e.g. morning)"
                                            className="text-xs h-9"
                                        />
                                    </div>
                                </div>
                            ))}

                            <button
                                type="button"
                                onClick={addSupplement}
                                className="w-full py-2.5 border border-dashed border-[var(--hv-border-strong)] rounded-full text-xs text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)] transition-colors cursor-pointer font-semibold"
                            >
                                + Add another supplement
                            </button>

                            {errorMsg && (
                                <div role="alert" className="p-3 bg-[var(--hv-destructive-bg)] border border-[var(--hv-destructive-border)] rounded-2xl text-[var(--hv-destructive-text)] text-xs font-medium">
                                    {errorMsg}
                                </div>
                            )}

                            <div className="flex gap-2 pt-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="flex-1 h-10 cursor-pointer"
                                    onClick={() => setStep(1)}
                                >
                                    Back
                                </Button>
                                <Button
                                    type="button"
                                    onClick={save}
                                    disabled={isSaving || !supplements.some((s) => s.name.trim())}
                                    className="flex-1 h-10 cursor-pointer"
                                >
                                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Publish protocol'}
                                </Button>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </>
    )
}
