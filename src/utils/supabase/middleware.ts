import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const PROTECTED_ROUTES = [
    '/dashboard',
    '/goals',
    '/workouts',
    '/routine',
    '/stack-builder',
    '/library',
    '/labs',
    '/insights',
    '/analytics',
    '/social',
    '/chat',
    '/profile',
    '/settings',
    '/watch',
]

function isProtectedRoute(pathname: string): boolean {
    return PROTECTED_ROUTES.some(
        (route) => pathname === route || pathname.startsWith(`${route}/`)
    )
}

function hasSupabaseAuthCookie(request: NextRequest): boolean {
    return request.cookies
        .getAll()
        .some((c) => /^sb-[a-z0-9-]+-auth-token(?:\.\d+)?$/i.test(c.name) && Boolean(c.value))
}

export async function updateSession(request: NextRequest) {
    // Fast-path: skip remote Supabase auth round-trip when no session cookie exists.
    if (!hasSupabaseAuthCookie(request)) {
        if (isProtectedRoute(request.nextUrl.pathname)) {
            const loginUrl = request.nextUrl.clone()
            loginUrl.pathname = '/login'
            loginUrl.search = ''
            loginUrl.searchParams.set(
                'redirectedFrom',
                `${request.nextUrl.pathname}${request.nextUrl.search}`
            )
            return NextResponse.redirect(loginUrl, 307)
        }
        return NextResponse.next({ request })
    }

    let supabaseResponse = NextResponse.next({
        request,
    })

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll()
                },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({ name, value }) =>
                        request.cookies.set(name, value)
                    )
                    supabaseResponse = NextResponse.next({
                        request,
                    })
                    cookiesToSet.forEach(({ name, value, options }) =>
                        supabaseResponse.cookies.set(name, value, options)
                    )
                },
            },
        }
    )

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user && isProtectedRoute(request.nextUrl.pathname)) {
        const loginUrl = request.nextUrl.clone()
        loginUrl.pathname = '/login'
        loginUrl.search = ''
        loginUrl.searchParams.set(
            'redirectedFrom',
            `${request.nextUrl.pathname}${request.nextUrl.search}`
        )
        return NextResponse.redirect(loginUrl, 307)
    }

    return supabaseResponse
}
