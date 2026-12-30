export const GEMINI_CANDIDATE_MODELS = [
    'gemini-3.5-flash-lite',
    'gemini-3.8-flash',
    'gemini-flash-latest',
] as const

export type GeminiChatRole = 'user' | 'model'

export interface GeminiChatContent {
    role: GeminiChatRole
    parts: Array<{ text: string }>
}

export interface GeminiChatInputMessage {
    role: string
    content: string
}

export interface ClassifiedGeminiError {
    status: number
    code: 'AI_CONFIG_ERROR' | 'AI_RATE_LIMITED' | 'AI_UPSTREAM_ERROR'
    message: string
}

export interface OutboundChatMessageInput {
    id?: string
    role: 'user' | 'assistant'
    content: string
    timestamp?: string
    isError?: boolean
}

export function getGeminiCandidateModels(): string[] {
    const custom =
        typeof process !== 'undefined' && process.env
            ? process.env.GEMINI_MODEL?.trim()
            : undefined
    const models: string[] = []
    if (custom) {
        models.push(custom)
    }
    for (const model of GEMINI_CANDIDATE_MODELS) {
        if (!models.includes(model)) {
            models.push(model)
        }
    }
    return models
}

/**
 * Normalizes a chat transcript into strictly alternating Gemini `user` / `model`
 * turns: strips leading assistant/model turns, skips empty turns, and merges
 * consecutive same-role turns so Gemini `startChat({ history })` never rejects
 * turn ordering.
 */
export function normalizeGeminiChatHistory(
    messages: readonly GeminiChatInputMessage[]
): GeminiChatContent[] {
    if (!Array.isArray(messages) || messages.length === 0) return []

    const collapsed: GeminiChatContent[] = []
    for (const raw of messages) {
        if (!raw || typeof raw.content !== 'string') continue
        const text = raw.content.trim()
        if (!text) continue

        const role: GeminiChatRole = raw.role === 'user' ? 'user' : 'model'
        if (collapsed.length === 0 && role !== 'user') {
            continue
        }

        const prev = collapsed[collapsed.length - 1]
        if (prev && prev.role === role) {
            prev.parts[0].text = `${prev.parts[0].text}\n\n${text}`
        } else {
            collapsed.push({
                role,
                parts: [{ text }],
            })
        }
    }

    return collapsed
}

export function toFiniteScoreOrNull(value: unknown): number | null {
    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : null
    }
    if (typeof value === 'string') {
        const trimmed = value.trim()
        if (!trimmed) return null
        const parsed = Number(trimmed)
        return Number.isFinite(parsed) ? parsed : null
    }
    return null
}

/**
 * Filters out error/empty bubbles, enforces the server `.max(30)` window,
 * and ensures the outbound transcript starts with a `user` turn.
 */
export function prepareOutboundChatMessages(
    messages: readonly OutboundChatMessageInput[],
    maxMessages = 30
): Array<{ id?: string; role: 'user' | 'assistant'; content: string; timestamp?: string }> {
    const clean = messages
        .filter((m) => !m.isError && typeof m.content === 'string' && m.content.trim().length > 0)
        .map((m) => ({
            ...(m.id !== undefined ? { id: m.id } : {}),
            role: m.role,
            content: m.content.trim(),
            ...(m.timestamp !== undefined ? { timestamp: m.timestamp } : {}),
        }))

    const sliced = clean.slice(-Math.max(1, maxMessages))
    while (sliced.length > 0 && sliced[0].role !== 'user') {
        sliced.shift()
    }
    return sliced
}

export interface StackCoachMessageItem {
    sender: 'user' | 'ai'
    text: string
    isError?: boolean
}

export interface StackCoachScoreInput {
    energy_score?: number | string | null
    focus_score?: number | string | null
    sleep_score?: number | string | null
}

export function buildStackCoachPayload(params: {
    chatMessages: readonly StackCoachMessageItem[]
    userText: string
    supplements: readonly { name?: string | null }[]
    recentScores: readonly StackCoachScoreInput[]
}) {
    const prior = params.chatMessages
        .filter((_, idx) => idx !== 0)
        .map((m) => ({
            role: (m.sender === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
            content: m.text,
            isError: m.isError,
        }))

    const messages = prepareOutboundChatMessages(
        [...prior, { role: 'user', content: params.userText }],
        30
    )

    return {
        messages,
        context: {
            supplements: params.supplements.slice(0, 50).map((s) => ({
                name: typeof s.name === 'string' ? s.name.slice(0, 120) : null,
            })),
            recentScores: params.recentScores.slice(0, 1).map((row) => ({
                energy_score: toFiniteScoreOrNull(row?.energy_score),
                focus_score: toFiniteScoreOrNull(row?.focus_score),
                sleep_score: toFiniteScoreOrNull(row?.sleep_score),
            })),
        },
    }
}

export function buildChatPagePayload(params: {
    messages: readonly OutboundChatMessageInput[]
    userMessage: OutboundChatMessageInput
    stack: readonly string[]
    scores: readonly StackCoachScoreInput[]
    biomarkers: readonly { name?: string | null; value?: number | string | null; unit?: string | null }[]
    goals: readonly { title?: string | null }[]
    genotypes: readonly { marker_name?: string | null; status?: string | null }[]
}) {
    const messages = prepareOutboundChatMessages([...params.messages, params.userMessage], 30)

    return {
        messages,
        context: {
            supplements: params.stack.slice(0, 50).map((name) => ({
                name: name.slice(0, 120),
            })),
            recentScores: params.scores.slice(0, 30).map((row) => ({
                energy_score: toFiniteScoreOrNull(row?.energy_score),
                focus_score: toFiniteScoreOrNull(row?.focus_score),
                sleep_score: toFiniteScoreOrNull(row?.sleep_score),
            })),
            biomarkers: params.biomarkers.slice(0, 50).map((b) => ({
                name: b.name ?? null,
                value:
                    typeof b.value === 'number'
                        ? Number.isFinite(b.value)
                            ? b.value
                            : null
                        : b.value ?? null,
                unit: b.unit ?? null,
            })),
            goals: params.goals.slice(0, 50).map((g) => ({
                title: g.title ?? null,
            })),
            genotypes: params.genotypes.slice(0, 50).map((g) => ({
                marker_name: g.marker_name ?? null,
                status: g.status ?? null,
            })),
        },
    }
}

export function hasOwnProtoKey(value: unknown, seen = new Set<unknown>()): boolean {
    if (!value || typeof value !== 'object') return false
    if (seen.has(value)) return false
    seen.add(value)

    if (Array.isArray(value)) {
        return value.some((item) => hasOwnProtoKey(item, seen))
    }

    if (
        Object.prototype.hasOwnProperty.call(value, '__proto__') ||
        Object.prototype.hasOwnProperty.call(value, 'constructor') ||
        Object.prototype.hasOwnProperty.call(value, 'prototype')
    ) {
        return true
    }

    return Object.values(value).some((child) => hasOwnProtoKey(child, seen))
}

export function redactGeminiSecrets(input: string): string {
    return input
        .replace(/([?&]key=)[^&\s"']+/gi, '$1[REDACTED]')
        .replace(/\bAIza[0-9A-Za-z_-]{10,}\b/g, '[REDACTED_API_KEY]')
        .replace(/\bAQ\.[0-9A-Za-z._-]{10,}\b/g, '[REDACTED_API_KEY]')
}

function collectErrorSignals(err: unknown): { statuses: number[]; text: string } {
    const statuses: number[] = []
    const parts: string[] = []
    const queue: unknown[] = [err]
    const seen = new Set<unknown>()

    while (queue.length > 0) {
        const current = queue.shift()
        if (current === null || current === undefined) continue
        if (typeof current === 'string') {
            parts.push(current)
            continue
        }
        if (typeof current !== 'object') continue
        if (seen.has(current)) continue
        seen.add(current)

        const rec = current as Record<string, unknown>
        for (const key of ['status', 'statusCode', 'httpStatus']) {
            const val = rec[key]
            if (typeof val === 'number' && Number.isFinite(val)) {
                statuses.push(val)
            }
        }
        for (const key of ['message', 'reason', 'code', 'statusText', 'responseBody']) {
            const val = rec[key]
            if (typeof val === 'string' && val.trim()) {
                parts.push(val)
            }
        }
        for (const nestedKey of ['cause', 'error', 'data', 'response']) {
            if (rec[nestedKey] !== undefined) {
                queue.push(rec[nestedKey])
            }
        }
        if (Array.isArray(rec.errors)) {
            for (const item of rec.errors) {
                queue.push(item)
            }
        }
    }

    return {
        statuses,
        text: parts.join(' | '),
    }
}

export function classifyGeminiError(err: unknown): ClassifiedGeminiError {
    const { statuses, text } = collectErrorSignals(err)
    const lower = text.toLowerCase()

    const isRateLimit =
        statuses.includes(429) ||
        lower.includes('resource_exhausted') ||
        lower.includes('rate limit') ||
        lower.includes('too many requests') ||
        lower.includes('quota')

    if (isRateLimit) {
        return {
            status: 429,
            code: 'AI_RATE_LIMITED',
            message: 'AI provider rate limit reached. Please wait a moment and try again.',
        }
    }

    const isKeyOrAuthError =
        statuses.includes(401) ||
        statuses.includes(403) ||
        lower.includes('api_key_invalid') ||
        lower.includes('api key not valid') ||
        lower.includes('invalid api key') ||
        lower.includes('missing gemini_api_key') ||
        lower.includes('api key is missing') ||
        lower.includes('api key expired') ||
        lower.includes('unauthenticated') ||
        (statuses.includes(400) && (lower.includes('api key') || lower.includes('api_key'))) ||
        (lower.includes('permission_denied') && lower.includes('key'))

    if (isKeyOrAuthError) {
        return {
            status: 503,
            code: 'AI_CONFIG_ERROR',
            message:
                'AI service key is invalid or unauthorized. Please check server GEMINI_API_KEY configuration.',
        }
    }

    return {
        status: 502,
        code: 'AI_UPSTREAM_ERROR',
        message: 'AI service is temporarily unavailable. Please try again shortly.',
    }
}
