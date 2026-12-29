'use client'

import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Clock, Loader2, RefreshCw, Sun, Bell, AlertTriangle } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { classifyTimeSlot, findDuplicateSlotSchedules } from '@/lib/schedule-helpers'
import { getLocalDateString } from '@/lib/stats-helpers'
import { useHavenShell } from '@/components/haven/haven-shell-context'

export interface ExistingScheduleCandidate {
    id?: string
    supplement_id?: string | null
    is_active?: boolean | null
    time_of_day?: string | null
    trigger_type?: string | null
    offset_mins?: number | null
    dosage_amount?: number | null
    dosage_unit?: string | null
}

interface AddScheduleDialogProps {
    supplementId: string
    supplementName: string
    supplementForm: string
    existingSchedules?: readonly ExistingScheduleCandidate[]
    onSuccess?: () => void
}

export function AddScheduleDialog({
    supplementId,
    supplementName,
    supplementForm,
    existingSchedules,
    onSuccess,
}: AddScheduleDialogProps) {
    const [open, setOpen] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [loadedSchedules, setLoadedSchedules] = useState<ExistingScheduleCandidate[]>([])
    const [confirmDuplicate, setConfirmDuplicate] = useState(false)
    const router = useRouter()
    const { showToast } = useHavenShell()

    const [dosageAmount, setDosageAmount] = useState('1')
    const [dosageUnit, setDosageUnit] = useState(supplementForm === 'Powder' ? 'scoop' : 'pill')
    const [frequency, setFrequency] = useState('daily')
    const [timeOfDay, setTimeOfDay] = useState('morning')
    const [cycleOnDays, setCycleOnDays] = useState('5')
    const [cycleOffDays, setCycleOffDays] = useState('2')

    const [triggerType, setTriggerType] = useState('fixed')
    const [offsetMins, setOffsetMins] = useState('0')
    const [reminderTime, setReminderTime] = useState('')

    useEffect(() => {
        if (!open) {
            setConfirmDuplicate(false)
            setErrorMsg(null)
            return
        }

        if (Array.isArray(existingSchedules)) {
            setLoadedSchedules([...existingSchedules])
            return
        }

        let cancelled = false
        const fetchExisting = async () => {
            try {
                const supabase = createClient()
                const {
                    data: { user },
                } = await supabase.auth.getUser()
                if (!user || cancelled) return

                const { data, error } = await supabase
                    .from('schedules')
                    .select('id, supplement_id, is_active, time_of_day, trigger_type, offset_mins, dosage_amount, dosage_unit')
                    .eq('user_id', user.id)
                    .eq('supplement_id', supplementId)
                    .eq('is_active', true)

                if (!cancelled && !error && Array.isArray(data)) {
                    setLoadedSchedules(data as ExistingScheduleCandidate[])
                }
            } catch (err) {
                console.warn('Could not check existing schedules:', err)
            }
        }

        void fetchExisting()
        return () => {
            cancelled = true
        }
    }, [open, existingSchedules, supplementId])

    const parsedOffsetPreview = parseInt(offsetMins || '0', 10) || 0

    const candidateSchedules = useMemo(
        () => (Array.isArray(existingSchedules) ? existingSchedules : loadedSchedules),
        [existingSchedules, loadedSchedules]
    )

    const targetSlot = useMemo(
        () =>
            classifyTimeSlot({
                time_of_day: triggerType === 'fixed' ? timeOfDay : undefined,
                trigger_type: triggerType,
                offset_mins: parsedOffsetPreview,
            }),
        [triggerType, timeOfDay, parsedOffsetPreview]
    )

    const duplicateSlotSchedules = useMemo(
        () =>
            findDuplicateSlotSchedules(candidateSchedules, {
                supplementId,
                timeOfDay: triggerType === 'fixed' ? timeOfDay : undefined,
                triggerType,
                offsetMins: parsedOffsetPreview,
            }),
        [candidateSchedules, supplementId, triggerType, timeOfDay, parsedOffsetPreview]
    )

    const hasDuplicateSlot = duplicateSlotSchedules.length > 0

    useEffect(() => {
        setConfirmDuplicate(false)
    }, [timeOfDay, triggerType, offsetMins, open])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (hasDuplicateSlot && !confirmDuplicate) {
            setErrorMsg(`Please confirm adding another dose in the ${targetSlot} slot before saving.`)
            return
        }
        setErrorMsg(null)
        setIsLoading(true)

        try {
            const supabase = createClient()

            const {
                data: { user },
            } = await supabase.auth.getUser()
            if (!user) throw new Error('Not authenticated')

            const parsedDosage = parseFloat(dosageAmount)
            const parsedOffset = parseInt(offsetMins || '0', 10)
            const parsedCycleOn = parseInt(cycleOnDays || '5', 10)
            const parsedCycleOff = parseInt(cycleOffDays || '2', 10)

            const scheduleData: Record<string, unknown> = {
                user_id: user.id,
                supplement_id: supplementId,
                dosage_amount: Number.isFinite(parsedDosage) && parsedDosage > 0 ? parsedDosage : 1,
                dosage_unit: dosageUnit.trim() || 'serving',
                frequency,
                time_of_day: timeOfDay,
                trigger_type: triggerType,
                offset_mins: Number.isFinite(parsedOffset) ? parsedOffset : 0,
                is_active: true,
                ...(frequency === 'cycle'
                    ? {
                          cycle_on_days: Number.isFinite(parsedCycleOn) && parsedCycleOn > 0 ? parsedCycleOn : 5,
                          cycle_off_days: Number.isFinite(parsedCycleOff) && parsedCycleOff > 0 ? parsedCycleOff : 2,
                          cycle_start_date: getLocalDateString(),
                      }
                    : {}),
            }

            if (reminderTime) {
                scheduleData.reminder_time = reminderTime
            }

            const { error } = await supabase.from('schedules').insert([scheduleData])

            if (error) {
                if (error.message?.includes('reminder_time')) {
                    delete scheduleData.reminder_time
                    const { error: retryError } = await supabase.from('schedules').insert([scheduleData])
                    if (retryError) throw new Error(retryError.message || JSON.stringify(retryError))
                } else {
                    throw new Error(error.message || JSON.stringify(error))
                }
            }

            setOpen(false)
            showToast(`${supplementName || 'Supplement'} scheduled`)
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('suppsync:library-updated'))
            }
            onSuccess?.()
            router.refresh()
        } catch (error: unknown) {
            const msg = error instanceof Error ? error.message : 'Unknown error'
            console.error('Error adding schedule:', error)
            setErrorMsg('Failed to add schedule: ' + msg)
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button size="sm" variant="outline">
                    <Clock className="w-3.5 h-3.5 mr-1.5" />
                    Schedule
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[440px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>
                        Schedule {supplementName || 'Supplement'}
                    </DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 mt-3">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="amount" className="text-[var(--hv-text)] font-semibold">
                                Amount
                            </Label>
                            <Input
                                id="amount"
                                type="number"
                                step="any"
                                min="0.01"
                                required
                                value={dosageAmount}
                                onChange={(e) => setDosageAmount(e.target.value)}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="schedule-unit" className="text-[var(--hv-text)] font-semibold">
                                Unit
                            </Label>
                            <Input
                                id="schedule-unit"
                                required
                                value={dosageUnit}
                                onChange={(e) => setDosageUnit(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label className="text-[var(--hv-text)] font-semibold">Frequency</Label>
                        <Select value={frequency} onValueChange={setFrequency}>
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Select frequency" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="daily">Daily</SelectItem>
                                <SelectItem value="workout_days">Workout Days Only</SelectItem>
                                <SelectItem value="rest_days">Rest Days Only</SelectItem>
                                <SelectItem value="cycle">Cycle (On/Off)</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    {frequency === 'cycle' && (
                        <div className="bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-2xl p-4 space-y-3">
                            <div className="flex items-center space-x-2 mb-1">
                                <RefreshCw className="w-4 h-4 text-[var(--hv-accent-ink)]" />
                                <Label className="text-xs font-semibold text-[var(--hv-text)]">
                                    Tolerance Cycling
                                </Label>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <Label htmlFor="cycleOn" className="text-xs text-[var(--hv-mute)]">
                                        Days ON
                                    </Label>
                                    <Input
                                        id="cycleOn"
                                        type="number"
                                        min="1"
                                        required
                                        className="h-10"
                                        value={cycleOnDays}
                                        onChange={(e) => setCycleOnDays(e.target.value)}
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="cycleOff" className="text-xs text-[var(--hv-mute)]">
                                        Days OFF
                                    </Label>
                                    <Input
                                        id="cycleOff"
                                        type="number"
                                        min="1"
                                        required
                                        className="h-10"
                                        value={cycleOffDays}
                                        onChange={(e) => setCycleOffDays(e.target.value)}
                                    />
                                </div>
                            </div>
                            <p className="text-[11px] text-[var(--hv-mute)]">
                                e.g., 5 days on / 2 days off to prevent tolerance buildup.
                            </p>
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <Label className="text-[var(--hv-text)] font-semibold">Timing Trigger (Chronobiology)</Label>
                        <Select value={triggerType} onValueChange={setTriggerType}>
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Select trigger" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="fixed">Fixed Time</SelectItem>
                                <SelectItem value="sunrise">At Sunrise</SelectItem>
                                <SelectItem value="sunset">At Sunset</SelectItem>
                                <SelectItem value="solar_noon">At Solar Noon</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    {triggerType !== 'fixed' && (
                        <div className="bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-2xl p-4 space-y-3">
                            <div className="flex items-center space-x-2 mb-1">
                                <Sun className="w-4 h-4 text-[var(--hv-accent-warm)]" />
                                <Label className="text-xs font-semibold text-[var(--hv-text)]">
                                    Circadian Offset
                                </Label>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="offset" className="text-xs text-[var(--hv-mute)]">
                                    Offset (Minutes)
                                </Label>
                                <div className="flex space-x-2 items-center">
                                    <Input
                                        id="offset"
                                        type="number"
                                        className="h-10 w-24"
                                        value={offsetMins}
                                        onChange={(e) => setOffsetMins(e.target.value)}
                                        placeholder="e.g. 30"
                                    />
                                    <span className="text-xs text-[var(--hv-mute)]">
                                        {parsedOffsetPreview > 0
                                            ? 'mins after'
                                            : parsedOffsetPreview < 0
                                              ? 'mins before'
                                              : 'exactly at'}{' '}
                                        {triggerType.replace('_', ' ')}.
                                    </span>
                                </div>
                            </div>
                        </div>
                    )}

                    {triggerType === 'fixed' && (
                        <div className="space-y-1.5">
                            <Label className="text-[var(--hv-text)] font-semibold">Time of Day</Label>
                            <Select value={timeOfDay} onValueChange={setTimeOfDay}>
                                <SelectTrigger className="w-full">
                                    <SelectValue placeholder="Select time" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="morning">Morning</SelectItem>
                                    <SelectItem value="pre-workout">Pre-Workout</SelectItem>
                                    <SelectItem value="intra-workout">Intra-Workout</SelectItem>
                                    <SelectItem value="post-workout">Post-Workout</SelectItem>
                                    <SelectItem value="evening">Evening / Bedtime</SelectItem>
                                    <SelectItem value="anytime">Anytime</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    <div className="bg-[var(--hv-badge-bg)] border border-[var(--hv-badge-border)] rounded-2xl p-4 space-y-2.5">
                        <div className="flex items-center space-x-2">
                            <Bell className="w-4 h-4 text-[var(--hv-accent-ink)]" />
                            <Label className="text-xs font-semibold text-[var(--hv-accent-ink)]">
                                Reminder Alarm
                            </Label>
                        </div>
                        <p className="text-[11px] text-[var(--hv-mute)]">
                            Set an exact time to receive a notification reminding you to take this supplement.
                        </p>
                        <input
                            type="time"
                            value={reminderTime}
                            onChange={(e) => setReminderTime(e.target.value)}
                            className="w-full bg-[var(--hv-input-bg)] border border-[var(--hv-input-border)] rounded-full px-4 py-2.5 text-sm text-[var(--hv-text)] focus:outline-none focus:border-[var(--hv-ring)]"
                        />
                        {reminderTime && (
                            <p className="text-[11px] text-[var(--hv-accent-warm)] font-semibold">
                                Reminder set for {reminderTime} daily
                            </p>
                        )}
                    </div>

                    {hasDuplicateSlot && (
                        <div
                            role="alert"
                            className="bg-[var(--hv-warm-bg)] border border-[var(--hv-warm-border)] rounded-2xl p-3.5 space-y-2.5 text-[var(--hv-text)]"
                        >
                            <div className="flex items-start gap-2">
                                <AlertTriangle className="w-4 h-4 text-[var(--hv-accent-warm)] shrink-0 mt-0.5" />
                                <div className="space-y-1 text-xs">
                                    <p className="font-semibold text-[var(--hv-accent-warm)]">
                                        Already scheduled in {targetSlot}
                                    </p>
                                    <p className="text-[11px] text-[var(--hv-mute)]">
                                        {supplementName || 'This supplement'} already has{' '}
                                        {duplicateSlotSchedules.length === 1
                                            ? 'an active dose'
                                            : `${duplicateSlotSchedules.length} active doses`}{' '}
                                        in the {targetSlot} slot:
                                    </p>
                                    <ul className="list-disc pl-4 space-y-0.5 text-[11px] font-medium text-[var(--hv-text)]">
                                        {duplicateSlotSchedules.map((dup, idx) => (
                                            <li key={dup.id || `dup-${idx}`}>
                                                {dup.dosage_amount ?? 1} {dup.dosage_unit || 'serving'} &bull;{' '}
                                                {dup.trigger_type && dup.trigger_type !== 'fixed'
                                                    ? dup.trigger_type.replace('_', ' ')
                                                    : dup.time_of_day || targetSlot}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                            <label className="flex items-center gap-2 pt-2 border-t border-[var(--hv-line)] cursor-pointer text-[11px] font-semibold text-[var(--hv-text)]">
                                <input
                                    type="checkbox"
                                    checked={confirmDuplicate}
                                    onChange={(e) => setConfirmDuplicate(e.target.checked)}
                                    className="rounded border-[var(--hv-input-border)] accent-[#3cc4b4] w-3.5 h-3.5 cursor-pointer"
                                />
                                <span>Add another dose in {targetSlot} anyway</span>
                            </label>
                        </div>
                    )}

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
                        disabled={isLoading || (hasDuplicateSlot && !confirmDuplicate)}
                    >
                        {isLoading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : hasDuplicateSlot ? (
                            'Add Another Dose Anyway'
                        ) : (
                            'Save Schedule'
                        )}
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    )
}
