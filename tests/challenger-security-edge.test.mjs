import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import module from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = path.resolve(import.meta.dirname, '..')

function readRepoFile(relPath) {
    return fs.readFileSync(path.join(ROOT, relPath), 'utf8')
}

module.registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier === '@/utils/supabase/server') {
            return { shortCircuit: true, url: 'mock:supabase-server' }
        }
        if (specifier === 'next/server') {
            return { shortCircuit: true, url: 'mock:next-server' }
        }
        if (specifier === '@supabase/supabase-js') {
            return { shortCircuit: true, url: 'mock:supabase-admin' }
        }
        if (specifier === 'web-push') {
            return { shortCircuit: true, url: 'mock:web-push' }
        }
        if (specifier.startsWith('@/')) {
            const relPath = specifier.slice(2)
            for (const candidate of [
                path.join(ROOT, 'src', `${relPath}.ts`),
                path.join(ROOT, 'src', `${relPath}.tsx`),
            ]) {
                if (fs.existsSync(candidate)) {
                    return nextResolve(pathToFileURL(candidate).href, context)
                }
            }
        }
        return nextResolve(specifier, context)
    },
    load(url, context, nextLoad) {
        if (url === 'mock:supabase-server') {
            return {
                shortCircuit: true,
                format: 'module',
                source: `export async function createClient() {
                    return {
                        auth: {
                            getUser: async () => ({
                                data: { user: globalThis.__CHALLENGER_USER === undefined ? null : globalThis.__CHALLENGER_USER },
                                error: null,
                            }),
                        },
                    };
                }`,
            }
        }
        if (url === 'mock:next-server') {
            return {
                shortCircuit: true,
                format: 'module',
                source: `export class NextResponse extends Response {
                    static json(body, init) {
                        const headers = new Headers(init?.headers);
                        headers.set('content-type', 'application/json');
                        return new Response(JSON.stringify(body), { ...init, headers });
                    }
                }`,
            }
        }
        if (url === 'mock:supabase-admin') {
            return {
                shortCircuit: true,
                format: 'module',
                source: `export function createClient() {
                    return {
                        from(table) {
                            const state = { table, filters: {} };
                            const q = {
                                select() { return q; },
                                eq(col, val) { state.filters[col] = val; return q; },
                                in(col, vals) { state.filters[col] = vals; return q; },
                                delete() { return q; },
                                then(resolve) {
                                    if (table === 'schedules') return resolve({ data: globalThis.__MOCK_SCHEDULES || [], error: null });
                                    if (table === 'push_subscriptions') return resolve({ data: globalThis.__MOCK_SUBS || [], error: null });
                                    if (table === 'logs') {
                                        const rows = (globalThis.__MOCK_LOGS || []).filter((l) => {
                                            if (state.filters.log_date && l.log_date !== state.filters.log_date) return false;
                                            if (state.filters.user_id && l.user_id !== state.filters.user_id) return false;
                                            return true;
                                        });
                                        return resolve({ data: rows, error: null });
                                    }
                                    return resolve({ data: [], error: null });
                                },
                            };
                            return q;
                        },
                    };
                }`,
            }
        }
        if (url === 'mock:web-push') {
            return {
                shortCircuit: true,
                format: 'module',
                source: `export default {
                    setVapidDetails() {},
                    async sendNotification(sub, payload) {
                        globalThis.__SENT_PUSHES = globalThis.__SENT_PUSHES || [];
                        globalThis.__SENT_PUSHES.push({ sub, payload: JSON.parse(payload) });
                    },
                };`,
            }
        }
        return nextLoad(url, context)
    },
})

const { resetRateLimitStore } = await import('../src/lib/api-guard.ts')
const { POST: analyzePost } = await import('../src/app/api/analyze-stack/route.ts')
const { POST: chatPost } = await import('../src/app/api/chat/route.ts')
const { POST: geminiPost } = await import('../src/app/api/gemini/route.ts')
const { GET: cronGet } = await import('../src/app/api/cron/reminders/route.ts')
const { POST: pushPost } = await import('../src/app/api/push/send/route.ts')

test('Security: no server-only secrets are exposed with NEXT_PUBLIC_ prefix in src/ or .env*', () => {
    const forbiddenPublicNames = [
        'NEXT_PUBLIC_GEMINI_API_KEY',
        'NEXT_PUBLIC_VAPID_PRIVATE_KEY',
        'NEXT_PUBLIC_CRON_SECRET',
        'NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY',
    ]

    for (const envName of ['.env', '.env.local', '.env.production']) {
        const full = path.join(ROOT, envName)
        if (!fs.existsSync(full)) continue
        const content = fs.readFileSync(full, 'utf8')
        for (const forbidden of forbiddenPublicNames) {
            assert.equal(content.includes(forbidden), false, `${envName} must not define ${forbidden}`)
        }
    }

    const srcFiles = []
    const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name)
            if (entry.isDirectory()) walk(full)
            else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) srcFiles.push(full)
        }
    }
    walk(path.join(ROOT, 'src'))

    for (const file of srcFiles) {
        const text = fs.readFileSync(file, 'utf8')
        for (const forbidden of forbiddenPublicNames) {
            assert.equal(text.includes(forbidden), false, `${file} must not reference ${forbidden}`)
        }
    }
})

test('Security: AI & push endpoints enforce authentication (401) and cron secret checks', async () => {
    resetRateLimitStore()
    globalThis.__CHALLENGER_USER = null

    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'dummy-service-role-key'
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = 'dummy-vapid-public'
    process.env.VAPID_PRIVATE_KEY = 'dummy-vapid-private'

    for (const [label, res] of [
        ['analyze-stack', await analyzePost(new Request('http://localhost/api/analyze-stack', { method: 'POST', body: '{}' }))],
        ['chat', await chatPost(new Request('http://localhost/api/chat', { method: 'POST', body: '{}' }))],
        ['gemini', await geminiPost(new Request('http://localhost/api/gemini', { method: 'POST', body: '{}' }))],
        ['push/send', await pushPost(new Request('http://localhost/api/push/send', { method: 'POST' }))],
    ]) {
        assert.equal(res.status, 401, `${label} must return 401 when unauthenticated`)
    }

    const prevCron = process.env.CRON_SECRET
    delete process.env.CRON_SECRET
    const noSecretRes = await cronGet(new Request('http://localhost/api/cron/reminders'))
    assert.equal(noSecretRes.status, 500)

    process.env.CRON_SECRET = 'expected-cron-secret'
    const wrongSecretRes = await cronGet(new Request('http://localhost/api/cron/reminders?secret=wrong'))
    assert.equal(wrongSecretRes.status, 401)

    if (prevCron === undefined) delete process.env.CRON_SECRET
    else process.env.CRON_SECRET = prevCron
})

test('Security: AI endpoints reject malformed JSON, disallowed MIME, oversized image/arrays, and enforce rate limits', async () => {
    resetRateLimitStore()
    globalThis.__CHALLENGER_USER = { id: 'challenger-user-1' }

    const badJson = await geminiPost(
        new Request('http://localhost/api/gemini', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: '{invalid-json',
        })
    )
    assert.equal(badJson.status, 400)

    const svgImage = await geminiPost(
        new Request('http://localhost/api/gemini', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                prompt: 'Extract labs',
                image: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
            }),
        })
    )
    assert.equal(svgImage.status, 400)

    const hugeB64 = Buffer.alloc(5 * 1024 * 1024 + 64, 0x41).toString('base64')
    const oversizedImg = await geminiPost(
        new Request('http://localhost/api/gemini', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                prompt: 'Extract labs',
                image: `data:image/png;base64,${hugeB64}`,
            }),
        })
    )
    assert.equal(oversizedImg.status, 413)

    const tooManySupps = await analyzePost(
        new Request('http://localhost/api/analyze-stack', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                supplements: Array.from({ length: 51 }, (_, i) => ({ name: `Supp ${i}` })),
            }),
        })
    )
    assert.equal(tooManySupps.status, 400)

    const prevGeminiKey = process.env.GEMINI_API_KEY
    delete process.env.GEMINI_API_KEY
    globalThis.__CHALLENGER_USER = { id: 'challenger-rate-user' }
    let lastStatus = 200
    let retryAfter = null
    for (let i = 0; i < 21; i++) {
        const res = await geminiPost(
            new Request('http://localhost/api/gemini', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ prompt: 'ping' }),
            })
        )
        lastStatus = res.status
        retryAfter = res.headers.get('Retry-After')
    }
    assert.equal(lastStatus, 429)
    assert.ok(Number(retryAfter) >= 1)

    if (prevGeminiKey === undefined) delete process.env.GEMINI_API_KEY
    else process.env.GEMINI_API_KEY = prevGeminiKey
})

test('Regression: /api/chat rejects empty content, invalid roles, and unvalidated passthrough/prototype fields', async () => {
    resetRateLimitStore()
    globalThis.__CHALLENGER_USER = { id: 'challenger-chat-user' }
    const prevGeminiKey = process.env.GEMINI_API_KEY
    delete process.env.GEMINI_API_KEY

    const res = await chatPost(
        new Request('http://localhost/api/chat', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: '{"messages":[{"role":"system","content":"","__proto__":{"polluted":true}}],"context":{"__proto__":{"admin":true},"unexpectedBlob":"123"}}',
        })
    )

    if (prevGeminiKey === undefined) delete process.env.GEMINI_API_KEY
    else process.env.GEMINI_API_KEY = prevGeminiKey

    assert.equal(res.status, 400, '/api/chat must reject invalid role/empty content/extra unvalidated keys with 400')
})

test('Regression: /api/push/send checks logs using the subscription timezone date rather than server UTC date', async () => {
    resetRateLimitStore()
    globalThis.__CHALLENGER_USER = { id: 'u-tz-mismatch' }
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'dummy-service-role-key'
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = 'dummy-vapid-public'
    process.env.VAPID_PRIVATE_KEY = 'dummy-vapid-private'

    const serverToday = new Date().toLocaleDateString('en-CA')
    const candidateTimezones = ['Pacific/Pago_Pago', 'Pacific/Honolulu', 'America/Los_Angeles', 'Asia/Tokyo', 'Pacific/Kiritimati']
    const differentTz = candidateTimezones.find(
        (tz) => new Date().toLocaleDateString('en-CA', { timeZone: tz }) !== serverToday
    )
    assert.ok(differentTz, 'Expected at least one IANA timezone to be on a different calendar date than server clock')

    const userLocalToday = new Date().toLocaleDateString('en-CA', { timeZone: differentTz })
    const userLocalTime = new Date().toLocaleTimeString('en-GB', {
        timeZone: differentTz,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    })

    globalThis.__SENT_PUSHES = []
    globalThis.__MOCK_SUBS = [
        {
            user_id: 'u-tz-mismatch',
            endpoint: 'https://push.example/tz',
            p256dh: 'p256dh',
            auth: 'auth',
            timezone: differentTz,
        },
    ]
    globalThis.__MOCK_SCHEDULES = [
        {
            id: 'sched-tz-1',
            user_id: 'u-tz-mismatch',
            reminder_time: userLocalTime,
            time_of_day: 'morning',
            dosage_amount: 1,
            dosage_unit: 'pill',
            supplements: { name: 'Creatine' },
        },
    ]
    globalThis.__MOCK_LOGS = [
        {
            schedule_id: 'sched-tz-1',
            user_id: 'u-tz-mismatch',
            log_date: userLocalToday,
            status: 'taken',
        },
    ]

    const res = await pushPost(new Request('http://localhost/api/push/send', { method: 'POST' }))
    assert.equal(res.status, 200)
    assert.equal(
        globalThis.__SENT_PUSHES.length,
        0,
        `User in ${differentTz} already logged dose for local date ${userLocalToday} (server=${serverToday}); must not send duplicate push`
    )
})

test('Regression: /api/push/send enforces per-user rate limit on authenticated triggers and handles hyphenated pre-workout/post-workout default times', async () => {
    resetRateLimitStore()
    globalThis.__CHALLENGER_USER = { id: 'u-push-rate' }
    globalThis.__MOCK_SUBS = []
    globalThis.__MOCK_SCHEDULES = []
    globalThis.__MOCK_LOGS = []
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'dummy-service-role-key'
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = 'dummy-vapid-public'
    process.env.VAPID_PRIVATE_KEY = 'dummy-vapid-private'

    let saw429 = false
    for (let i = 0; i < 25; i++) {
        const res = await pushPost(new Request('http://localhost/api/push/send', { method: 'POST' }))
        if (res.status === 429) {
            saw429 = true
            break
        }
    }
    assert.equal(saw429, true, '/api/push/send should rate-limit repeated authenticated user triggers')

    const pushHelperSource = readRepoFile('src/lib/push-reminders.ts')
    assert.match(
        pushHelperSource,
        /pre-workout|replace\(/,
        'getDefaultTime in src/lib/push-reminders.ts must normalize hyphenated time_of_day values like pre-workout/post-workout'
    )
})

test('Hardening: no dangerouslySetInnerHTML in src/, trusted-host auth redirects, and security headers configured', () => {
    const srcFiles = []
    const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name)
            if (entry.isDirectory()) walk(full)
            else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) srcFiles.push(full)
        }
    }
    walk(path.join(ROOT, 'src'))
    for (const file of srcFiles) {
        const text = fs.readFileSync(file, 'utf8')
        assert.equal(text.includes('dangerouslySetInnerHTML'), false, `${file} must not use dangerouslySetInnerHTML`)
    }

    const nextConfig = readRepoFile('next.config.ts')
    for (const header of [
        'Content-Security-Policy',
        'X-Content-Type-Options',
        'X-Frame-Options',
        'Referrer-Policy',
        'Permissions-Policy',
        'Strict-Transport-Security',
    ]) {
        assert.ok(nextConfig.includes(header), `next.config.ts must configure ${header}`)
    }

    const cronRoute = readRepoFile('src/app/api/cron/reminders/route.ts')
    assert.equal(cronRoute.includes("headers.get('host')"), false, 'cron/reminders must not trust Host header')
    assert.equal(cronRoute.includes('fetch('), false, 'cron/reminders must invoke push logic in-process')

    const callbackRoute = readRepoFile('src/app/auth/callback/route.ts')
    assert.ok(callbackRoute.includes('isTrustedHost'), 'auth/callback must validate x-forwarded-host')
})

test('Regression: /register surfaces ?error= query parameter messages just like /login', () => {
    const registerSource = readRepoFile('src/app/register/page.tsx')
    assert.match(
        registerSource,
        /useSearchParams|errorParam|role="alert"/,
        '/register must display clear ?error= authentication errors just like /login'
    )
})
