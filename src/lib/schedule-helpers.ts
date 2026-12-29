export type TimeSlot = 'Morning' | 'Afternoon' | 'Evening' | 'Night'

export const TIME_SLOT_ORDER: readonly TimeSlot[] = ['Morning', 'Afternoon', 'Evening', 'Night']

export interface TimeSlotInput {
    time_of_day?: string | null
    trigger_type?: string | null
    offset_mins?: number | null
}

function hasToken(haystack: string, tokens: readonly string[]): boolean {
    return tokens.some((token) => {
        const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        return new RegExp(`(?:^|[\\s_\\-/,.])${escaped}(?:$|[\\s_\\-/,.])`, 'i').test(haystack)
    })
}

export function classifyTimeSlot(input: TimeSlotInput | null | undefined): TimeSlot {
    if (!input || typeof input !== 'object') return 'Morning'

    const trigger = typeof input.trigger_type === 'string' ? input.trigger_type.trim().toLowerCase() : ''
    if (trigger === 'sunrise') return 'Morning'
    if (trigger === 'solar_noon') return 'Afternoon'
    if (trigger === 'sunset') return 'Evening'

    const rawTime = typeof input.time_of_day === 'string' ? input.time_of_day.trim().toLowerCase() : ''
    if (!rawTime) return 'Morning'

    // Night / Bedtime checked before general tokens
    if (
        hasToken(rawTime, ['night', 'bed', 'bedtime', 'sleep', 'before_bed', 'before bed']) ||
        rawTime.includes('bedtime') ||
        rawTime.includes('before_bed')
    ) {
        if (hasToken(rawTime, ['evening', 'dinner', 'post-workout', 'post'])) {
            return 'Evening'
        }
        return 'Night'
    }

    if (hasToken(rawTime, ['morning', 'breakfast', 'am'])) {
        return 'Morning'
    }

    if (
        hasToken(rawTime, [
            'afternoon',
            'lunch',
            'noon',
            'pre-workout',
            'pre',
            'intra-workout',
            'intra',
        ]) ||
        rawTime.includes('pre-workout') ||
        rawTime.includes('pre_workout') ||
        rawTime.includes('intra-workout') ||
        rawTime.includes('intra_workout')
    ) {
        return 'Afternoon'
    }

    if (
        hasToken(rawTime, ['evening', 'dinner', 'post-workout', 'post', 'pm']) ||
        rawTime.includes('post-workout') ||
        rawTime.includes('post_workout')
    ) {
        return 'Evening'
    }

    return 'Morning'
}

export function findDuplicateSlotSchedules<
    T extends {
        id?: string
        supplement_id?: string | null
        is_active?: boolean | null
        time_of_day?: string | null
        trigger_type?: string | null
        offset_mins?: number | null
    },
>(
    schedules: readonly T[],
    candidate: {
        supplementId: string
        timeOfDay?: string | null
        triggerType?: string | null
        offsetMins?: number | null
        excludeScheduleId?: string
    }
): T[] {
    if (!Array.isArray(schedules) || !candidate?.supplementId) return []

    const targetSlot = classifyTimeSlot({
        time_of_day: candidate.timeOfDay,
        trigger_type: candidate.triggerType,
        offset_mins: candidate.offsetMins,
    })

    return schedules.filter((sched) => {
        if (!sched || typeof sched !== 'object') return false
        if (sched.supplement_id !== candidate.supplementId) return false
        if (sched.is_active === false) return false
        if (candidate.excludeScheduleId && sched.id === candidate.excludeScheduleId) return false

        const slot = classifyTimeSlot({
            time_of_day: sched.time_of_day,
            trigger_type: sched.trigger_type,
            offset_mins: sched.offset_mins,
        })
        return slot === targetSlot
    })
}

export interface DuplicateSlotScheduleGroup<T> {
    key: string
    slot: TimeSlot
    supplementId: string
    supplementName: string
    schedules: T[]
    hasDuplicates: boolean
    matchingUnitTotal: { amount: number; unit: string } | null
}

/**
 * Groups active schedules by `(supplement_id, slot)` so UI views can highlight
 * repeated schedules in the same slot with a "Review" action without auto-deleting.
 * Computes a combined daily total only when every schedule in the group shares the same unit.
 */
export function groupDuplicateSlotSchedules<
    T extends {
        id?: string
        supplement_id?: string | null
        is_active?: boolean | null
        time_of_day?: string | null
        trigger_type?: string | null
        offset_mins?: number | null
        dosage_amount?: number | string | null
        dosage_unit?: string | null
        supplements?:
            | { id?: string | null; name?: string | null }
            | readonly { id?: string | null; name?: string | null }[]
            | null
    },
>(schedules: readonly T[]): DuplicateSlotScheduleGroup<T>[] {
    if (!Array.isArray(schedules) || schedules.length === 0) return []

    const groups = new Map<string, DuplicateSlotScheduleGroup<T>>()

    for (const sched of schedules) {
        if (!sched || typeof sched !== 'object') continue
        if (sched.is_active === false) continue

        const joined = Array.isArray(sched.supplements)
            ? sched.supplements[0]
            : sched.supplements
        const supplementId =
            (typeof sched.supplement_id === 'string' && sched.supplement_id.trim()) ||
            (typeof joined?.id === 'string' && joined.id.trim()) ||
            ''
        if (!supplementId) continue

        const supplementName =
            (typeof joined?.name === 'string' && joined.name.trim()) || 'Supplement'

        const slot = classifyTimeSlot({
            time_of_day: sched.time_of_day,
            trigger_type: sched.trigger_type,
            offset_mins: sched.offset_mins,
        })

        const key = `${supplementId}::${slot}`
        const existing = groups.get(key)
        if (existing) {
            existing.schedules.push(sched)
        } else {
            groups.set(key, {
                key,
                slot,
                supplementId,
                supplementName,
                schedules: [sched],
                hasDuplicates: false,
                matchingUnitTotal: null,
            })
        }
    }

    const result: DuplicateSlotScheduleGroup<T>[] = []
    for (const group of groups.values()) {
        group.hasDuplicates = group.schedules.length > 1

        let sharedUnitLower: string | null = null
        let sharedUnitDisplay = ''
        let totalAmount = 0
        let unitsMatch = group.schedules.length > 0

        for (const item of group.schedules) {
            const rawAmount =
                typeof item.dosage_amount === 'number'
                    ? item.dosage_amount
                    : typeof item.dosage_amount === 'string' && item.dosage_amount.trim() !== ''
                      ? Number(item.dosage_amount)
                      : NaN
            const rawUnit =
                typeof item.dosage_unit === 'string' ? item.dosage_unit.trim() : ''

            if (!Number.isFinite(rawAmount) || rawAmount <= 0 || !rawUnit) {
                unitsMatch = false
                break
            }

            const normalizedUnit = rawUnit.toLowerCase()
            if (sharedUnitLower === null) {
                sharedUnitLower = normalizedUnit
                sharedUnitDisplay = rawUnit
            } else if (sharedUnitLower !== normalizedUnit) {
                unitsMatch = false
                break
            }

            totalAmount += rawAmount
        }

        group.matchingUnitTotal =
            unitsMatch && sharedUnitDisplay
                ? {
                      amount: Math.round(totalAmount * 100) / 100,
                      unit: sharedUnitDisplay,
                  }
                : null

        result.push(group)
    }

    return result
}
