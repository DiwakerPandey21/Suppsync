'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Clock, Loader2, RefreshCw, Sun, Bell } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface AddScheduleDialogProps {
    supplementId: string
    supplementName: string
    supplementForm: string
    onSuccess?: () => void
}

export function AddScheduleDialog({
    supplementId,
    supplementName,
    supplementForm,
    onSuccess,
}: AddScheduleDialogProps) {
    const [open, setOpen] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const router = useRouter()

    const [dosageAmount, setDosageAmount] = useState('1')
    const [dosageUnit, setDosageUnit] = useState(supplementForm === 'Powder' ? 'scoop' : 'pill')
    const [frequency, setFrequency] = useState('daily')
    const [timeOfDay, setTimeOfDay] = useState('morning')
    const [cycleOnDays, setCycleOnDays] = useState('5')
    const [cycleOffDays, setCycleOffDays] = useState('2')

    const [triggerType, setTriggerType] = useState('fixed')
    const [offsetMins, setOffsetMins] = useState('0')
    const [reminderTime, setReminderTime] = useState('')

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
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
                          cycle_start_date: new Date().toLocaleDateString('en-CA'),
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

    const parsedOffsetPreview = parseInt(offsetMins || '0', 10) || 0

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button
                    size="sm"
                    variant="outline"
                    className="border-[rgba(123,25,40,0.45)] bg-[#FBF5EE] text-[#7B1928] hover:bg-[#E5F9FC] hover:text-[#7B1928]"
                >
                    <Clock className="w-3.5 h-3.5 mr-1.5" />
                    Schedule
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[440px] bg-[#FBF5EE] border-[rgba(123,25,40,0.25)] text-[#7B1928] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="text-[#7B1928] font-bold">
                        Schedule {supplementName || 'Supplement'}
                    </DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 mt-3">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="amount" className="text-[#7B1928] font-semibold">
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
                            <Label htmlFor="schedule-unit" className="text-[#7B1928] font-semibold">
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
                        <Label className="text-[#7B1928] font-semibold">Frequency</Label>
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
                        <div className="bg-[#F3DDD4] border border-[rgba(123,25,40,0.22)] rounded-xl p-4 space-y-3">
                            <div className="flex items-center space-x-2 mb-1">
                                <RefreshCw className="w-4 h-4 text-[#7B1928]" />
                                <Label className="text-xs font-bold text-[#7B1928] uppercase tracking-wider">
                                    Tolerance Cycling
                                </Label>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <Label htmlFor="cycleOn" className="text-xs text-[#7B1928]">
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
                                    <Label htmlFor="cycleOff" className="text-xs text-[#7B1928]">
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
                            <p className="text-[11px] text-[#8B313C]">
                                e.g., 5 days on / 2 days off to prevent tolerance buildup.
                            </p>
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <Label className="text-[#7B1928] font-semibold">Timing Trigger (Chronobiology)</Label>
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
                        <div className="bg-[#E7BCAD]/50 border border-[rgba(123,25,40,0.25)] rounded-xl p-4 space-y-3">
                            <div className="flex items-center space-x-2 mb-1">
                                <Sun className="w-4 h-4 text-[#7B1928]" />
                                <Label className="text-xs font-bold text-[#7B1928] uppercase tracking-wider">
                                    Circadian Offset
                                </Label>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="offset" className="text-xs text-[#7B1928]">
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
                                    <span className="text-xs text-[#7B1928]">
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
                            <Label className="text-[#7B1928] font-semibold">Time of Day</Label>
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

                    <div className="bg-[#E5F9FC] border border-[#1B6B78]/30 rounded-xl p-4 space-y-2.5">
                        <div className="flex items-center space-x-2">
                            <Bell className="w-4 h-4 text-[#1B6B78]" />
                            <Label className="text-xs font-bold text-[#1B6B78] uppercase tracking-wider">
                                Reminder Alarm
                            </Label>
                        </div>
                        <p className="text-[11px] text-[#7B1928]">
                            Set an exact time to receive a push notification reminding you to take this supplement.
                        </p>
                        <input
                            type="time"
                            value={reminderTime}
                            onChange={(e) => setReminderTime(e.target.value)}
                            className="w-full bg-[#FFFFFF] border border-[rgba(123,25,40,0.55)] rounded-xl px-3.5 py-2.5 text-sm text-[#7B1928] focus:outline-none focus:border-[#CF2D20] [color-scheme:light]"
                        />
                        {reminderTime && (
                            <p className="text-[11px] text-[#1B6B78] font-semibold">
                                Reminder set for {reminderTime} daily
                            </p>
                        )}
                    </div>

                    {errorMsg && (
                        <div
                            role="alert"
                            className="p-3 bg-[#CF2D20]/10 border border-[#CF2D20]/30 rounded-xl text-[#A82117] text-xs font-semibold"
                        >
                            {errorMsg}
                        </div>
                    )}

                    <Button
                        type="submit"
                        className="w-full bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] font-semibold mt-4"
                        disabled={isLoading}
                    >
                        {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Schedule'}
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    )
}
