'use server'

import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { resolveSafeOrigin } from '@/lib/api-guard'

export async function signInWithGoogle() {
    const supabase = await createClient()
    const headerList = await headers()
    const fallbackOrigin =
        process.env.NODE_ENV === 'development' ? 'http://localhost:3000' : 'https://suppsync.vercel.app'
    const origin = resolveSafeOrigin(headerList, fallbackOrigin)

    const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
            redirectTo: `${origin}/auth/callback`,
        },
    })

    if (error || !data.url) {
        redirect('/login?error=auth-failure')
    }

    redirect(data.url)
}
