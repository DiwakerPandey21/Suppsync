import { NextResponse } from 'next/server'
import { extractCronSecret, safeSecretEqual } from '@/lib/api-guard'

// GET /api/cron/reminders?secret=xxx (or Authorization: Bearer xxx)
// This endpoint is meant to be called by an external cron service (cron-job.org, Vercel Cron)
// every 15 minutes. It triggers the push/send logic internally.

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
        const host = request.headers.get('host')
        const isLocal = host ? (host.startsWith('localhost') || host.startsWith('127.0.0.1')) : false
        const protocol = request.headers.get('x-forwarded-proto') || (isLocal ? 'http' : 'https')
        const baseUrl = host ? `${protocol}://${host}` : 'http://localhost:3000'

        const res = await fetch(`${baseUrl}/api/push/send`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${expectedSecret}`,
            },
        })

        if (!res.ok) {
            const errorText = await res.text()
            throw new Error(`Fetch to push/send failed: ${res.status} - ${errorText}`)
        }

        const result = await res.json()

        return NextResponse.json({
            cronRun: true,
            timestamp: new Date().toISOString(),
            pushResult: result,
        })
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        console.error('Cron reminder error:', err)
        return NextResponse.json({ error: 'Cron execution failed', details: message }, { status: 500 })
    }
}
