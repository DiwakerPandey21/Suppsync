import { NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/utils/supabase/server'
import { checkRateLimit, extractCronSecret, safeSecretEqual } from '@/lib/api-guard'
import { runPushReminders } from '@/lib/push-reminders'

export async function POST(request: Request) {
    try {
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

        const result = await runPushReminders(scopedUserId)
        if (!result.ok) {
            return NextResponse.json({ error: result.error }, { status: result.status })
        }

        return NextResponse.json(result.body, { status: result.status })
    } catch (err) {
        console.error('Push send error:', err)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
