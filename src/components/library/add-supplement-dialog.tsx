'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Plus, Loader2, ScanLine } from 'lucide-react'
import { BarcodeScanner, type ScannedProduct } from './barcode-scanner'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DEFAULT_SUPPLEMENT_COLOR, VEXA_SUPPLEMENT_COLORS, isSafeHttpUrl } from '@/lib/library-helpers'

interface AddSupplementDialogProps {
    onSuccess?: () => void
}

export function AddSupplementDialog({ onSuccess }: AddSupplementDialogProps) {
    const [open, setOpen] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [isScanning, setIsScanning] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const router = useRouter()

    // Form State
    const [name, setName] = useState('')
    const [brand, setBrand] = useState('')
    const [category, setCategory] = useState('')
    const [form, setForm] = useState('Powder')
    const [color, setColor] = useState<string>(DEFAULT_SUPPLEMENT_COLOR)

    // Inventory State
    const [reorderUrl, setReorderUrl] = useState('')
    const [totalCapacity, setTotalCapacity] = useState('')
    const [unit, setUnit] = useState('scoops')

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setErrorMsg(null)

        const trimmedUrl = reorderUrl.trim()
        if (trimmedUrl && !isSafeHttpUrl(trimmedUrl)) {
            setErrorMsg('Reorder URL must start with http:// or https://')
            return
        }

        setIsLoading(true)

        try {
            const supabase = createClient()

            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) throw new Error('Not authenticated')

            const { data: newSupp, error } = await supabase
                .from('supplements')
                .insert([
                    {
                        user_id: user.id,
                        name: name.trim(),
                        brand: brand.trim(),
                        category: category.trim(),
                        form,
                        color_hex: color || DEFAULT_SUPPLEMENT_COLOR,
                        reorder_url: trimmedUrl || null,
                    },
                ])
                .select('id')
                .single()

            if (error) throw error

            const parsedCapacity = parseFloat(totalCapacity)
            if (totalCapacity && Number.isFinite(parsedCapacity) && parsedCapacity > 0) {
                const { error: invError } = await supabase.from('inventory').insert([
                    {
                        supplement_id: newSupp.id,
                        user_id: user.id,
                        total_capacity: parsedCapacity,
                        amount_remaining: parsedCapacity,
                        unit: unit.trim() || 'servings',
                        low_stock_threshold: 7,
                    },
                ])
                if (invError) throw invError
            }

            setName('')
            setBrand('')
            setCategory('')
            setForm('Powder')
            setColor(DEFAULT_SUPPLEMENT_COLOR)
            setReorderUrl('')
            setTotalCapacity('')
            setUnit('scoops')
            setOpen(false)

            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('suppsync:library-updated'))
            }
            onSuccess?.()
            router.refresh()
        } catch (error: unknown) {
            const msg = error instanceof Error ? error.message : 'Failed to add supplement.'
            console.error('Error adding supplement:', error)
            setErrorMsg(msg)
        } finally {
            setIsLoading(false)
        }
    }

    const handleScanResult = (product: ScannedProduct) => {
        if (product.name) setName(product.name)
        if (product.brand) setBrand(product.brand)
        setIsScanning(false)
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button
                    size="sm"
                    aria-label="Add Supplement"
                    className="bg-[#2D4B3A] text-[#F6F1E5] hover:bg-[#20372A] rounded-xl h-9 px-3.5 flex items-center gap-1.5 shadow-sm"
                >
                    <Plus className="w-4 h-4" />
                    <span className="text-xs font-semibold">Add Supplement</span>
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[440px] bg-[#FCF9F2] border-[rgba(45, 75, 58,0.25)] text-[#2D4B3A] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="text-[#2D4B3A] font-bold">Add New Supplement</DialogTitle>
                </DialogHeader>

                {isScanning ? (
                    <div className="mt-3 mb-2">
                        <BarcodeScanner onResult={handleScanResult} onClose={() => setIsScanning(false)} />
                    </div>
                ) : (
                    <Button
                        type="button"
                        variant="outline"
                        className="w-full mt-3 bg-[#E4EBE0] border-[rgba(45, 75, 58,0.35)] text-[#2D4B3A] hover:bg-[#EFE2D6] hover:text-[#2D4B3A] transition-colors flex items-center justify-center space-x-2"
                        onClick={() => setIsScanning(true)}
                    >
                        <ScanLine className="w-4 h-4 text-[#2D4B3A]" />
                        <span className="font-semibold">Scan Barcode Quick Add</span>
                    </Button>
                )}

                <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="name" className="text-[#2D4B3A] font-semibold">
                            Name
                        </Label>
                        <Input
                            id="name"
                            required
                            placeholder="e.g. Whey Protein"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="brand" className="text-[#2D4B3A] font-semibold">
                            Brand (Optional)
                        </Label>
                        <Input
                            id="brand"
                            placeholder="e.g. Optimum Nutrition"
                            value={brand}
                            onChange={(e) => setBrand(e.target.value)}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="category" className="text-[#2D4B3A] font-semibold">
                                Category
                            </Label>
                            <Input
                                id="category"
                                required
                                placeholder="e.g. Recovery"
                                value={category}
                                onChange={(e) => setCategory(e.target.value)}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-[#2D4B3A] font-semibold">Form</Label>
                            <Select value={form} onValueChange={setForm}>
                                <SelectTrigger className="w-full">
                                    <SelectValue placeholder="Select form" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Powder">Powder</SelectItem>
                                    <SelectItem value="Pill">Pill</SelectItem>
                                    <SelectItem value="Liquid">Liquid</SelectItem>
                                    <SelectItem value="Gummy">Gummy</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="color" className="text-[#2D4B3A] font-semibold">
                            Accent Color
                        </Label>
                        <div className="flex items-center flex-wrap gap-2">
                            <Input
                                id="color"
                                type="color"
                                className="w-11 h-9 p-1 cursor-pointer"
                                value={color}
                                onChange={(e) => setColor(e.target.value)}
                            />
                            <div className="flex items-center gap-1.5">
                                {VEXA_SUPPLEMENT_COLORS.map((swatch) => (
                                    <button
                                        key={swatch}
                                        type="button"
                                        aria-label={`Select color ${swatch}`}
                                        onClick={() => setColor(swatch)}
                                        className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                                            color.toLowerCase() === swatch.toLowerCase()
                                                ? 'border-[#1A2E23] scale-110'
                                                : 'border-[rgba(45, 75, 58,0.25)]'
                                        }`}
                                        style={{ backgroundColor: swatch }}
                                    />
                                ))}
                            </div>
                            <span className="text-xs font-mono text-[#4A5D4D] ml-auto">{color}</span>
                        </div>
                    </div>

                    <div className="space-y-1.5 pt-3 border-t border-[rgba(45, 75, 58,0.16)]">
                        <Label htmlFor="reorderUrl" className="text-[#2D4B3A] font-semibold">
                            Reorder URL (Optional)
                        </Label>
                        <Input
                            id="reorderUrl"
                            type="url"
                            placeholder="https://..."
                            value={reorderUrl}
                            onChange={(e) => setReorderUrl(e.target.value)}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="totalCapacity" className="text-[#2D4B3A] font-semibold">
                                Total Capacity
                            </Label>
                            <Input
                                id="totalCapacity"
                                type="number"
                                min="0"
                                step="any"
                                placeholder="e.g. 30"
                                value={totalCapacity}
                                onChange={(e) => setTotalCapacity(e.target.value)}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="unit" className="text-[#2D4B3A] font-semibold">
                                Serving Unit
                            </Label>
                            <Input
                                id="unit"
                                placeholder="e.g. scoops, pills"
                                value={unit}
                                onChange={(e) => setUnit(e.target.value)}
                            />
                        </div>
                    </div>

                    {errorMsg && (
                        <div
                            role="alert"
                            className="p-3 bg-[#9A3422]/10 border border-[#9A3422]/30 rounded-xl text-[#7D2A1B] text-xs font-semibold"
                        >
                            {errorMsg}
                        </div>
                    )}

                    <Button
                        type="submit"
                        className="w-full bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] font-semibold mt-4"
                        disabled={isLoading}
                    >
                        {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Supplement'}
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    )
}
