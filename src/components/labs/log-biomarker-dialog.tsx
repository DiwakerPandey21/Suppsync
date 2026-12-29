'use client'

import { useState } from 'react'
import { Plus, Loader2 } from 'lucide-react'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createClient } from '@/utils/supabase/client'
import { useRouter } from 'next/navigation'

interface LogBiomarkerDialogProps {
    onSuccess?: () => void
}

export function LogBiomarkerDialog({ onSuccess }: LogBiomarkerDialogProps) {
    const supabase = createClient()
    const router = useRouter()
    const [open, setOpen] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

    // Form state
    const [name, setName] = useState('')
    const [value, setValue] = useState('')
    const [unit, setUnit] = useState('')
    const [recordDate, setRecordDate] = useState(() => new Date().toLocaleDateString('en-CA'))
    const [notes, setNotes] = useState('')

    // Common biomarker suggestions to pre-fill unit
    const commonMarkers = [
        { name: 'Vitamin D3 (25-OH)', unit: 'ng/mL' },
        { name: 'Total Testosterone', unit: 'ng/dL' },
        { name: 'Free Testosterone', unit: 'pg/mL' },
        { name: 'Ferritin / Iron', unit: 'ng/mL' },
        { name: 'Cortisol (AM)', unit: 'mcg/dL' },
        { name: 'HbA1c', unit: '%' },
        { name: 'Cholesterol (LDL)', unit: 'mg/dL' },
    ]

    const handleSuggestionClick = (marker: { name: string; unit: string }) => {
        setName(marker.name)
        setUnit(marker.unit)
        setError(null)
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError(null)

        if (!name.trim() || !value || !unit.trim() || !recordDate) {
            setError('Please fill out all required fields.')
            return
        }

        const numVal = parseFloat(value)
        if (!Number.isFinite(numVal)) {
            setError('Value must be a valid number.')
            return
        }

        setIsLoading(true)
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) {
                setError('User not authenticated.')
                return
            }

            const { error: insertError } = await supabase.from('biomarkers').insert([
                {
                    user_id: user.id,
                    name: name.trim(),
                    value: numVal,
                    unit: unit.trim(),
                    record_date: recordDate,
                    notes: notes.trim() || null
                }
            ])

            if (insertError) {
                console.error('Insert error:', insertError)
                setError(insertError.message)
                return
            }

            setOpen(false)
            setName('')
            setValue('')
            setUnit('')
            setNotes('')
            setRecordDate(new Date().toLocaleDateString('en-CA'))

            onSuccess?.()
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('suppsync:biomarker-logged'))
            }
            router.refresh()
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to save biomarker.')
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button
                    variant="default"
                    size="sm"
                    className="bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] rounded-full px-4 font-semibold shadow-sm"
                >
                    <Plus className="w-4 h-4 mr-1.5" />
                    Log Result
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] bg-[#FCF9F2] border-[#2D4B3A]/20 text-[#2D4B3A] max-h-[90vh] overflow-y-auto no-scrollbar rounded-2xl">
                <DialogHeader className="text-left">
                    <DialogTitle className="text-xl font-black text-[#2D4B3A]">Log Lab Result</DialogTitle>
                    <DialogDescription className="text-[#4A5D4D] text-sm">
                        Enter your bloodwork or test results to track progress.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-5 mt-2">
                    {/* Common Suggestions */}
                    <div className="space-y-2">
                        <Label className="text-xs text-[#4A5D4D] font-semibold uppercase">Common Markers</Label>
                        <div className="flex flex-wrap gap-2">
                            {commonMarkers.map((m) => (
                                <button
                                    key={m.name}
                                    type="button"
                                    onClick={() => handleSuggestionClick(m)}
                                    className="text-[11px] font-medium px-3 py-1.5 bg-[#EFE2D6] hover:bg-[#E4EBE0] border border-[#2D4B3A]/20 text-[#2D4B3A] rounded-full transition-colors whitespace-nowrap cursor-pointer"
                                >
                                    {m.name}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-4 pt-2 border-t border-[#2D4B3A]/14">
                        <div className="space-y-2">
                            <Label htmlFor="name" className="text-[#2D4B3A] font-semibold ml-1">Test Name *</Label>
                            <Input
                                id="name"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="e.g. Free Testosterone"
                                className="rounded-xl h-12"
                                required
                            />
                        </div>

                        <div className="flex space-x-3">
                            <div className="space-y-2 flex-grow">
                                <Label htmlFor="value" className="text-[#2D4B3A] font-semibold ml-1">Result Value *</Label>
                                <Input
                                    id="value"
                                    type="number"
                                    step="0.01"
                                    value={value}
                                    onChange={(e) => setValue(e.target.value)}
                                    placeholder="e.g. 50"
                                    className="rounded-xl h-12 text-xl font-bold font-mono"
                                    required
                                />
                            </div>
                            <div className="space-y-2 w-28">
                                <Label htmlFor="unit" className="text-[#2D4B3A] font-semibold ml-1">Unit *</Label>
                                <Input
                                    id="unit"
                                    value={unit}
                                    onChange={(e) => setUnit(e.target.value)}
                                    placeholder="e.g. ng/dL"
                                    className="rounded-xl h-12"
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="date" className="text-[#2D4B3A] font-semibold ml-1">Date of Lab Draw *</Label>
                            <Input
                                id="date"
                                type="date"
                                value={recordDate}
                                onChange={(e) => setRecordDate(e.target.value)}
                                className="rounded-xl h-12 [color-scheme:light]"
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="notes" className="text-[#2D4B3A] font-semibold ml-1">Notes (Optional)</Label>
                            <Input
                                id="notes"
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="e.g. Fasted 12h, Feeling fatigued"
                                className="rounded-xl h-12 text-sm"
                            />
                        </div>
                    </div>

                    {error && (
                        <div className="p-3 bg-[#9A3422]/10 border border-[#9A3422]/30 rounded-xl text-[#7D2A1B] text-sm font-medium">
                            {error}
                        </div>
                    )}

                    <Button
                        type="submit"
                        disabled={isLoading}
                        className="w-full bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] rounded-xl h-12 font-bold text-base mt-2"
                    >
                        {isLoading ? (
                            <>
                                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                                Saving Result...
                            </>
                        ) : (
                            'Save Lab Result'
                        )}
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    )
}
