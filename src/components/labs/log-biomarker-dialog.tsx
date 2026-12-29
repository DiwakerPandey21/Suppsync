'use client'

import { useState } from 'react'
import { AlertTriangle, Plus, Loader2 } from 'lucide-react'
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
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { getLocalDateString } from '@/lib/stats-helpers'
import {
    checkImplausibleValue,
    loadCustomReferenceRanges,
} from '@/components/labs/biomarker-ranges'

interface LogBiomarkerDialogProps {
    onSuccess?: () => void
}

export function LogBiomarkerDialog({ onSuccess }: LogBiomarkerDialogProps) {
    const supabase = createClient()
    const router = useRouter()
    const { showToast } = useHavenShell()
    const [open, setOpen] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const [name, setName] = useState('')
    const [value, setValue] = useState('')
    const [unit, setUnit] = useState('')
    const [recordDate, setRecordDate] = useState(() => getLocalDateString())
    const [notes, setNotes] = useState('')

    const [pendingImplausible, setPendingImplausible] = useState<{
        reason: string
        rangeText?: string
        numVal: number
        unit: string
    } | null>(null)
    const [implausibleConfirmed, setImplausibleConfirmed] = useState(false)

    const commonMarkers = [
        { name: 'Vitamin D3 (25-OH)', unit: 'ng/mL' },
        { name: 'Total Testosterone', unit: 'ng/dL' },
        { name: 'Free Testosterone', unit: 'pg/mL' },
        { name: 'Ferritin / Iron', unit: 'ng/mL' },
        { name: 'Cortisol (AM)', unit: 'mcg/dL' },
        { name: 'HbA1c', unit: '%' },
        { name: 'Cholesterol (LDL)', unit: 'mg/dL' },
    ]

    const resetConfirmation = () => {
        setPendingImplausible(null)
        setImplausibleConfirmed(false)
    }

    const handleSuggestionClick = (marker: { name: string; unit: string }) => {
        setName(marker.name)
        setUnit(marker.unit)
        setError(null)
        resetConfirmation()
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError(null)

        if (!name.trim() || !value || !unit.trim() || !recordDate) {
            setError('Please fill out all required fields.')
            return
        }

        const numVal = parseFloat(value)
        if (!Number.isFinite(numVal) || numVal < 0) {
            setError('Value must be a valid non-negative number.')
            return
        }

        const customRanges = loadCustomReferenceRanges()
        const check = checkImplausibleValue(name.trim(), numVal, customRanges)
        const needsConfirmation =
            check.implausible &&
            (!pendingImplausible ||
                pendingImplausible.numVal !== numVal ||
                pendingImplausible.unit !== unit.trim() ||
                !implausibleConfirmed)

        if (needsConfirmation) {
            setPendingImplausible({
                reason: check.reason || 'far outside the reference range',
                rangeText: check.rangeText,
                numVal,
                unit: unit.trim(),
            })
            setImplausibleConfirmed(false)
            return
        }

        setIsLoading(true)
        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) {
                setError('Sign in to save lab results.')
                return
            }

            const { error: insertError } = await supabase.from('biomarkers').insert([
                {
                    user_id: user.id,
                    name: name.trim(),
                    value: numVal,
                    unit: unit.trim(),
                    record_date: recordDate,
                    notes: notes.trim() || null,
                },
            ])

            if (insertError) {
                setError(insertError.message || 'Could not save lab result.')
                return
            }

            setOpen(false)
            setName('')
            setValue('')
            setUnit('')
            setNotes('')
            setRecordDate(getLocalDateString())
            resetConfirmation()
            showToast('Lab result saved')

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
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next)
                if (!next) {
                    setError(null)
                    resetConfirmation()
                }
            }}
        >
            <DialogTrigger asChild>
                <Button variant="default" size="sm" className="rounded-full px-4 font-semibold">
                    <Plus className="w-4 h-4" />
                    <span>Log result</span>
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[440px] max-h-[90vh] overflow-y-auto">
                <DialogHeader className="text-left">
                    <DialogTitle>Log lab result</DialogTitle>
                    <DialogDescription>
                        Enter your bloodwork or test results to track progress over time.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-5 mt-2">
                    <div className="space-y-2">
                        <Label className="text-xs text-[var(--hv-mute)] font-semibold">Common markers</Label>
                        <div className="flex flex-wrap gap-2">
                            {commonMarkers.map((m) => (
                                <button
                                    key={m.name}
                                    type="button"
                                    onClick={() => handleSuggestionClick(m)}
                                    className="text-[11px] font-medium px-3 py-1.5 bg-[var(--hv-pill-bg)] hover:bg-[var(--hv-card-hover)] border border-[var(--hv-pill-border)] text-[var(--hv-text)] rounded-full transition-colors whitespace-nowrap cursor-pointer"
                                >
                                    {m.name}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-4 pt-3 border-t border-[var(--hv-line)]">
                        <div className="space-y-2">
                            <Label htmlFor="lab-name">Test name *</Label>
                            <Input
                                id="lab-name"
                                value={name}
                                onChange={(e) => {
                                    setName(e.target.value)
                                    resetConfirmation()
                                }}
                                placeholder="e.g. Free Testosterone"
                                required
                            />
                        </div>

                        <div className="flex space-x-3">
                            <div className="space-y-2 flex-grow">
                                <Label htmlFor="lab-value">Result value *</Label>
                                <Input
                                    id="lab-value"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={value}
                                    onChange={(e) => {
                                        setValue(e.target.value)
                                        resetConfirmation()
                                    }}
                                    placeholder="e.g. 50"
                                    className="text-lg font-bold font-mono tabular-nums"
                                    required
                                />
                            </div>
                            <div className="space-y-2 w-28">
                                <Label htmlFor="lab-unit">Unit *</Label>
                                <Input
                                    id="lab-unit"
                                    value={unit}
                                    onChange={(e) => {
                                        setUnit(e.target.value)
                                        resetConfirmation()
                                    }}
                                    placeholder="e.g. ng/dL"
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="lab-date">Date of lab draw *</Label>
                            <Input
                                id="lab-date"
                                type="date"
                                value={recordDate}
                                onChange={(e) => setRecordDate(e.target.value)}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="lab-notes">Notes (optional)</Label>
                            <Input
                                id="lab-notes"
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="e.g. Fasted 12h"
                            />
                        </div>
                    </div>

                    {pendingImplausible && (
                        <div
                            role="alert"
                            className="p-3.5 rounded-2xl bg-[var(--hv-destructive-bg)] border border-[var(--hv-destructive-border)] space-y-2.5 text-xs text-[var(--hv-destructive-text)]"
                        >
                            <div className="flex items-start gap-2">
                                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                                <div className="space-y-1">
                                    <p className="font-semibold text-[var(--hv-text)]">
                                        Please double-check this value and unit
                                    </p>
                                    <p className="leading-relaxed">
                                        <strong>
                                            {pendingImplausible.numVal} {pendingImplausible.unit}
                                        </strong>{' '}
                                        is {pendingImplausible.reason}
                                        {pendingImplausible.rangeText
                                            ? ` (range: ${pendingImplausible.rangeText})`
                                            : ''}
                                        . Confirm both the number and unit before saving.
                                    </p>
                                </div>
                            </div>
                            <label className="flex items-center gap-2 cursor-pointer text-[var(--hv-text)] font-medium">
                                <input
                                    type="checkbox"
                                    checked={implausibleConfirmed}
                                    onChange={(e) => setImplausibleConfirmed(e.target.checked)}
                                    className="size-4 accent-[#3cc4b4]"
                                />
                                <span>
                                    Confirm value ({pendingImplausible.numVal}) and unit (
                                    {pendingImplausible.unit})
                                </span>
                            </label>
                        </div>
                    )}

                    {error && (
                        <div
                            role="alert"
                            className="p-3 bg-[var(--hv-destructive-bg)] border border-[var(--hv-destructive-border)] rounded-2xl text-[var(--hv-destructive-text)] text-sm font-medium"
                        >
                            {error}
                        </div>
                    )}

                    <Button
                        type="submit"
                        disabled={isLoading || (Boolean(pendingImplausible) && !implausibleConfirmed)}
                        className="w-full h-11 font-bold text-sm"
                    >
                        {isLoading ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span>Saving result...</span>
                            </>
                        ) : pendingImplausible ? (
                            'Confirm & save lab result'
                        ) : (
                            'Save lab result'
                        )}
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    )
}
