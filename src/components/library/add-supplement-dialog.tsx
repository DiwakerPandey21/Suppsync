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
import { DEFAULT_SUPPLEMENT_COLOR, HAVEN_SUPPLEMENT_COLORS, isSafeHttpUrl } from '@/lib/library-helpers'
import { useHavenShell } from '@/components/haven/haven-shell-context'

interface AddSupplementDialogProps {
    onSuccess?: () => void
}

export function AddSupplementDialog({ onSuccess }: AddSupplementDialogProps) {
    const [open, setOpen] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [isScanning, setIsScanning] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const router = useRouter()
    const { showToast } = useHavenShell()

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

            const savedName = name.trim()
            const { data: newSupp, error } = await supabase
                .from('supplements')
                .insert([
                    {
                        user_id: user.id,
                        name: savedName,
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

            showToast(`${savedName || 'Supplement'} added`)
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
                    className="h-9 px-3.5 flex items-center gap-1.5"
                >
                    <Plus className="w-4 h-4" />
                    <span className="text-xs font-semibold">Add Supplement</span>
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[440px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Add New Supplement</DialogTitle>
                </DialogHeader>

                {isScanning ? (
                    <div className="mt-3 mb-2">
                        <BarcodeScanner onResult={handleScanResult} onClose={() => setIsScanning(false)} />
                    </div>
                ) : (
                    <Button
                        type="button"
                        variant="outline"
                        className="w-full mt-3 flex items-center justify-center space-x-2"
                        onClick={() => setIsScanning(true)}
                    >
                        <ScanLine className="w-4 h-4 text-[var(--hv-accent-ink)]" />
                        <span className="font-semibold">Scan Barcode Quick Add</span>
                    </Button>
                )}

                <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="name" className="text-[var(--hv-text)] font-semibold">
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
                        <Label htmlFor="brand" className="text-[var(--hv-text)] font-semibold">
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
                            <Label htmlFor="category" className="text-[var(--hv-text)] font-semibold">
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
                            <Label className="text-[var(--hv-text)] font-semibold">Form</Label>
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
                        <Label htmlFor="color" className="text-[var(--hv-text)] font-semibold">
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
                                {HAVEN_SUPPLEMENT_COLORS.map((swatch) => (
                                    <button
                                        key={swatch}
                                        type="button"
                                        aria-label={`Select color ${swatch}`}
                                        onClick={() => setColor(swatch)}
                                        className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                                            color.toLowerCase() === swatch.toLowerCase()
                                                ? 'border-[var(--hv-text)] scale-110 ring-2 ring-[var(--hv-ring)]'
                                                : 'border-[var(--hv-border-strong)]'
                                        }`}
                                        style={{ backgroundColor: swatch }}
                                    />
                                ))}
                            </div>
                            <span className="text-xs font-mono text-[var(--hv-mute)] ml-auto">{color}</span>
                        </div>
                    </div>

                    <div className="space-y-1.5 pt-3 border-t border-[var(--hv-line)]">
                        <Label htmlFor="reorderUrl" className="text-[var(--hv-text)] font-semibold">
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
                            <Label htmlFor="totalCapacity" className="text-[var(--hv-text)] font-semibold">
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
                            <Label htmlFor="unit" className="text-[var(--hv-text)] font-semibold">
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
                            className="p-3 bg-[var(--hv-destructive-bg)] border border-[var(--hv-destructive-border)] rounded-2xl text-[var(--hv-destructive-text)] text-xs font-semibold"
                        >
                            {errorMsg}
                        </div>
                    )}

                    <Button
                        type="submit"
                        className="w-full font-semibold mt-4"
                        disabled={isLoading}
                    >
                        {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Supplement'}
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    )
}
