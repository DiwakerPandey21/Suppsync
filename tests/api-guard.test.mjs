import test from 'node:test'
import assert from 'node:assert/strict'

import {
    MAX_RATE_LIMIT_KEYS,
    checkRateLimit,
    extractCronSecret,
    getRateLimitStoreSize,
    isTrustedHost,
    resetRateLimitStore,
    resolveSafeOrigin,
    safeSecretEqual,
    validateImageDataUrl,
} from '../src/lib/api-guard.ts'
import { escapeCsvCell } from '../src/lib/csv.ts'
import { hasOwnProtoKey } from '../src/lib/gemini.ts'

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

test('validateImageDataUrl accepts PNG/JPEG/WebP magic bytes and rejects spoofed MIME, oversized payloads, and malformed inputs', () => {
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d])
    const validJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46])
    const validWebp = Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ', 'latin1')

    for (const [mime, sampleBytes] of [
        ['image/png', validPng],
        ['image/jpeg', validJpeg],
        ['image/webp', validWebp],
    ]) {
        const sampleB64 = sampleBytes.toString('base64')
        const res = validateImageDataUrl(`data:${mime};base64,${sampleB64}`)
        assert.equal(res.ok, true, `Expected valid ${mime}`)
        if (res.ok) {
            assert.equal(res.mimeType, mime)
            assert.equal(res.base64, sampleB64)
            assert.equal(res.bytes, sampleBytes.length)
        }
    }

    // Spoofed MIME headers containing SVG/HTML bytes -> 400
    const spoofedB64 = Buffer.from('<svg onload=alert(1)></svg>').toString('base64')
    for (const mime of ['image/png', 'image/jpeg', 'image/webp']) {
        const spoofed = validateImageDataUrl(`data:${mime};base64,${spoofedB64}`)
        assert.equal(spoofed.ok, false, `Expected magic-byte rejection for spoofed ${mime}`)
        if (!spoofed.ok) {
            assert.equal(spoofed.status, 400)
        }
    }

    // Disallowed MIME types -> 400
    const sampleB64 = validPng.toString('base64')
    for (const badMime of ['image/svg+xml', 'application/pdf']) {
        const res = validateImageDataUrl(`data:${badMime};base64,${sampleB64}`)
        assert.equal(res.ok, false)
        if (!res.ok) {
            assert.equal(res.status, 400, `Expected 400 for ${badMime}`)
        }
    }

    // Oversized payload > maxBytes -> 413
    const largeBytes = Buffer.concat([validPng, Buffer.alloc(64, 0x61)]).toString('base64')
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

test('checkRateLimit withstands 10,000-request local burst and caps key memory growth', () => {
    resetRateLimitStore()

    let allowed = 0
    let blocked = 0
    const opts = { maxRequests: 20, windowMs: 60_000 }
    for (let i = 0; i < 10_000; i++) {
        const res = checkRateLimit('user:burst-test', opts)
        if (res.allowed) allowed++
        else {
            blocked++
            assert.ok(res.retryAfterSeconds >= 1)
        }
    }
    assert.equal(allowed, 20)
    assert.equal(blocked, 9_980)

    // Cycling unique keys beyond MAX_RATE_LIMIT_KEYS must stay bounded in memory
    resetRateLimitStore()
    for (let i = 0; i < MAX_RATE_LIMIT_KEYS + 250; i++) {
        checkRateLimit(`anon-ip:${i}`, opts)
    }
    assert.ok(
        getRateLimitStoreSize() <= MAX_RATE_LIMIT_KEYS,
        `Expected store size <= ${MAX_RATE_LIMIT_KEYS}, got ${getRateLimitStoreSize()}`
    )
    resetRateLimitStore()
})

test('isTrustedHost and resolveSafeOrigin reject spoofed hosts and accept legitimate origins', () => {
    assert.equal(isTrustedHost('suppsync.vercel.app'), true)
    assert.equal(isTrustedHost('localhost:3000'), true)
    assert.equal(isTrustedHost('127.0.0.1:3199'), true)
    assert.equal(isTrustedHost('evil.com'), false)
    assert.equal(isTrustedHost('suppsync.vercel.app.evil.com'), false)
    assert.equal(isTrustedHost('evil.com/suppsync.vercel.app'), false)
    assert.equal(isTrustedHost('user@suppsync.vercel.app'), false)

    const prevSiteUrl = process.env.NEXT_PUBLIC_SITE_URL
    delete process.env.NEXT_PUBLIC_SITE_URL

    const spoofedHeaders = new Headers({
        origin: 'https://evil.example',
        'x-forwarded-host': 'evil.example',
        host: 'attacker.example',
    })
    assert.equal(resolveSafeOrigin(spoofedHeaders, 'https://suppsync.vercel.app'), 'https://suppsync.vercel.app')

    const validHeaders = new Headers({
        'x-forwarded-host': 'suppsync.vercel.app',
    })
    assert.equal(resolveSafeOrigin(validHeaders, 'https://fallback.example'), 'https://suppsync.vercel.app')

    if (prevSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL
    else process.env.NEXT_PUBLIC_SITE_URL = prevSiteUrl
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

test('Security regression: escapeCsvCell neutralizes formula injection (CWE-1236) and hasOwnProtoKey blocks constructor/prototype', () => {
    assert.equal(escapeCsvCell('=cmd|"/c calc"!A0'), `"'=cmd|""/c calc""!A0"`)
    assert.equal(escapeCsvCell('+SUM(A1:A2)'), `'+SUM(A1:A2)`)
    assert.equal(escapeCsvCell('-10+20'), `'-10+20`)
    assert.equal(escapeCsvCell('@evil'), `'@evil`)
    assert.equal(escapeCsvCell('\t=1+1'), `'\t=1+1`)
    assert.equal(escapeCsvCell('Vitamin D3, 5000IU'), '"Vitamin D3, 5000IU"')
    assert.equal(escapeCsvCell(null), '')
    assert.equal(escapeCsvCell(42), '42')

    assert.equal(hasOwnProtoKey(JSON.parse('{"__proto__":{"a":1}}')), true)
    assert.equal(hasOwnProtoKey({ nested: JSON.parse('{"constructor":{"prototype":{}}}') }), true)
    assert.equal(hasOwnProtoKey({ items: [{ prototype: {} }] }), true)
    assert.equal(hasOwnProtoKey({ messages: [{ role: 'user', content: 'Creatine timing' }] }), false)

    const prevEnv = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
    try {
        assert.equal(isTrustedHost('localhost:3000', 'https://suppsync.vercel.app'), false)
        assert.equal(isTrustedHost('127.0.0.1:3000', 'https://suppsync.vercel.app'), false)
        assert.equal(isTrustedHost('127.0.0.1:3197', 'http://127.0.0.1:3197'), true)
        assert.equal(isTrustedHost('suppsync.vercel.app', 'https://suppsync.vercel.app'), true)
    } finally {
        process.env.NODE_ENV = prevEnv
    }
})
