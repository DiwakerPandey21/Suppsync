import test from 'node:test'
import assert from 'node:assert/strict'

import {
    checkRateLimit,
    extractCronSecret,
    resetRateLimitStore,
    safeSecretEqual,
    validateImageDataUrl,
} from '../src/lib/api-guard.ts'

test('checkRateLimit allows up to maxRequests, returns retryAfterSeconds when exceeded, and resetRateLimitStore clears state', () => {
    resetRateLimitStore()

    const opts = { maxRequests: 3, windowMs: 60_000 }
    const key = 'user:rate-limit-test'

    assert.deepEqual(checkRateLimit(key, opts), {
        allowed: true,
        remaining: 2,
        retryAfterSeconds: 0,
    })
    assert.deepEqual(checkRateLimit(key, opts), {
        allowed: true,
        remaining: 1,
        retryAfterSeconds: 0,
    })
    assert.deepEqual(checkRateLimit(key, opts), {
        allowed: true,
        remaining: 0,
        retryAfterSeconds: 0,
    })

    const blocked = checkRateLimit(key, opts)
    assert.equal(blocked.allowed, false)
    assert.equal(blocked.remaining, 0)
    assert.ok(blocked.retryAfterSeconds > 0 && Number.isInteger(blocked.retryAfterSeconds))

    // Separate key remains unaffected
    const other = checkRateLimit('user:other-key', opts)
    assert.equal(other.allowed, true)
    assert.equal(other.remaining, 2)

    // Resetting clears the store so the blocked key is allowed again
    resetRateLimitStore()
    const afterReset = checkRateLimit(key, opts)
    assert.deepEqual(afterReset, {
        allowed: true,
        remaining: 2,
        retryAfterSeconds: 0,
    })
})

test('validateImageDataUrl accepts PNG/JPEG/WebP and rejects disallowed MIME, oversized payloads, and malformed inputs', () => {
    const sampleBytes = Buffer.from('hello-image-bytes')
    const sampleB64 = sampleBytes.toString('base64')

    for (const mime of ['image/png', 'image/jpeg', 'image/webp']) {
        const res = validateImageDataUrl(`data:${mime};base64,${sampleB64}`)
        assert.equal(res.ok, true, `Expected valid ${mime}`)
        if (res.ok) {
            assert.equal(res.mimeType, mime)
            assert.equal(res.base64, sampleB64)
            assert.equal(res.bytes, sampleBytes.length)
        }
    }

    // Disallowed MIME types -> 400
    for (const badMime of ['image/svg+xml', 'application/pdf']) {
        const res = validateImageDataUrl(`data:${badMime};base64,${sampleB64}`)
        assert.equal(res.ok, false)
        if (!res.ok) {
            assert.equal(res.status, 400, `Expected 400 for ${badMime}`)
        }
    }

    // Oversized payload > maxBytes -> 413
    const largeBytes = Buffer.alloc(64, 0x61).toString('base64')
    const oversized = validateImageDataUrl(`data:image/png;base64,${largeBytes}`, { maxBytes: 32 })
    assert.equal(oversized.ok, false)
    if (!oversized.ok) {
        assert.equal(oversized.status, 413)
    }

    // Malformed base64 & non-data-URLs -> 400
    const malformedCases = [
        'https://example.com/photo.png',
        'not-a-data-url',
        '',
        '   ',
        'data:image/png;base64,',
        'data:image/png;base64,abc', // length not divisible by 4
        'data:image/png;base64,ab*d', // invalid base64 char
        'data:image/png;base64,====', // 0 decoded bytes
    ]

    for (const input of malformedCases) {
        const res = validateImageDataUrl(input)
        assert.equal(res.ok, false, `Expected failure for ${input}`)
        if (!res.ok) {
            assert.equal(res.status, 400, `Expected 400 for ${input}`)
        }
    }
})

test('safeSecretEqual and extractCronSecret validate secrets safely in constant time', () => {
    // undefined expected secret always returns false
    assert.equal(safeSecretEqual('anything', undefined), false)
    assert.equal(safeSecretEqual('', undefined), false)
    assert.equal(safeSecretEqual(undefined, undefined), false)

    // Missing or mismatched provided secret returns false
    assert.equal(safeSecretEqual(null, 'expected-secret'), false)
    assert.equal(safeSecretEqual(undefined, 'expected-secret'), false)
    assert.equal(safeSecretEqual('short', 'expected-secret'), false)
    assert.equal(safeSecretEqual('expected-secreX', 'expected-secret'), false)

    // Matching secret returns true
    assert.equal(safeSecretEqual('expected-secret', 'expected-secret'), true)

    // extractCronSecret reads Bearer header (case-insensitive) and query fallback
    const bearerReq = new Request('https://example.com/api/cron/check', {
        headers: { authorization: 'Bearer cron-secret-123' },
    })
    assert.equal(extractCronSecret(bearerReq), 'cron-secret-123')

    const lowerBearerReq = new Request('https://example.com/api/cron/check', {
        headers: { authorization: 'bearer   spaced-secret-456  ' },
    })
    assert.equal(extractCronSecret(lowerBearerReq), 'spaced-secret-456')

    const queryReq = new Request('https://example.com/api/cron/check?secret=query-secret-789')
    assert.equal(extractCronSecret(queryReq), 'query-secret-789')

    const emptyReq = new Request('https://example.com/api/cron/check')
    assert.equal(extractCronSecret(emptyReq), null)
})
