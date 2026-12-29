import { NextResponse } from 'next/server'
import { extractCronSecret, safeSecretEqual } from '@/lib/api-guard'
import { runPushReminders } from '@/lib/push-reminders'

// GET /api/cron/reminders (prefer Authorization: Bearer <CRON_SECRET> over ?secret=)
// Invokes reminder dispatch directly in-process without relying on untrusted Host headers.
export async function GET(request: Request) {
    const expectedSecret = process.env.CRON_SECRET
    if (!expectedSecret) {
        return NextResponse.json(
            { error: 'Server configuration error: CRON_SECRET is not configured' },
            { status: 500 }
        )
    }

    const providedSecret = extractCronSecret(request)
    if (!safeSecretEqual(providedSecret, expectedSecret)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    try {
        const pushResult = await runPushReminders(null)
        if (!pushResult.ok) {
            return NextResponse.json({ error: pushResult.error }, { status: pushResult.status })
        }

        return NextResponse.json({
            cronRun: true,
            timestamp: new Date().toISOString(),
            pushResult: pushResult.body,
        })
    } catch (err) {
        console.error('Cron reminder error:', err)
        return NextResponse.json({ error: 'Cron execution failed' }, { status: 500 })
    }
}
