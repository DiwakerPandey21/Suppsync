export interface ProfileIdentityInput {
    display_name?: string | null
    username?: string | null
    bio?: string | null
    created_at?: string | null
}

export interface AuthUserIdentityInput {
    email?: string | null
    created_at?: string | null
    user_metadata?: Record<string, unknown> | null
}

export interface ResolvedProfileIdentity {
    displayName: string
    username: string
    bio: string
    memberSince: string
    hasCustomProfile: boolean
}

export function sanitizeHandle(raw: string): string {
    if (typeof raw !== 'string') return ''
    return raw
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9_]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 24)
}

function formatMemberSince(rawDate?: string | null): string {
    if (typeof rawDate !== 'string' || !rawDate.trim()) return '—'
    const parsed = new Date(rawDate)
    if (Number.isNaN(parsed.getTime())) return '—'
    return parsed.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

function getMetadataName(meta: Record<string, unknown> | null | undefined): string {
    if (!meta || typeof meta !== 'object') return ''
    const candidates = [meta.full_name, meta.name, meta.preferred_username]
    for (const candidate of candidates) {
        if (typeof candidate === 'string' && candidate.trim().length > 0) {
            return candidate.trim()
        }
    }
    return ''
}

export function resolveProfileIdentity(
    profile: ProfileIdentityInput | null | undefined,
    authUser: AuthUserIdentityInput | null | undefined
): ResolvedProfileIdentity {
    const email = typeof authUser?.email === 'string' ? authUser.email.trim() : ''
    const emailPrefix = email.includes('@') ? email.split('@')[0].trim() : ''
    const metaName = getMetadataName(authUser?.user_metadata)

    const profileDisplay =
        typeof profile?.display_name === 'string' ? profile.display_name.trim() : ''
    const profileUsername =
        typeof profile?.username === 'string' ? profile.username.trim() : ''
    const profileBio = typeof profile?.bio === 'string' ? profile.bio.trim() : ''

    const username =
        profileUsername || sanitizeHandle(emailPrefix || metaName || profileDisplay)
    const displayName =
        profileDisplay || metaName || emailPrefix || username || 'Account'
    const bio = profileBio || 'Tracking daily supplements and training consistency.'
    const memberSince = formatMemberSince(profile?.created_at || authUser?.created_at)
    const hasCustomProfile = Boolean(profileDisplay && profileUsername)

    return {
        displayName,
        username,
        bio,
        memberSince,
        hasCustomProfile,
    }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function ensureUserProfile(supabase: any, user: any): Promise<any> {
    if (!supabase || !user?.id) return null

    try {
        const { data: existing } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .maybeSingle()

        const identity = resolveProfileIdentity(existing, user)
        const needsDisplayName = !existing?.display_name || !String(existing.display_name).trim()
        const needsUsername = !existing?.username || !String(existing.username).trim()
        const fallbackUserHandle =
            identity.username ||
            `user_${String(user.id).replace(/[^a-z0-9]/gi, '').slice(0, 6).toLowerCase() || 'acct'}`

        let finalProfile = existing

        if (!existing || needsDisplayName || needsUsername) {
            const payload = {
                id: user.id,
                display_name: needsDisplayName ? identity.displayName : existing.display_name,
                username: needsUsername ? fallbackUserHandle : existing.username,
            }

            const { data: upserted, error: upsertError } = await supabase
                .from('profiles')
                .upsert(payload, { onConflict: 'id' })
                .select('*')
                .maybeSingle()

            if (upsertError) {
                const msg = `${upsertError.code || ''} ${upsertError.message || ''}`.toLowerCase()
                if (msg.includes('23505') || msg.includes('unique') || msg.includes('username')) {
                    const suffix = String(user.id)
                        .replace(/[^a-z0-9]/gi, '')
                        .slice(0, 6)
                        .toLowerCase() || 'user'
                    const baseHandle = sanitizeHandle(fallbackUserHandle) || 'user'
                    const fallbackHandle = `${baseHandle.slice(0, 17)}_${suffix}`

                    const { data: retried } = await supabase
                        .from('profiles')
                        .upsert(
                            {
                                id: user.id,
                                display_name: payload.display_name,
                                username: fallbackHandle,
                            },
                            { onConflict: 'id' }
                        )
                        .select('*')
                        .maybeSingle()

                    if (retried) finalProfile = retried
                }
            } else if (upserted) {
                finalProfile = upserted
            }
        }

        const resolvedFinal = resolveProfileIdentity(finalProfile, user)
        try {
            await supabase.from('leaderboard_cache').upsert(
                {
                    user_id: user.id,
                    display_name: resolvedFinal.displayName,
                    xp: Math.max(0, Math.floor(Number(finalProfile?.xp) || 0)),
                    streak: Math.max(0, Math.floor(Number(finalProfile?.current_streak) || 0)),
                },
                { onConflict: 'user_id' }
            )
        } catch {
            // Best-effort leaderboard cache sync
        }

        return finalProfile ?? {
            id: user.id,
            display_name: resolvedFinal.displayName,
            username: resolvedFinal.username,
            xp: 0,
            level: 1,
            current_streak: 0,
        }
    } catch {
        return null
    }
}
