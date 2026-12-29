import { NextResponse } from 'next/server'
// The client you created from the Server-Side Auth instructions
import { createClient } from '@/utils/supabase/server'
import { ensureUserProfile } from '@/lib/profile-helpers'
import { isTrustedHost } from '@/lib/api-guard'

function sanitizeNextPath(rawNext: string | null, origin: string): string {
    if (!rawNext || typeof rawNext !== 'string') {
        return '/dashboard'
    }

    const trimmed = rawNext.trim()
    if (
        !trimmed.startsWith('/') ||
        trimmed.startsWith('//') ||
        trimmed.startsWith('/\\') ||
        trimmed.startsWith('/@') ||
        trimmed.startsWith('/.') ||
        /[\r\n\0\\]/.test(trimmed)
    ) {
        return '/dashboard'
    }

    try {
        const parsed = new URL(trimmed, origin)
        if (parsed.origin !== origin || !parsed.pathname.startsWith('/') || parsed.pathname.startsWith('//')) {
            return '/dashboard'
        }
        return `${parsed.pathname}${parsed.search}${parsed.hash}`
    } catch {
        return '/dashboard'
    }
}

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url)
    const code = searchParams.get('code')
    // if "next" is in param, sanitize it so only same-origin relative paths are allowed
    const next = sanitizeNextPath(searchParams.get('next'), origin)

    if (code) {
        const supabase = await createClient()
        const { error } = await supabase.auth.exchangeCodeForSession(code)
        if (!error) {
            try {
                const {
                    data: { user },
                } = await supabase.auth.getUser()
                if (user) {
                    await ensureUserProfile(supabase, user)
                }
            } catch (profileErr) {
                console.error('Non-fatal ensureUserProfile error in auth callback:', profileErr)
            }

            const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim()
            const isLocalEnv = process.env.NODE_ENV === 'development'
            if (isLocalEnv) {
                return NextResponse.redirect(`${origin}${next}`)
            } else if (forwardedHost && isTrustedHost(forwardedHost, origin)) {
                return NextResponse.redirect(`https://${forwardedHost}${next}`)
            } else {
                return NextResponse.redirect(`${origin}${next}`)
            }
        }
    }

    // return the user to an error page with instructions
    return NextResponse.redirect(`${origin}/login?error=auth-failure`)
}
