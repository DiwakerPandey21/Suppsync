import { NextResponse } from 'next/server'
import { createClient as createAdminClient, type SupabaseClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/utils/supabase/server'
import webpush from 'web-push'
import { checkRateLimit, extractCronSecret, safeSecretEqual } from '@/lib/api-guard'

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
function getDefaultTime(timeOfDay: string): string {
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
        const now = new Date()
        return now.toLocaleTimeString('en-GB', {
            timeZone: tz,
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
        })
    } catch {
        const now = new Date()
        return now.toLocaleTimeString('en-GB', {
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
        console.error('Push failed for', sub.endpoint, pushErr.message || err)
        return false
    }
}

export async function POST(request: Request) {
    try {
        // 1. Fail closed if server secrets/keys are missing
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
        const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
        if (!supabaseUrl || !serviceRoleKey) {
            return NextResponse.json(
                { error: 'Server configuration error: SUPABASE_SERVICE_ROLE_KEY is required' },
                { status: 500 }
            )
        }

        const vapidPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
        const vapidPrivate = process.env.VAPID_PRIVATE_KEY
        if (!vapidPublic || !vapidPrivate) {
            return NextResponse.json(
                { error: 'Server configuration error: VAPID keys are not configured' },
                { status: 500 }
            )
        }

        // 2. Authorize via valid CRON_SECRET OR authenticated user session
        const expectedCronSecret = process.env.CRON_SECRET
        const providedSecret = extractCronSecret(request)
        const isCronAuthorized = Boolean(
            expectedCronSecret && safeSecretEqual(providedSecret, expectedCronSecret)
        )

        let scopedUserId: string | null = null
        if (!isCronAuthorized) {
            const supabase = await createServerClient()
            const {
                data: { user },
                error: authError,
            } = await supabase.auth.getUser()
            if (authError || !user) {
                return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
            }

            const rate = checkRateLimit(`push-send:${user.id}`, {
                maxRequests: 10,
                windowMs: 60_000,
            })
            if (!rate.allowed) {
                return NextResponse.json(
                    { error: 'Too many push notification requests. Please wait a moment.' },
                    {
                        status: 429,
                        headers: { 'Retry-After': String(rate.retryAfterSeconds) },
                    }
                )
            }

            scopedUserId = user.id
        }

        webpush.setVapidDetails('mailto:suppsync@suppsync.app', vapidPublic, vapidPrivate)
        const supabaseAdmin = createAdminClient(supabaseUrl, serviceRoleKey)

        // 3. Fetch active schedules (scoped to user if user-triggered)
        let schedQuery = supabaseAdmin
            .from('schedules')
            .select('id, user_id, reminder_time, time_of_day, dosage_amount, dosage_unit, supplements(name)')
            .eq('is_active', true)
        if (scopedUserId) {
            schedQuery = schedQuery.eq('user_id', scopedUserId)
        }
        const { data: schedules, error: schedErr } = await schedQuery

        if (schedErr || !schedules) {
            return NextResponse.json(
                { error: 'Failed to fetch schedules', details: schedErr?.message },
                { status: 500 }
            )
        }

        // 4. Fetch push subscriptions (scoped to user if user-triggered)
        let subQuery = supabaseAdmin
            .from('push_subscriptions')
            .select('user_id, endpoint, p256dh, auth, timezone')
        if (scopedUserId) {
            subQuery = subQuery.eq('user_id', scopedUserId)
        }
        const { data: subscriptions, error: subErr } = await subQuery

        if (subErr || !subscriptions || subscriptions.length === 0) {
            return NextResponse.json({ message: 'No push subscriptions found', sent: 0 })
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

        // 5. Fetch today's logs covering each user's local calendar date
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

        return NextResponse.json({
            success: true,
            sent: sentCount,
            nags: nagCount,
            totalSchedules: schedules.length,
            totalSubscriptions: subscriptions.length,
            timestamp: new Date().toISOString(),
        })
    } catch (err) {
        console.error('Push send error:', err)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
