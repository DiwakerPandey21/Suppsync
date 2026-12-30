import crypto from 'node:crypto'

export const DEFAULT_ALLOWED_IMAGE_MIME_TYPES = [
    'image/png',
    'image/jpeg',
    'image/webp',
] as const

export const DEFAULT_MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const MAX_RATE_LIMIT_KEYS = 10_000

interface RateLimitEntry {
    timestamps: number[]
    lastSeen: number
}

const rateLimitStore = new Map<string, RateLimitEntry>()
let checkCounter = 0

function pruneRateLimitStore(now: number, maxWindowMs: number) {
    for (const [key, entry] of rateLimitStore.entries()) {
        if (now - entry.lastSeen > maxWindowMs) {
            rateLimitStore.delete(key)
        }
    }

    // Hard cap protects process memory if an attacker cycles random keys within a single window.
    if (rateLimitStore.size >= MAX_RATE_LIMIT_KEYS) {
        const overflow = rateLimitStore.size - MAX_RATE_LIMIT_KEYS + 1
        let evicted = 0
        for (const key of rateLimitStore.keys()) {
            rateLimitStore.delete(key)
            evicted++
            if (evicted >= overflow) break
        }
    }
}

export function checkRateLimit(
    key: string,
    opts: { maxRequests: number; windowMs: number }
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
    const now = Date.now()
    const windowMs = Math.max(1000, Math.floor(opts.windowMs))
    const maxRequests = Math.max(1, Math.floor(opts.maxRequests))

    checkCounter++
    if (
        checkCounter % 100 === 0 ||
        rateLimitStore.size >= MAX_RATE_LIMIT_KEYS ||
        rateLimitStore.size > 1000
    ) {
        pruneRateLimitStore(now, windowMs)
    }

    const existing = rateLimitStore.get(key)
    const cutoff = now - windowMs
    const recent = existing ? existing.timestamps.filter((t) => t > cutoff) : []

    if (recent.length >= maxRequests) {
        const oldest = recent[0] ?? now
        const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000))
        // Re-insert so Map iteration order tracks least-recently-seen entries.
        rateLimitStore.delete(key)
        rateLimitStore.set(key, { timestamps: recent, lastSeen: now })
        return {
            allowed: false,
            remaining: 0,
            retryAfterSeconds,
        }
    }

    recent.push(now)
    rateLimitStore.delete(key)
    rateLimitStore.set(key, { timestamps: recent, lastSeen: now })

    return {
        allowed: true,
        remaining: Math.max(0, maxRequests - recent.length),
        retryAfterSeconds: 0,
    }
}

export function getRateLimitStoreSize(): number {
    return rateLimitStore.size
}

export function resetRateLimitStore(): void {
    rateLimitStore.clear()
    checkCounter = 0
}

export type ImageDataUrlValidationResult =
    | { ok: true; mimeType: string; base64: string; bytes: number }
    | { ok: false; status: number; error: string }

const DATA_URL_RE = /^data:([a-z0-9.+-]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i

function matchesImageMagicBytes(mimeType: string, decoded: Buffer): boolean {
    if (mimeType === 'image/png') {
        return (
            decoded.length >= 8 &&
            decoded[0] === 0x89 &&
            decoded[1] === 0x50 &&
            decoded[2] === 0x4e &&
            decoded[3] === 0x47 &&
            decoded[4] === 0x0d &&
            decoded[5] === 0x0a &&
            decoded[6] === 0x1a &&
            decoded[7] === 0x0a
        )
    }

    if (mimeType === 'image/jpeg') {
        return (
            decoded.length >= 3 &&
            decoded[0] === 0xff &&
            decoded[1] === 0xd8 &&
            decoded[2] === 0xff
        )
    }

    if (mimeType === 'image/webp') {
        return (
            decoded.length >= 12 &&
            decoded.subarray(0, 4).toString('ascii') === 'RIFF' &&
            decoded.subarray(8, 12).toString('ascii') === 'WEBP'
        )
    }

    return true
}

export function validateImageDataUrl(
    dataUrl: string,
    opts?: { maxBytes?: number; allowedMimeTypes?: readonly string[] }
): ImageDataUrlValidationResult {
    if (typeof dataUrl !== 'string' || !dataUrl.trim()) {
        return { ok: false, status: 400, error: 'Image must be a non-empty base64 data URL.' }
    }

    const maxBytes = opts?.maxBytes ?? DEFAULT_MAX_IMAGE_BYTES
    const allowedMimeTypes = opts?.allowedMimeTypes ?? DEFAULT_ALLOWED_IMAGE_MIME_TYPES

    const trimmed = dataUrl.trim()
    const match = DATA_URL_RE.exec(trimmed)
    if (!match) {
        return {
            ok: false,
            status: 400,
            error: 'Invalid image format. Expected a base64 data URL (PNG, JPEG, or WebP).',
        }
    }

    const mimeType = match[1].toLowerCase()
    if (!allowedMimeTypes.includes(mimeType)) {
        return {
            ok: false,
            status: 400,
            error: `Unsupported image type "${mimeType}". Allowed types: ${allowedMimeTypes.join(', ')}.`,
        }
    }

    const cleanBase64 = match[2].replace(/\s+/g, '')
    if (
        cleanBase64.length === 0 ||
        cleanBase64.length % 4 !== 0 ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(cleanBase64)
    ) {
        return { ok: false, status: 400, error: 'Malformed base64 image payload.' }
    }

    const padding = cleanBase64.endsWith('==') ? 2 : cleanBase64.endsWith('=') ? 1 : 0
    const bytes = Math.floor((cleanBase64.length * 3) / 4) - padding

    if (bytes <= 0) {
        return { ok: false, status: 400, error: 'Image payload is empty.' }
    }

    if (bytes > maxBytes) {
        const maxMb = (maxBytes / (1024 * 1024)).toFixed(1)
        return {
            ok: false,
            status: 413,
            error: `Image size exceeds maximum allowed limit of ${maxMb} MB.`,
        }
    }

    // Verify file magic bytes from the leading slice to reject spoofed MIME payloads.
    const headerSlice = cleanBase64.slice(0, 24)
    const headerBytes = Buffer.from(headerSlice, 'base64')
    if (!matchesImageMagicBytes(mimeType, headerBytes)) {
        return {
            ok: false,
            status: 400,
            error: `Image content does not match declared type "${mimeType}".`,
        }
    }

    return {
        ok: true,
        mimeType,
        base64: cleanBase64,
        bytes,
    }
}

export function safeSecretEqual(
    provided: string | null | undefined,
    expected: string | undefined
): boolean {
    if (!expected || !provided) return false
    const a = Buffer.from(provided)
    const b = Buffer.from(expected)
    if (a.length !== b.length) return false
    return crypto.timingSafeEqual(a, b)
}

export function extractCronSecret(request: Request): string | null {
    const authHeader = request.headers.get('authorization')
    if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
        return authHeader.slice(7).trim()
    }
    try {
        const { searchParams } = new URL(request.url)
        return searchParams.get('secret')
    } catch {
        return null
    }
}

function normalizeHostCandidate(rawHost: string | null | undefined): string | null {
    if (!rawHost) return null
    const first = rawHost.split(',')[0]?.trim().toLowerCase()
    if (!first) return null
    // Allow hostname[:port] only — disallow schemes, paths, credentials, whitespace.
    if (!/^[a-z0-9.-]+(?::\d{1,5})?$/.test(first)) return null
    return first
}

function extractHostFromEnvUrl(raw: string | undefined): string | null {
    if (!raw) return null
    const trimmed = raw.trim()
    if (!trimmed) return null
    try {
        const parsed = new URL(trimmed.includes('://') ? trimmed : `https://${trimmed}`)
        return normalizeHostCandidate(parsed.host)
    } catch {
        return null
    }
}

export function isTrustedHost(
    rawHost: string | null | undefined,
    fallbackOrigin?: string
): boolean {
    const host = normalizeHostCandidate(rawHost)
    if (!host) return false

    const hostname = host.replace(/:\d+$/, '')
    const fallbackHostname = extractHostFromEnvUrl(fallbackOrigin)?.replace(/:\d+$/, '')
    if (
        (hostname === 'localhost' || hostname === '127.0.0.1') &&
        (process.env.NODE_ENV !== 'production' ||
            fallbackHostname === 'localhost' ||
            fallbackHostname === '127.0.0.1')
    ) {
        return true
    }

    const trustedHosts = new Set<string>(['suppsync.vercel.app'])
    for (const envHost of [
        extractHostFromEnvUrl(process.env.NEXT_PUBLIC_SITE_URL),
        extractHostFromEnvUrl(process.env.VERCEL_URL),
        extractHostFromEnvUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL),
        extractHostFromEnvUrl(fallbackOrigin),
    ]) {
        if (envHost) trustedHosts.add(envHost)
    }

    return trustedHosts.has(host)
}

export function resolveSafeOrigin(
    headerList: { get(name: string): string | null },
    fallbackOrigin: string
): string {
    const envOrigin = process.env.NEXT_PUBLIC_SITE_URL?.trim()
    if (envOrigin) {
        try {
            const parsed = new URL(envOrigin)
            if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
                return parsed.origin
            }
        } catch {
            // Fall through to header checks.
        }
    }

    const originHeader = headerList.get('origin')
    if (originHeader) {
        try {
            const parsed = new URL(originHeader)
            if (
                (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
                isTrustedHost(parsed.host, fallbackOrigin)
            ) {
                return parsed.origin
            }
        } catch {
            // Ignore malformed Origin header.
        }
    }

    const forwardedHost = normalizeHostCandidate(headerList.get('x-forwarded-host'))
    if (forwardedHost && isTrustedHost(forwardedHost, fallbackOrigin)) {
        const isLocal = forwardedHost.startsWith('localhost') || forwardedHost.startsWith('127.0.0.1')
        return `${isLocal ? 'http' : 'https'}://${forwardedHost}`
    }

    const host = normalizeHostCandidate(headerList.get('host'))
    if (host && isTrustedHost(host, fallbackOrigin)) {
        const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1')
        return `${isLocal ? 'http' : 'https'}://${host}`
    }

    return fallbackOrigin
}
