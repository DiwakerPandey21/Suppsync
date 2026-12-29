import type { BiomarkerEvaluation, BiomarkerReferenceInfo } from './biomarker-card'

export type CustomRangeOverride = {
    min?: number
    max?: number
    unit?: string
}

const LAB_RANGES_STORAGE_KEY = 'suppsync:lab-report-ranges:v1'

export function normalizeMarkerKey(name: string): string {
    return name.trim().toLowerCase()
}

export function getDefaultReferenceRange(name: string): BiomarkerReferenceInfo {
    const marker = name.toLowerCase()
    if (marker.includes('vitamin d')) {
        return {
            min: 40,
            max: 80,
            range: '40 - 80',
            unit: 'ng/mL',
            desc: 'Supports bone mineral density, immune regulation, and hormone balance.',
        }
    }
    if (marker.includes('testosterone') && marker.includes('free')) {
        return {
            min: 35,
            max: 155,
            range: '35 - 155',
            unit: 'pg/mL',
            desc: 'Unbound testosterone fraction available for tissue signaling.',
        }
    }
    if (marker.includes('testosterone')) {
        return {
            min: 350,
            max: 900,
            range: '350 - 900',
            unit: 'ng/dL',
            desc: 'Total testosterone supporting muscle protein synthesis and recovery.',
        }
    }
    if (marker.includes('cortisol')) {
        return {
            min: 6,
            max: 20,
            range: '6 - 20',
            unit: 'mcg/dL',
            desc: 'Morning adrenal stress marker tied to sleep and recovery.',
        }
    }
    if (marker.includes('hba1c')) {
        return {
            min: 4.5,
            max: 5.6,
            range: '4.5 - 5.6',
            unit: '%',
            desc: '90-day average blood glucose marker.',
        }
    }
    if (marker.includes('ldl')) {
        return {
            min: 40,
            max: 100,
            range: '< 100',
            unit: 'mg/dL',
            desc: 'Low-density lipoprotein cholesterol concentration.',
        }
    }
    if (marker.includes('ferritin') || marker.includes('iron')) {
        return {
            min: 30,
            max: 150,
            range: '30 - 150',
            unit: 'ng/mL',
            desc: 'Iron storage protein supporting oxygen transport and energy.',
        }
    }
    return {
        range: 'Custom',
        unit: '',
        desc: 'Logged lab marker tracked over time.',
    }
}

export function loadCustomReferenceRanges(): Record<string, CustomRangeOverride> {
    if (typeof window === 'undefined') return {}
    try {
        const raw = window.localStorage.getItem(LAB_RANGES_STORAGE_KEY)
        if (!raw) return {}
        const parsed: unknown = JSON.parse(raw)
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
        const clean: Record<string, CustomRangeOverride> = {}
        for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
            if (!v || typeof v !== 'object' || Array.isArray(v)) continue
            const rec = v as Record<string, unknown>
            const entry: CustomRangeOverride = {}
            if (typeof rec.min === 'number' && Number.isFinite(rec.min)) entry.min = rec.min
            if (typeof rec.max === 'number' && Number.isFinite(rec.max)) entry.max = rec.max
            if (typeof rec.unit === 'string' && rec.unit.trim()) entry.unit = rec.unit.trim()
            if (entry.min !== undefined || entry.max !== undefined || entry.unit !== undefined) {
                clean[normalizeMarkerKey(k)] = entry
            }
        }
        return clean
    } catch {
        return {}
    }
}

export function saveCustomReferenceRange(
    name: string,
    override: CustomRangeOverride
): Record<string, CustomRangeOverride> {
    const current = loadCustomReferenceRanges()
    const key = normalizeMarkerKey(name)
    if (!key) return current

    const nextEntry: CustomRangeOverride = {}
    if (typeof override.min === 'number' && Number.isFinite(override.min)) {
        nextEntry.min = override.min
    }
    if (typeof override.max === 'number' && Number.isFinite(override.max)) {
        nextEntry.max = override.max
    }
    if (typeof override.unit === 'string' && override.unit.trim()) {
        nextEntry.unit = override.unit.trim()
    }

    const updated = { ...current, [key]: nextEntry }
    if (typeof window !== 'undefined') {
        try {
            window.localStorage.setItem(LAB_RANGES_STORAGE_KEY, JSON.stringify(updated))
        } catch {
            // Ignore storage quota / privacy mode errors
        }
    }
    return updated
}

export function clearCustomReferenceRange(
    name: string
): Record<string, CustomRangeOverride> {
    const current = loadCustomReferenceRanges()
    const key = normalizeMarkerKey(name)
    if (!key || !(key in current)) return current
    const updated = { ...current }
    delete updated[key]
    if (typeof window !== 'undefined') {
        try {
            window.localStorage.setItem(LAB_RANGES_STORAGE_KEY, JSON.stringify(updated))
        } catch {
            // Ignore storage quota / privacy mode errors
        }
    }
    return updated
}

export function resolveReferenceRange(
    name: string,
    overrides?: Record<string, CustomRangeOverride>
): BiomarkerReferenceInfo & { isCustom: boolean } {
    const base = getDefaultReferenceRange(name)
    const custom = overrides?.[normalizeMarkerKey(name)]
    if (!custom) {
        return { ...base, isCustom: false }
    }

    const min = custom.min !== undefined ? custom.min : base.min
    const max = custom.max !== undefined ? custom.max : base.max
    const unit = custom.unit !== undefined ? custom.unit : base.unit

    let range = base.range
    if (min !== undefined && max !== undefined) {
        range = `${min} - ${max}`
    } else if (min !== undefined) {
        range = `>= ${min}`
    } else if (max !== undefined) {
        range = `<= ${max}`
    }

    return {
        ...base,
        min,
        max,
        unit,
        range,
        isCustom: true,
    }
}

export function evaluateMarkerStatus(
    name: string,
    value: number,
    overrides?: Record<string, CustomRangeOverride>
): BiomarkerEvaluation {
    const ref = resolveReferenceRange(name, overrides)
    if (!Number.isFinite(value)) {
        return { label: 'Logged', tone: 'neutral' }
    }
    if (ref.min !== undefined && value < ref.min) {
        return { label: 'Below Range', tone: 'warning' }
    }
    if (ref.max !== undefined && value > ref.max) {
        return { label: 'Above Range', tone: 'warning' }
    }
    if (ref.min === undefined && ref.max === undefined) {
        return { label: 'Logged', tone: 'neutral' }
    }
    return { label: 'In Range', tone: 'positive' }
}

export function checkImplausibleValue(
    name: string,
    value: number,
    overrides?: Record<string, CustomRangeOverride>
): {
    implausible: boolean
    reason?: string
    rangeText?: string
    expectedUnit?: string
} {
    if (!Number.isFinite(value)) return { implausible: false }
    const ref = resolveReferenceRange(name, overrides)

    if (ref.max !== undefined && value > 2 * ref.max) {
        return {
            implausible: true,
            reason: `more than twice the upper reference limit (${ref.max}${ref.unit ? ` ${ref.unit}` : ''})`,
            rangeText: `${ref.range}${ref.unit ? ` ${ref.unit}` : ''}`,
            expectedUnit: ref.unit,
        }
    }

    if (ref.min !== undefined && ref.min > 0 && value < 0.5 * ref.min) {
        return {
            implausible: true,
            reason: `less than half the lower reference limit (${ref.min}${ref.unit ? ` ${ref.unit}` : ''})`,
            rangeText: `${ref.range}${ref.unit ? ` ${ref.unit}` : ''}`,
            expectedUnit: ref.unit,
        }
    }

    return { implausible: false }
}
