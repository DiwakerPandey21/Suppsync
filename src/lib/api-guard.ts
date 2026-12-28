import crypto from 'node:crypto'

export const DEFAULT_ALLOWED_IMAGE_MIME_TYPES = [
    'image/png',
    'image/jpeg',
    'image/webp',
] as const

export const DEFAULT_MAX_IMAGE_BYTES = 5 * 1024 * 1024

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
}

export function checkRateLimit(
    key: string,
    opts: { maxRequests: number; windowMs: number }
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
    const now = Date.now()
    const windowMs = Math.max(1000, Math.floor(opts.windowMs))
    const maxRequests = Math.max(1, Math.floor(opts.maxRequests))

    checkCounter++
    if (checkCounter % 100 === 0 || rateLimitStore.size > 1000) {
        pruneRateLimitStore(now, windowMs)
    }

    const existing = rateLimitStore.get(key)
    const cutoff = now - windowMs
    const recent = existing ? existing.timestamps.filter((t) => t > cutoff) : []

    if (recent.length >= maxRequests) {
        const oldest = recent[0] ?? now
        const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000))
        rateLimitStore.set(key, { timestamps: recent, lastSeen: now })
        return {
            allowed: false,
            remaining: 0,
            retryAfterSeconds,
        }
    }

    recent.push(now)
    rateLimitStore.set(key, { timestamps: recent, lastSeen: now })

    return {
        allowed: true,
        remaining: Math.max(0, maxRequests - recent.length),
        retryAfterSeconds: 0,
    }
}

export function resetRateLimitStore(): void {
    rateLimitStore.clear()
    checkCounter = 0
}

export type ImageDataUrlValidationResult =
    | { ok: true; mimeType: string; base64: string; bytes: number }
    | { ok: false; status: number; error: string }

const DATA_URL_RE = /^data:([a-z0-9.+-]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i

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

    return {
        ok: true,
        mimeType,
        base64: cleanBase64,
        bytes,
    }
}

export function safeSecretEqual(provided: string | null | undefined, expected: string | undefined): boolean {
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
