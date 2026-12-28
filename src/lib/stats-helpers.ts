export const XP_PER_LEVEL = 200

export interface LevelSummary {
    level: number
    xp: number
    xpInLevel: number
    xpPerLevel: number
    progressPct: number
    title: string
}

export interface DailyAdherencePoint {
    date: string
    percentage: number
    takenCount: number
}

export interface SyncUserStatsOptions {
    xp?: number
    streak?: number
    displayName?: string
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

export function getLocalDateString(date: Date = new Date()): string {
    const safe = Number.isNaN(date.getTime()) ? new Date() : date
    const year = safe.getFullYear()
    const month = String(safe.getMonth() + 1).padStart(2, '0')
    const day = String(safe.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

function parseLocalDate(dateStr?: string): Date {
    if (typeof dateStr === 'string') {
        const match = DATE_RE.exec(dateStr.trim())
        if (match) {
            const year = Number(match[1])
            const month = Number(match[2]) - 1
            const day = Number(match[3])
            const parsed = new Date(year, month, day)
            if (
                parsed.getFullYear() === year &&
                parsed.getMonth() === month &&
                parsed.getDate() === day
            ) {
                return parsed
            }
        }
    }
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

export function getLevelTitle(level: number): string {
    if (level <= 2) return 'Starter'
    if (level <= 5) return 'Consistent'
    if (level <= 10) return 'Dedicated'
    if (level <= 15) return 'Disciplined'
    if (level <= 20) return 'Veteran'
    return 'Elite'
}

export function computeLevelFromXp(xp: number): LevelSummary {
    const safeXp = typeof xp === 'number' && Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0
    const level = Math.floor(safeXp / XP_PER_LEVEL) + 1
    const xpInLevel = safeXp % XP_PER_LEVEL
    const progressPct = Math.min(100, Math.max(0, Math.round((xpInLevel / XP_PER_LEVEL) * 100)))

    return {
        level,
        xp: safeXp,
        xpInLevel,
        xpPerLevel: XP_PER_LEVEL,
        progressPct,
        title: getLevelTitle(level),
    }
}

export function computeCurrentStreak(takenDates: readonly string[], todayStr?: string): number {
    if (!Array.isArray(takenDates) || takenDates.length === 0) return 0

    const uniqueDates = new Set<string>()
    for (const raw of takenDates) {
        if (typeof raw === 'string') {
            const trimmed = raw.trim().slice(0, 10)
            if (DATE_RE.test(trimmed)) {
                uniqueDates.add(trimmed)
            }
        }
    }

    if (uniqueDates.size === 0) return 0

    const cursor = parseLocalDate(todayStr)
    const effectiveToday = getLocalDateString(cursor)

    if (!uniqueDates.has(effectiveToday)) {
        cursor.setDate(cursor.getDate() - 1)
    }

    let streak = 0
    for (let i = 0; i < 365; i++) {
        const key = getLocalDateString(cursor)
        if (uniqueDates.has(key)) {
            streak++
            cursor.setDate(cursor.getDate() - 1)
        } else {
            break
        }
    }

    return streak
}

export function computeDailyAdherenceMap(
    takenLogs: readonly { log_date: string }[],
    activeSchedulesCount: number,
    days: number,
    todayStr?: string
): DailyAdherencePoint[] {
    if (!Number.isFinite(days) || days < 1) return []
    const totalDays = Math.min(365, Math.floor(days))
    const safeSchedules =
        typeof activeSchedulesCount === 'number' && Number.isFinite(activeSchedulesCount)
            ? Math.max(0, Math.floor(activeSchedulesCount))
            : 0

    const countByDate = new Map<string, number>()
    if (Array.isArray(takenLogs)) {
        for (const row of takenLogs) {
            if (!row || typeof row.log_date !== 'string') continue
            const key = row.log_date.trim().slice(0, 10)
            if (!DATE_RE.test(key)) continue
            countByDate.set(key, (countByDate.get(key) ?? 0) + 1)
        }
    }

    const base = parseLocalDate(todayStr)
    const result: DailyAdherencePoint[] = []

    for (let offset = totalDays - 1; offset >= 0; offset--) {
        const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - offset)
        const dateKey = getLocalDateString(d)
        const takenCount = countByDate.get(dateKey) ?? 0
        const percentage =
            safeSchedules > 0
                ? Math.min(100, Math.round((takenCount / safeSchedules) * 100))
                : 0
        result.push({
            date: dateKey,
            percentage,
            takenCount,
        })
    }

    return result
}

export function computeWindowAdherencePct(
    takenLogs: readonly { log_date: string }[],
    activeSchedulesCount: number,
    days: number,
    todayStr?: string
): number | null {
    if (
        typeof activeSchedulesCount !== 'number' ||
        !Number.isFinite(activeSchedulesCount) ||
        activeSchedulesCount <= 0
    ) {
        return null
    }

    const daily = computeDailyAdherenceMap(takenLogs, activeSchedulesCount, days, todayStr)
    if (daily.length === 0) return null

    const sum = daily.reduce((acc, pt) => acc + pt.percentage, 0)
    return Math.round(sum / daily.length)
}

export async function syncUserStatsToProfileAndLeaderboard(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    supabase: any,
    userId: string,
    opts: SyncUserStatsOptions
): Promise<void> {
    if (!supabase || !userId) return

    try {
        const hasXp = typeof opts.xp === 'number' && Number.isFinite(opts.xp)
        const hasStreak = typeof opts.streak === 'number' && Number.isFinite(opts.streak)

        let existingProfile: {
            display_name?: string | null
            username?: string | null
            xp?: number | null
            current_streak?: number | null
        } | null = null

        try {
            const { data } = await supabase
                .from('profiles')
                .select('display_name, username, xp, current_streak')
                .eq('id', userId)
                .maybeSingle()
            existingProfile = data ?? null
        } catch {
            // Optional profile columns may not exist in older schemas
        }

        const effectiveXp = hasXp
            ? Math.max(0, Math.floor(opts.xp!))
            : Math.max(0, Math.floor(Number(existingProfile?.xp) || 0))
        const effectiveLevel = computeLevelFromXp(effectiveXp).level
        const effectiveStreak = hasStreak
            ? Math.max(0, Math.floor(opts.streak!))
            : Math.max(0, Math.floor(Number(existingProfile?.current_streak) || 0))

        const profilePatch: Record<string, unknown> = {}
        if (hasXp) {
            profilePatch.xp = effectiveXp
            profilePatch.level = effectiveLevel
        }
        if (hasStreak) {
            profilePatch.current_streak = effectiveStreak
        }

        if (Object.keys(profilePatch).length > 0) {
            const { error: updateErr } = await supabase
                .from('profiles')
                .update(profilePatch)
                .eq('id', userId)

            if (updateErr) {
                // Retry individual subsets in case an optional column is missing
                if (hasXp) {
                    await supabase
                        .from('profiles')
                        .update({ xp: effectiveXp, level: effectiveLevel })
                        .eq('id', userId)
                }
                if (hasStreak) {
                    await supabase
                        .from('profiles')
                        .update({ current_streak: effectiveStreak })
                        .eq('id', userId)
                }
            }
        }

        const resolvedDisplayName =
            (typeof opts.displayName === 'string' && opts.displayName.trim()) ||
            (typeof existingProfile?.display_name === 'string' &&
                existingProfile.display_name.trim()) ||
            (typeof existingProfile?.username === 'string' &&
                existingProfile.username.trim()) ||
            'SuppSync Member'

        await supabase.from('leaderboard_cache').upsert(
            {
                user_id: userId,
                display_name: resolvedDisplayName,
                xp: effectiveXp,
                streak: effectiveStreak,
            },
            { onConflict: 'user_id' }
        )
    } catch {
        // Best-effort non-throwing sync
    }
}
