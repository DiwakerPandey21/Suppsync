'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { Plus, Loader2, X, Layers } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type ProtocolSupplement = {
    name: string
    dosage: string
    timing: string
}

const VEXA_SUPPLEMENT_COLORS = [
    '#2D4B3A', // Wine
    '#9A3422', // Ember
    '#7D2A1B', // DeepEmber
    '#C79672', // Coral
    '#445642', // GlacierTeal
    '#825130', // BlushDeep
]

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
        { name: '', dosage: '', timing: '' },
    ])

    const addSupplement = () => {
        setSupplements((prev) => [...prev, { name: '', dosage: '', timing: '' }])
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

            const author = profile?.display_name || profile?.username || user.email?.split('@')[0] || 'Member'

            const formattedSupplements = supplements
                .filter((s) => s.name.trim())
                .map((s, index) => {
                    const match = s.dosage.trim().match(/^(\d+(?:\.\d+)?)\s*(.*)$/)
                    return {
                        name: s.name.trim(),
                        brand: 'Generic',
                        category: 'General',
                        form: 'pill',
                        color_hex: VEXA_SUPPLEMENT_COLORS[index % VEXA_SUPPLEMENT_COLORS.length],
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
            setSupplements([{ name: '', dosage: '', timing: '' }])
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
                className="bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] h-11 rounded-xl w-full font-semibold shadow-sm cursor-pointer"
            >
                <Plus className="w-4 h-4 mr-2" /> Create Protocol
            </Button>

            {isOpen && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#1A2E23]/60 backdrop-blur-sm px-4">
                    <div className="w-full max-w-sm bg-[#FCF9F2] border border-[#2D4B3A]/20 rounded-2xl p-6 max-h-[85vh] overflow-y-auto shadow-2xl">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-bold text-[#2D4B3A] flex items-center">
                                <Layers className="w-5 h-5 text-[#445642] mr-2" />
                                {step === 1 ? 'Protocol Info' : 'Add Supplements'}
                            </h3>
                            <button
                                onClick={() => setIsOpen(false)}
                                className="text-[#4A5D4D] hover:text-[#2D4B3A] cursor-pointer"
                                aria-label="Close dialog"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="flex space-x-2 mb-6">
                            {[1, 2].map((s) => (
                                <div
                                    key={s}
                                    className={`flex-1 h-1.5 rounded-full ${s <= step ? 'bg-[#2D4B3A]' : 'bg-[#EFE2D6]'}`}
                                />
                            ))}
                        </div>

                        {step === 1 ? (
                            <div className="space-y-4">
                                <div>
                                    <label className="text-xs font-semibold text-[#2D4B3A] mb-1 block">
                                        Protocol Title
                                    </label>
                                    <Input
                                        value={protocolName}
                                        onChange={(e) => setProtocolName(e.target.value)}
                                        placeholder="e.g. Morning Focus Stack"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-[#2D4B3A] mb-1 block">
                                        Description
                                    </label>
                                    <Input
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        placeholder="What this protocol is for..."
                                    />
                                </div>
                                <Button
                                    onClick={() => setStep(2)}
                                    disabled={!protocolName.trim()}
                                    className="w-full bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] h-11 rounded-xl cursor-pointer"
                                >
                                    Next: Add Supplements
                                </Button>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {supplements.map((supp, i) => (
                                    <div key={i} className="bg-[#F6F1E5] border border-[#2D4B3A]/15 rounded-xl p-3">
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-[10px] text-[#4A5D4D] font-bold">
                                                SUPPLEMENT {i + 1}
                                            </span>
                                            {supplements.length > 1 && (
                                                <button
                                                    onClick={() => removeSupplement(i)}
                                                    className="text-[#4A5D4D] hover:text-[#7D2A1B] cursor-pointer"
                                                    aria-label="Remove supplement"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                        </div>
                                        <Input
                                            value={supp.name}
                                            onChange={(e) => updateSupplement(i, 'name', e.target.value)}
                                            placeholder="Name"
                                            className="text-xs h-8 mb-2"
                                        />
                                        <div className="grid grid-cols-2 gap-2">
                                            <Input
                                                value={supp.dosage}
                                                onChange={(e) => updateSupplement(i, 'dosage', e.target.value)}
                                                placeholder="Dosage (e.g. 200 mg)"
                                                className="text-xs h-8"
                                            />
                                            <Input
                                                value={supp.timing}
                                                onChange={(e) => updateSupplement(i, 'timing', e.target.value)}
                                                placeholder="Timing (e.g. morning)"
                                                className="text-xs h-8"
                                            />
                                        </div>
                                    </div>
                                ))}

                                <button
                                    onClick={addSupplement}
                                    className="w-full py-2 border border-dashed border-[#2D4B3A]/40 rounded-xl text-xs text-[#2D4B3A] hover:bg-[#E4EBE0] transition-colors cursor-pointer font-medium"
                                >
                                    + Add Another Supplement
                                </button>

                                {errorMsg && (
                                    <div className="p-2.5 bg-[#9A3422]/10 border border-[#9A3422]/30 rounded-xl text-[#7D2A1B] text-xs font-medium">
                                        {errorMsg}
                                    </div>
                                )}

                                <div className="flex space-x-2 mt-4">
                                    <Button
                                        variant="outline"
                                        className="flex-1 h-10 rounded-xl cursor-pointer"
                                        onClick={() => setStep(1)}
                                    >
                                        Back
                                    </Button>
                                    <Button
                                        onClick={save}
                                        disabled={isSaving || !supplements.some((s) => s.name.trim())}
                                        className="flex-1 bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] h-10 rounded-xl cursor-pointer"
                                    >
                                        {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Publish Protocol'}
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </>
    )
}
