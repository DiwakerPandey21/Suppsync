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
                .map((s) => {
                    const match = s.dosage.trim().match(/^(\d+(?:\.\d+)?)\s*(.*)$/)
                    return {
                        name: s.name.trim(),
                        brand: 'Generic',
                        category: 'General',
                        form: 'pill',
                        color_hex: '#3b82f6',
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
                className="bg-emerald-600 hover:bg-emerald-500 text-white h-11 rounded-xl w-full font-semibold"
            >
                <Plus className="w-4 h-4 mr-2" /> Create Protocol
            </Button>

            {isOpen && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-sm px-4">
                    <div className="w-full max-w-sm bg-[#0F172A] border border-slate-800 rounded-2xl p-6 max-h-[85vh] overflow-y-auto">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-bold text-white flex items-center">
                                <Layers className="w-5 h-5 text-emerald-400 mr-2" />
                                {step === 1 ? 'Protocol Info' : 'Add Supplements'}
                            </h3>
                            <button
                                onClick={() => setIsOpen(false)}
                                className="text-slate-400 hover:text-white cursor-pointer"
                                aria-label="Close dialog"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="flex space-x-2 mb-6">
                            {[1, 2].map((s) => (
                                <div
                                    key={s}
                                    className={`flex-1 h-1.5 rounded-full ${s <= step ? 'bg-emerald-500' : 'bg-slate-800'}`}
                                />
                            ))}
                        </div>

                        {step === 1 ? (
                            <div className="space-y-4">
                                <div>
                                    <label className="text-xs font-semibold text-slate-400 mb-1 block">
                                        Protocol Title
                                    </label>
                                    <Input
                                        value={protocolName}
                                        onChange={(e) => setProtocolName(e.target.value)}
                                        placeholder="e.g. Morning Focus Stack"
                                        className="bg-slate-900 border-slate-700 text-white"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-400 mb-1 block">
                                        Description
                                    </label>
                                    <Input
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        placeholder="What this protocol is for..."
                                        className="bg-slate-900 border-slate-700 text-white"
                                    />
                                </div>
                                <Button
                                    onClick={() => setStep(2)}
                                    disabled={!protocolName.trim()}
                                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white h-11"
                                >
                                    Next: Add Supplements
                                </Button>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {supplements.map((supp, i) => (
                                    <div key={i} className="bg-slate-900/50 border border-slate-800 rounded-xl p-3">
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-[10px] text-slate-400 font-bold">
                                                SUPPLEMENT {i + 1}
                                            </span>
                                            {supplements.length > 1 && (
                                                <button
                                                    onClick={() => removeSupplement(i)}
                                                    className="text-slate-500 hover:text-red-400 cursor-pointer"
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
                                            className="bg-slate-800 border-slate-700 text-white text-xs h-8 mb-2"
                                        />
                                        <div className="grid grid-cols-2 gap-2">
                                            <Input
                                                value={supp.dosage}
                                                onChange={(e) => updateSupplement(i, 'dosage', e.target.value)}
                                                placeholder="Dosage (e.g. 200 mg)"
                                                className="bg-slate-800 border-slate-700 text-white text-xs h-8"
                                            />
                                            <Input
                                                value={supp.timing}
                                                onChange={(e) => updateSupplement(i, 'timing', e.target.value)}
                                                placeholder="Timing (e.g. morning)"
                                                className="bg-slate-800 border-slate-700 text-white text-xs h-8"
                                            />
                                        </div>
                                    </div>
                                ))}

                                <button
                                    onClick={addSupplement}
                                    className="w-full py-2 border border-dashed border-slate-700 rounded-xl text-xs text-slate-400 hover:text-white hover:border-slate-600 transition-colors cursor-pointer"
                                >
                                    + Add Another Supplement
                                </button>

                                {errorMsg && (
                                    <div className="p-2.5 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs">
                                        {errorMsg}
                                    </div>
                                )}

                                <div className="flex space-x-2 mt-4">
                                    <Button
                                        variant="outline"
                                        className="flex-1 border-slate-700 h-10"
                                        onClick={() => setStep(1)}
                                    >
                                        Back
                                    </Button>
                                    <Button
                                        onClick={save}
                                        disabled={isSaving || !supplements.some((s) => s.name.trim())}
                                        className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white h-10"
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
