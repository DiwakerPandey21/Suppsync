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
        // Handle "Evening / Bedtime" consistently -> Night if explicitly bedtime? Wait:
        // If someone writes "Evening / Bedtime" vs "Evening", check if evening is also present:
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
