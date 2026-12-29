// @ts-expect-error Node native TypeScript test runner requires explicit .ts extension
import { classifyTimeSlot } from './schedule-helpers.ts'
// @ts-expect-error Node native TypeScript test runner requires explicit .ts extension
import { computeWindowAdherencePct } from './stats-helpers.ts'

export const DEFAULT_SUPPLEMENT_COLOR = '#3cc4b4'

export const HAVEN_SUPPLEMENT_COLORS = [
    '#3cc4b4',
    '#7ee8d0',
    '#e3fbb0',
    '#8ef0d6',
    '#9fb8ad',
    '#d8d2c6',
] as const

/** @deprecated Alias kept for Wave 1 build compatibility; use HAVEN_SUPPLEMENT_COLORS. */
export const VEXA_SUPPLEMENT_COLORS = HAVEN_SUPPLEMENT_COLORS

export const LIBRARY_GOALS = ['All', 'Sleep', 'Recovery', 'Focus', 'Stress', 'Longevity'] as const
export type LibraryGoalFilter = (typeof LIBRARY_GOALS)[number]

export type Supplement = {
    id: string
    name: string
    brand: string
    category: string
    color_hex: string
    form: string
    notes?: string
    reorder_url?: string
}

export type Schedule = {
    id: string
    supplement_id: string
    time_of_day: string
    dosage_unit: string
    dosage_amount: number
    is_active: boolean
    trigger_type?: string | null
    offset_mins?: number | null
    supplements: Supplement
}

export type InventoryItem = {
    id: string
    supplement_id: string
    amount_remaining: number
    total_capacity: number
    unit: string
    low_stock_threshold: number
    expiry_date?: string
    supplements: Supplement
}

export type StackSnapshotItem = {
    name: string
    amount: string
    frequency: string
    time: string
}

export type StackVersion = {
    id: string
    version_name: string
    is_active: boolean
    created_at: string
    stack_snapshot_json: {
        supplements: StackSnapshotItem[]
    }
}

export type LogRow = {
    status: string | null
    log_date?: string | null
}

export type ScoreRow = {
    energy_score: number | string | null
    focus_score: number | string | null
    sleep_score: number | string | null
}

export type ComplianceAlert = {
    title: string
    body: string
    tone: 'amber' | 'glacier'
}

export type LibraryStatsSummary = {
    activeSchedulesCount: number
    adherencePct: number | null
    avgEnergy: number | null
    avgFocus: number | null
    avgSleep: number | null
    inventoryCapacityPct: number | null
    lowStockCount: number
}

export type TimelineSlots = {
    Morning: Schedule[]
    Afternoon: Schedule[]
    Evening: Schedule[]
    Night: Schedule[]
}

function isPlainObject(value: unknown): boolean {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function toSafeString(value: unknown, fallback = ''): string {
    if (typeof value === 'string') return value
    if (typeof value === 'number' && Number.isFinite(value)) return String(value)
    return fallback
}

function safeNonEmptyString(value: unknown, fallback: string): string {
    if (typeof value === 'string') {
        const trimmed = value.trim()
        if (trimmed.length > 0) return trimmed
    }
    return fallback
}

function safeFiniteNumber(value: unknown, fallback: number): number {
    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : fallback
    }
    if (typeof value === 'string' && value.trim() !== '') {
        const parsed = Number(value)
        return Number.isFinite(parsed) ? parsed : fallback
    }
    return fallback
}

export function isSafeHttpUrl(url: unknown): boolean {
    if (typeof url !== 'string') return false
    const trimmed = url.trim()
    if (!trimmed) return false
    try {
        const parsed = new URL(trimmed)
        return parsed.protocol === 'http:' || parsed.protocol === 'https:'
    } catch {
        return false
    }
}

export function safeColorHex(value: unknown, fallback: string = DEFAULT_SUPPLEMENT_COLOR): string {
    if (typeof value === 'string') {
        const trimmed = value.trim()
        if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed)) {
            return trimmed
        }
    }
    return fallback
}

export function safeResearchHref(name: unknown): string {
    const label = safeNonEmptyString(name, 'supplement')
    return `/research/${encodeURIComponent(label)}`
}

export function normalizeSupplement(raw: unknown): Supplement | null {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
    const rec = raw as Record<string, unknown>

    const id = typeof rec.id === 'string' ? rec.id : rec.id != null ? String(rec.id) : ''
    const reorderUrl =
        typeof rec.reorder_url === 'string' && isSafeHttpUrl(rec.reorder_url)
            ? rec.reorder_url.trim()
            : undefined
    const notes = typeof rec.notes === 'string' && rec.notes.trim() ? rec.notes.trim() : undefined

    return {
        id,
        name: safeNonEmptyString(rec.name, 'Unnamed Supplement'),
        brand: typeof rec.brand === 'string' ? rec.brand.trim() : '',
        category: safeNonEmptyString(rec.category, 'General'),
        color_hex: safeColorHex(rec.color_hex, DEFAULT_SUPPLEMENT_COLOR),
        form: safeNonEmptyString(rec.form, 'Supplement'),
        ...(notes !== undefined ? { notes } : {}),
        ...(reorderUrl !== undefined ? { reorder_url: reorderUrl } : {}),
    }
}

export function normalizeSupplements(rows: unknown): Supplement[] {
    if (!Array.isArray(rows)) return []
    const out: Supplement[] = []
    for (const row of rows) {
        const normalized = normalizeSupplement(row)
        if (normalized) out.push(normalized)
    }
    return out
}

export function unwrapJoinedSupplement(joined: unknown): Supplement | null {
    const candidate = Array.isArray(joined) ? joined[0] : joined
    return normalizeSupplement(candidate)
}

export function normalizeSchedules(rows: unknown): Schedule[] {
    if (!Array.isArray(rows)) return []
    const out: Schedule[] = []
    for (const row of rows) {
        if (!row || typeof row !== 'object' || Array.isArray(row)) continue
        const rec = row as Record<string, unknown>
        const sup = unwrapJoinedSupplement(rec.supplements)
        if (!sup) continue

        const id = typeof rec.id === 'string' ? rec.id : rec.id != null ? String(rec.id) : ''
        out.push({
            id,
            supplement_id: safeNonEmptyString(rec.supplement_id, sup.id),
            time_of_day: safeNonEmptyString(rec.time_of_day, 'morning'),
            dosage_unit: safeNonEmptyString(rec.dosage_unit, 'serving'),
            dosage_amount: Math.max(0, safeFiniteNumber(rec.dosage_amount, 1)),
            is_active: typeof rec.is_active === 'boolean' ? rec.is_active : true,
            ...(typeof rec.trigger_type === 'string' && rec.trigger_type.trim()
                ? { trigger_type: rec.trigger_type.trim() }
                : {}),
            ...(typeof rec.offset_mins === 'number' && Number.isFinite(rec.offset_mins)
                ? { offset_mins: rec.offset_mins }
                : {}),
            supplements: sup,
        })
    }
    return out
}

export function normalizeInventory(rows: unknown): InventoryItem[] {
    if (!Array.isArray(rows)) return []
    const out: InventoryItem[] = []
    for (const row of rows) {
        if (!row || typeof row !== 'object' || Array.isArray(row)) continue
        const rec = row as Record<string, unknown>
        const sup = unwrapJoinedSupplement(rec.supplements)
        if (!sup) continue

        const id = typeof rec.id === 'string' ? rec.id : rec.id != null ? String(rec.id) : ''
        const expiryDate =
            typeof rec.expiry_date === 'string' && rec.expiry_date.trim()
                ? rec.expiry_date.trim()
                : undefined

        out.push({
            id,
            supplement_id: safeNonEmptyString(rec.supplement_id, sup.id),
            amount_remaining: Math.max(0, safeFiniteNumber(rec.amount_remaining, 0)),
            total_capacity: Math.max(0, safeFiniteNumber(rec.total_capacity, 0)),
            unit: safeNonEmptyString(rec.unit, 'servings'),
            low_stock_threshold: Math.max(0, safeFiniteNumber(rec.low_stock_threshold, 5)),
            ...(expiryDate !== undefined ? { expiry_date: expiryDate } : {}),
            supplements: sup,
        })
    }
    return out
}

function normalizeSnapshotJson(raw: unknown): { supplements: StackSnapshotItem[] } {
    let parsed: unknown = raw
    if (typeof raw === 'string') {
        try {
            parsed = JSON.parse(raw)
        } catch {
            return { supplements: [] }
        }
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { supplements: [] }
    }
    const items = (parsed as Record<string, unknown>).supplements
    if (!Array.isArray(items)) {
        return { supplements: [] }
    }
    const normalizedItems: StackSnapshotItem[] = []
    for (const item of items) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue
        const rec = item as Record<string, unknown>
        normalizedItems.push({
            name: safeNonEmptyString(rec.name, 'Unnamed Supplement'),
            amount: safeNonEmptyString(rec.amount, '1 serving'),
            frequency: safeNonEmptyString(rec.frequency, 'Daily'),
            time: safeNonEmptyString(rec.time, 'morning'),
        })
    }
    return { supplements: normalizedItems }
}

export function normalizeStackVersions(rows: unknown): StackVersion[] {
    if (!Array.isArray(rows)) return []
    const out: StackVersion[] = []
    for (const row of rows) {
        if (!row || typeof row !== 'object' || Array.isArray(row)) continue
        const rec = row as Record<string, unknown>
        const id = typeof rec.id === 'string' ? rec.id : rec.id != null ? String(rec.id) : ''
        out.push({
            id,
            version_name: safeNonEmptyString(rec.version_name, 'Untitled Snapshot'),
            is_active: Boolean(rec.is_active),
            created_at: typeof rec.created_at === 'string' ? rec.created_at : '',
            stack_snapshot_json: normalizeSnapshotJson(rec.stack_snapshot_json),
        })
    }
    return out
}

export function formatStackVersionDate(createdAt: unknown): string {
    if (typeof createdAt !== 'string' || !createdAt.trim()) return 'Unknown date'
    const parsed = new Date(createdAt)
    if (Number.isNaN(parsed.getTime())) return 'Unknown date'
    return parsed.toLocaleDateString()
}

export function filterSupplements(
    supplements: readonly Supplement[],
    query: string,
    activeGoal: LibraryGoalFilter = 'All'
): Supplement[] {
    if (!Array.isArray(supplements)) return []
    const normalizedQuery = toSafeString(query, '').trim().toLowerCase()

    return supplements.filter((sup) => {
        if (!isPlainObject(sup)) return false
        const name = toSafeString(sup.name, '').toLowerCase()
        const brand = toSafeString(sup.brand, '').toLowerCase()
        const cat = toSafeString(sup.category, '').toLowerCase()

        const matchesSearch =
            normalizedQuery === '' ||
            name.includes(normalizedQuery) ||
            brand.includes(normalizedQuery) ||
            cat.includes(normalizedQuery)

        const matchesGoal =
            activeGoal === 'All' ||
            (activeGoal === 'Sleep' && cat.includes('sleep')) ||
            (activeGoal === 'Recovery' && (cat.includes('recovery') || cat.includes('amino'))) ||
            (activeGoal === 'Focus' && (cat.includes('nootropic') || cat.includes('cognitive'))) ||
            (activeGoal === 'Stress' && cat.includes('adaptogen')) ||
            (activeGoal === 'Longevity' && (cat.includes('vitamin') || cat.includes('antioxidant')))

        return matchesSearch && matchesGoal
    })
}

export function computeRecentSubjectiveAverage(
    scores: readonly ScoreRow[] | null | undefined,
    key: keyof ScoreRow
): number | null {
    if (!Array.isArray(scores) || scores.length === 0) return null
    const values: number[] = []
    for (const row of scores) {
        if (!isPlainObject(row)) continue
        const raw = row[key]
        const numeric =
            typeof raw === 'number'
                ? raw
                : typeof raw === 'string' && raw.trim() !== ''
                  ? Number(raw)
                  : NaN
        if (Number.isFinite(numeric) && numeric > 0) {
            values.push(numeric)
        }
    }
    if (values.length === 0) return null
    return values.reduce((sum, val) => sum + val, 0) / values.length
}

export function computeLibraryStats({
    schedules,
    inventory,
    recentLogs,
    recentScores,
    activeSchedulesCount: activeSchedulesCountOverride,
    windowDays,
    todayStr,
}: {
    schedules: readonly Schedule[]
    inventory: readonly InventoryItem[]
    recentLogs: readonly LogRow[]
    recentScores: readonly ScoreRow[]
    activeSchedulesCount?: number
    windowDays?: number
    todayStr?: string
}): LibraryStatsSummary {
    const safeSchedules = Array.isArray(schedules) ? schedules.filter((s): s is Schedule => isPlainObject(s)) : []
    const safeInventory = Array.isArray(inventory) ? inventory.filter((i): i is InventoryItem => isPlainObject(i)) : []
    const safeLogs = Array.isArray(recentLogs) ? recentLogs.filter((l): l is LogRow => isPlainObject(l)) : []
    const safeScores = Array.isArray(recentScores) ? recentScores.filter((s): s is ScoreRow => isPlainObject(s)) : []

    const computedActiveCount = safeSchedules.filter((s) => Boolean(s.is_active)).length
    const activeSchedulesCount =
        typeof activeSchedulesCountOverride === 'number' && Number.isFinite(activeSchedulesCountOverride)
            ? Math.max(0, Math.floor(activeSchedulesCountOverride))
            : computedActiveCount

    let adherencePct: number | null
    if (typeof windowDays === 'number' && Number.isFinite(windowDays) && windowDays > 0) {
        const takenLogsWithDate = safeLogs
            .filter(
                (l): l is LogRow & { log_date: string } =>
                    l.status === 'taken' && typeof l.log_date === 'string' && l.log_date.trim().length > 0
            )
            .map((l) => ({ log_date: l.log_date }))
        adherencePct = computeWindowAdherencePct(
            takenLogsWithDate,
            activeSchedulesCount,
            windowDays,
            todayStr
        )
    } else {
        const totalLogs = safeLogs.length
        const takenLogs = safeLogs.filter((l) => l.status === 'taken').length
        adherencePct = totalLogs > 0 ? Math.round((takenLogs / totalLogs) * 100) : null
    }

    const avgEnergy = computeRecentSubjectiveAverage(safeScores, 'energy_score')
    const avgFocus = computeRecentSubjectiveAverage(safeScores, 'focus_score')
    const avgSleep = computeRecentSubjectiveAverage(safeScores, 'sleep_score')

    const totalRemaining = safeInventory.reduce(
        (acc, item) => acc + Math.max(0, safeFiniteNumber(item.amount_remaining, 0)),
        0
    )
    const totalCapacity = safeInventory.reduce(
        (acc, item) => acc + Math.max(0, safeFiniteNumber(item.total_capacity, 0)),
        0
    )
    const inventoryCapacityPct =
        totalCapacity > 0 ? Math.min(100, Math.round((totalRemaining / totalCapacity) * 100)) : null

    const lowStockCount = safeInventory.filter((item) => {
        const remaining = safeFiniteNumber(item.amount_remaining, 0)
        const threshold = safeFiniteNumber(item.low_stock_threshold, 5)
        return remaining <= threshold
    }).length

    return {
        activeSchedulesCount,
        adherencePct,
        avgEnergy,
        avgFocus,
        avgSleep,
        inventoryCapacityPct,
        lowStockCount,
    }
}

export function computeComplianceAlerts({
    inventory,
    schedules,
    supplements,
}: {
    inventory: readonly InventoryItem[]
    schedules: readonly Schedule[]
    supplements: readonly Supplement[]
}): ComplianceAlert[] {
    const alerts: ComplianceAlert[] = []
    const safeInventory = Array.isArray(inventory) ? inventory : []
    const safeSchedules = Array.isArray(schedules) ? schedules : []
    const safeSupplements = Array.isArray(supplements) ? supplements : []

    for (const item of safeInventory) {
        if (!item?.supplements) continue
        const remaining = safeFiniteNumber(item.amount_remaining, 0)
        const threshold = safeFiniteNumber(item.low_stock_threshold, 5)
        if (remaining <= threshold) {
            const name = safeNonEmptyString(item.supplements.name, 'Unnamed Supplement')
            const unit = safeNonEmptyString(item.unit, 'servings')
            alerts.push({
                title: `Low Stock: ${name}`,
                body: `Only ${remaining} ${unit} remaining.`,
                tone: 'amber',
            })
        }
    }

    const scheduledIds = new Set(safeSchedules.map((s) => s?.supplement_id).filter(Boolean))
    safeSupplements
        .filter((s) => s && !scheduledIds.has(s.id))
        .slice(0, 3)
        .forEach((supp) => {
            const name = safeNonEmptyString(supp.name, 'Unnamed Supplement')
            alerts.push({
                title: `Unscheduled: ${name}`,
                body: 'Add a daily schedule so it appears on your checklist.',
                tone: 'glacier',
            })
        })

    return alerts
}

export function buildTimelineSlots(schedules: readonly Schedule[]): TimelineSlots {
    const groups: TimelineSlots = {
        Morning: [],
        Afternoon: [],
        Evening: [],
        Night: [],
    }

    if (!Array.isArray(schedules)) return groups

    for (const s of schedules) {
        if (!isPlainObject(s) || !isPlainObject(s.supplements)) continue
        if (s.is_active === false) continue

        const slot = classifyTimeSlot({
            time_of_day: typeof s.time_of_day === 'string' ? s.time_of_day : undefined,
            trigger_type: typeof s.trigger_type === 'string' ? s.trigger_type : undefined,
            offset_mins: typeof s.offset_mins === 'number' ? s.offset_mins : undefined,
        })
        groups[slot].push(s)
    }

    return groups
}
