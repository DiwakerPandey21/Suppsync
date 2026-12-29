import { createClient as createAdminClient, type SupabaseClient } from '@supabase/supabase-js'
import webpush from 'web-push'

type ScheduleWithSupplement = {
    id: string
    user_id: string
    reminder_time: string | null
    time_of_day: string
    dosage_amount: number
    dosage_unit: string
    supplements: { name: string } | { name: string }[]
}

type PushSub = {
    user_id: string
    endpoint: string
    p256dh: string
    auth: string
    timezone: string
}

// Map time_of_day labels to approximate clock times (fallback if no reminder_time set)
export function getDefaultTime(timeOfDay: string): string {
    const normalized = timeOfDay.toLowerCase().trim().replace(/-/g, '_')
    const map: Record<string, string> = {
        morning: '08:00',
        afternoon: '13:00',
        evening: '18:00',
        night: '21:00',
        before_bed: '22:00',
        with_meals: '12:00',
        pre_workout: '16:00',
        intra_workout: '16:30',
        post_workout: '17:00',
        anytime: '09:00',
    }
    return map[normalized] || '09:00'
}

// Get the current time in a specific timezone as HH:MM
function getCurrentTimeInTz(tz: string): string {
    try {
        return new Date().toLocaleTimeString('en-GB', {
            timeZone: tz,
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
        })
    } catch {
        return new Date().toLocaleTimeString('en-GB', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
        })
    }
}

// Get the current local calendar date (YYYY-MM-DD) in a specific timezone
function getLocalDateInTz(tz: string): string {
    try {
        return new Date().toLocaleDateString('en-CA', { timeZone: tz })
    } catch {
        try {
            return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
        } catch {
            return new Date().toISOString().slice(0, 10)
        }
    }
}

function parseMinutes(hhmm: string): number | null {
    const [hStr, mStr] = hhmm.split(':')
    const h = Number(hStr)
    const m = Number(mStr)
    if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 24 || m < 0 || m >= 60) {
        return null
    }
    return (h % 24) * 60 + m
}

function minutesPast(scheduleTime: string, currentTime: string): number {
    const scheduleMins = parseMinutes(scheduleTime)
    const currentMins = parseMinutes(currentTime)
    if (scheduleMins === null || currentMins === null) return -1
    return (currentMins - scheduleMins + 1440) % 1440
}

function isWithinWindow(scheduleTime: string, currentTime: string, windowMinutes: number): boolean {
    const diff = minutesPast(scheduleTime, currentTime)
    return diff >= 0 && diff < windowMinutes
}

async function sendPush(
    supabaseAdmin: SupabaseClient,
    sub: PushSub,
    title: string,
    body: string,
    tag: string
) {
    const pushSubscription = {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.p256dh, auth: sub.auth },
    }

    try {
        await webpush.sendNotification(
            pushSubscription,
            JSON.stringify({
                title,
                body,
                tag,
                url: '/dashboard',
                vibrate: [200, 100, 200, 100, 200],
            })
        )
        return true
    } catch (err: unknown) {
        const pushErr = err as { statusCode?: number; message?: string }
        if (pushErr.statusCode === 410 || pushErr.statusCode === 404) {
            await supabaseAdmin.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
        }
        console.error('Push delivery failed:', pushErr.statusCode ?? 'unknown', pushErr.message || err)
        return false
    }
}

export type PushReminderRunResult =
    | { ok: true; status: 200; body: Record<string, unknown> }
    | { ok: false; status: 500; error: string }

export async function runPushReminders(scopedUserId: string | null): Promise<PushReminderRunResult> {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!supabaseUrl || !serviceRoleKey) {
        return {
            ok: false,
            status: 500,
            error: 'Server configuration error: push service credentials are required',
        }
    }

    const vapidPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
    const vapidPrivate = process.env.VAPID_PRIVATE_KEY
    if (!vapidPublic || !vapidPrivate) {
        return {
            ok: false,
            status: 500,
            error: 'Server configuration error: VAPID keys are not configured',
        }
    }

    const contactEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim()
    const vapidSubject = contactEmail ? `mailto:${contactEmail}` : 'mailto:noreply@suppsync.vercel.app'
    webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate)
    const supabaseAdmin = createAdminClient(supabaseUrl, serviceRoleKey)

    let schedQuery = supabaseAdmin
        .from('schedules')
        .select('id, user_id, reminder_time, time_of_day, dosage_amount, dosage_unit, supplements(name)')
        .eq('is_active', true)
    if (scopedUserId) {
        schedQuery = schedQuery.eq('user_id', scopedUserId)
    }
    const { data: schedules, error: schedErr } = await schedQuery

    if (schedErr || !schedules) {
        console.error('Failed to fetch schedules for push reminders:', schedErr?.message)
        return { ok: false, status: 500, error: 'Failed to fetch schedules' }
    }

    let subQuery = supabaseAdmin
        .from('push_subscriptions')
        .select('user_id, endpoint, p256dh, auth, timezone')
    if (scopedUserId) {
        subQuery = subQuery.eq('user_id', scopedUserId)
    }
    const { data: subscriptions, error: subErr } = await subQuery

    if (subErr || !subscriptions || subscriptions.length === 0) {
        if (subErr) console.error('Failed to fetch push subscriptions:', subErr.message)
        return { ok: true, status: 200, body: { message: 'No push subscriptions found', sent: 0 } }
    }

    const subsByUser = new Map<string, PushSub[]>()
    for (const sub of subscriptions) {
        if (!subsByUser.has(sub.user_id)) subsByUser.set(sub.user_id, [])
        subsByUser.get(sub.user_id)!.push(sub)
    }

    const userLocalDateMap = new Map<string, string>()
    const distinctDates = new Set<string>()
    for (const [uid, userSubs] of subsByUser.entries()) {
        const tz = userSubs[0]?.timezone || 'Asia/Kolkata'
        const localDate = getLocalDateInTz(tz)
        userLocalDateMap.set(uid, localDate)
        distinctDates.add(localDate)
    }

    const localDateList = Array.from(distinctDates)
    let logsQuery = supabaseAdmin
        .from('logs')
        .select('user_id, schedule_id, log_date, status')
    if (localDateList.length === 1) {
        logsQuery = logsQuery.eq('log_date', localDateList[0])
    } else if (localDateList.length > 1) {
        logsQuery = logsQuery.in('log_date', localDateList)
    }
    if (scopedUserId) {
        logsQuery = logsQuery.eq('user_id', scopedUserId)
    }
    const { data: todayLogs } = await logsQuery

    const takenSet = new Set(
        (todayLogs || [])
            .filter((l) => l.status === 'taken')
            .map((l) => `${l.user_id}:${l.log_date}:${l.schedule_id}`)
    )

    let sentCount = 0
    let nagCount = 0

    for (const sched of schedules as ScheduleWithSupplement[]) {
        const userSubs = subsByUser.get(sched.user_id)
        if (!userSubs || userSubs.length === 0) continue

        const tz = userSubs[0].timezone || 'Asia/Kolkata'
        const userTodayStr = userLocalDateMap.get(sched.user_id) ?? getLocalDateInTz(tz)
        if (takenSet.has(`${sched.user_id}:${userTodayStr}:${sched.id}`)) continue

        const currentTime = getCurrentTimeInTz(tz)
        const scheduleTime = sched.reminder_time || getDefaultTime(sched.time_of_day)

        const suppObj = Array.isArray(sched.supplements) ? sched.supplements[0] : sched.supplements
        const suppName = suppObj?.name || 'Supplement'

        if (isWithinWindow(scheduleTime, currentTime, 15)) {
            for (const sub of userSubs) {
                const sent = await sendPush(
                    supabaseAdmin,
                    sub,
                    `Time for ${suppName}`,
                    `Take ${sched.dosage_amount} ${sched.dosage_unit} of ${suppName} now.`,
                    `reminder-${sched.id}`
                )
                if (sent) sentCount++
            }
        }

        const mPast = minutesPast(scheduleTime, currentTime)
        if (mPast >= 30 && mPast < 45) {
            for (const sub of userSubs) {
                const sent = await sendPush(
                    supabaseAdmin,
                    sub,
                    `Reminder: ${suppName}`,
                    `It has been ${mPast} minutes since your scheduled dose.`,
                    `nag-${sched.id}`
                )
                if (sent) nagCount++
            }
        }

        if (mPast >= 60 && mPast < 75) {
            for (const sub of userSubs) {
                const sent = await sendPush(
                    supabaseAdmin,
                    sub,
                    `Final reminder: ${suppName}`,
                    `You still have ${suppName} scheduled for today.`,
                    `final-nag-${sched.id}`
                )
                if (sent) nagCount++
            }
        }
    }

    return {
        ok: true,
        status: 200,
        body: {
            success: true,
            sent: sentCount,
            nags: nagCount,
            totalSchedules: schedules.length,
            totalSubscriptions: subscriptions.length,
            timestamp: new Date().toISOString(),
        },
    }
}
