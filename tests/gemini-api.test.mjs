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
        if (specifier === '@google/generative-ai') {
            return { shortCircuit: true, url: 'mock:google-generative-ai' }
        }
        if (specifier === '@ai-sdk/google') {
            return { shortCircuit: true, url: 'mock:ai-sdk-google' }
        }
        if (specifier === 'ai') {
            return { shortCircuit: true, url: 'mock:ai-sdk' }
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
                                data: { user: globalThis.__GEMINI_TEST_USER === undefined ? null : globalThis.__GEMINI_TEST_USER },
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
        if (url === 'mock:google-generative-ai') {
            return {
                shortCircuit: true,
                format: 'module',
                source: `export class GoogleGenerativeAI {
                    constructor(apiKey) {
                        this.apiKey = apiKey;
                    }
                    getGenerativeModel(config) {
                        const handler = globalThis.__MOCK_GENAI_HANDLER;
                        return {
                            startChat({ history }) {
                                return {
                                    async sendMessageStream(latestMsg) {
                                        if (!handler?.sendMessageStream) {
                                            throw new Error('No __MOCK_GENAI_HANDLER.sendMessageStream configured');
                                        }
                                        return handler.sendMessageStream({
                                            apiKey: this.apiKey,
                                            model: config.model,
                                            systemInstruction: config.systemInstruction,
                                            history,
                                            latestMsg,
                                        });
                                    },
                                };
                            },
                            async generateContent(prompt) {
                                if (!handler?.generateContent) {
                                    throw new Error('No __MOCK_GENAI_HANDLER.generateContent configured');
                                }
                                return handler.generateContent({
                                    apiKey: this.apiKey,
                                    model: config.model,
                                    prompt,
                                });
                            },
                        };
                    }
                }`,
            }
        }
        if (url === 'mock:ai-sdk-google') {
            return {
                shortCircuit: true,
                format: 'module',
                source: `export function createGoogleGenerativeAI({ apiKey }) {
                    return function googleModel(modelName) {
                        return { provider: 'google', apiKey, modelName };
                    };
                }`,
            }
        }
        if (url === 'mock:ai-sdk') {
            return {
                shortCircuit: true,
                format: 'module',
                source: `export async function generateText(options) {
                    const handler = globalThis.__MOCK_AI_GENERATE_TEXT;
                    if (!handler) {
                        throw new Error('No __MOCK_AI_GENERATE_TEXT configured');
                    }
                    return handler(options);
                }`,
            }
        }
        return nextLoad(url, context)
    },
})

const { resetRateLimitStore } = await import('../src/lib/api-guard.ts')
const {
    GEMINI_CANDIDATE_MODELS,
    buildChatPagePayload,
    buildStackCoachPayload,
    classifyGeminiError,
    getGeminiCandidateModels,
    normalizeGeminiChatHistory,
    prepareOutboundChatMessages,
    redactGeminiSecrets,
    toFiniteScoreOrNull,
} = await import('../src/lib/gemini.ts')
const { POST: chatPost } = await import('../src/app/api/chat/route.ts')
const { POST: geminiPost } = await import('../src/app/api/gemini/route.ts')
const { POST: analyzePost } = await import('../src/app/api/analyze-stack/route.ts')

const VALID_PNG_DATA_URL = `data:image/png;base64,${Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]).toString('base64')}`

test('src/lib/gemini.ts: candidate models, history normalization, error classification, and secret redaction', () => {
    assert.deepEqual(
        [...GEMINI_CANDIDATE_MODELS],
        ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-flash-latest']
    )

    const prevModel = process.env.GEMINI_MODEL
    delete process.env.GEMINI_MODEL
    assert.deepEqual(getGeminiCandidateModels(), [
        'gemini-3.5-flash-lite',
        'gemini-3.8-flash',
        'gemini-flash-latest',
    ])

    process.env.GEMINI_MODEL = 'gemini-3.8-flash'
    assert.deepEqual(getGeminiCandidateModels(), [
        'gemini-3.8-flash',
        'gemini-3.5-flash-lite',
        'gemini-flash-latest',
    ])

    process.env.GEMINI_MODEL = 'gemini-3.5-flash-lite'
    assert.deepEqual(getGeminiCandidateModels(), [
        'gemini-3.5-flash-lite',
        'gemini-3.8-flash',
        'gemini-flash-latest',
    ])

    if (prevModel === undefined) delete process.env.GEMINI_MODEL
    else process.env.GEMINI_MODEL = prevModel

    const normalized = normalizeGeminiChatHistory([
        { role: 'assistant', content: 'Welcome!' },
        { role: 'model', content: 'Another intro' },
        { role: 'user', content: '   ' },
        { role: 'user', content: 'First question' },
        { role: 'user', content: 'Follow up' },
        { role: 'assistant', content: 'Part 1' },
        { role: 'model', content: 'Part 2' },
        { role: 'user', content: 'Latest question' },
    ])
    assert.deepEqual(normalized, [
        { role: 'user', parts: [{ text: 'First question\n\nFollow up' }] },
        { role: 'model', parts: [{ text: 'Part 1\n\nPart 2' }] },
        { role: 'user', parts: [{ text: 'Latest question' }] },
    ])

    const keyErr = classifyGeminiError({
        status: 400,
        message: 'API_KEY_INVALID: API key not valid for ?key=AIzaSyDummySecretValue12345',
    })
    assert.equal(keyErr.status, 503)
    assert.equal(keyErr.code, 'AI_CONFIG_ERROR')
    assert.equal(keyErr.message.includes('AIza'), false)

    const rateErr = classifyGeminiError({ status: 429, message: 'RESOURCE_EXHAUSTED' })
    assert.equal(rateErr.status, 429)
    assert.equal(rateErr.code, 'AI_RATE_LIMITED')

    const upstreamErr = classifyGeminiError(new Error('503 Service Unavailable'))
    assert.equal(upstreamErr.status, 502)
    assert.equal(upstreamErr.code, 'AI_UPSTREAM_ERROR')

    const redacted = redactGeminiSecrets(
        'https://generativelanguage.googleapis.com/v1beta/models?key=AIzaSyDummySecretKey123456&alt=json AQ.DummyNewKeyFormatValue12345'
    )
    assert.equal(redacted.includes('AIzaSyDummySecretKey123456'), false)
    assert.equal(redacted.includes('AQ.DummyNewKeyFormatValue12345'), false)
    assert.ok(redacted.includes('[REDACTED]'))
    assert.ok(redacted.includes('[REDACTED_API_KEY]'))
})

test('src/lib/gemini.ts: Stack Coach and ChatPage payload builders project fields, filter errors, and enforce caps', () => {
    assert.equal(toFiniteScoreOrNull(8), 8)
    assert.equal(toFiniteScoreOrNull('7.5'), 7.5)
    assert.equal(toFiniteScoreOrNull(''), null)
    assert.equal(toFiniteScoreOrNull('NaN'), null)
    assert.equal(toFiniteScoreOrNull(Infinity), null)
    assert.equal(toFiniteScoreOrNull(undefined), null)

    const bigHistory = Array.from({ length: 40 }, (_, i) => ({
        sender: i % 2 === 0 ? 'user' : 'ai',
        text: `msg-${i}`,
        isError: i === 5,
    }))
    const bigSupps = Array.from({ length: 65 }, (_, i) => ({
        id: `id-${i}`,
        name: `Supp ${i}`,
        brand: 'Brand',
        extraField: 'must-be-stripped',
    }))

    const coachPayload = buildStackCoachPayload({
        chatMessages: [
            { sender: 'ai', text: 'Initial greeting' },
            ...bigHistory,
        ],
        userText: 'Final prompt',
        supplements: bigSupps,
        recentScores: [
            {
                id: 'score-1',
                energy_score: '8',
                focus_score: 7,
                sleep_score: 'bad-string',
                record_date: '2026-12-29',
            },
            { energy_score: 5, focus_score: 5, sleep_score: 5 },
        ],
    })

    assert.ok(coachPayload.messages.length <= 30)
    assert.equal(coachPayload.messages[0].role, 'user')
    assert.equal(
        coachPayload.messages.some((m) => m.content === 'msg-5'),
        false,
        'Error bubbles must be excluded from outbound messages'
    )
    assert.equal(coachPayload.messages[coachPayload.messages.length - 1].content, 'Final prompt')
    assert.equal(coachPayload.context.supplements.length, 50)
    assert.deepEqual(Object.keys(coachPayload.context.supplements[0]), ['name'])
    assert.deepEqual(coachPayload.context.recentScores, [
        { energy_score: 8, focus_score: 7, sleep_score: null },
    ])

    const chatOutbound = prepareOutboundChatMessages(
        [
            { id: '0', role: 'assistant', content: 'Error bubble', isError: true },
            ...Array.from({ length: 35 }, (_, i) => ({
                id: String(i + 1),
                role: i % 2 === 0 ? 'assistant' : 'user',
                content: `turn-${i + 1}`,
            })),
        ],
        30
    )
    assert.ok(chatOutbound.length <= 30)
    assert.equal(chatOutbound[0].role, 'user')

    const chatPayload = buildChatPagePayload({
        messages: [{ id: '1', role: 'assistant', content: 'failed', isError: true }],
        userMessage: { id: '2', role: 'user', content: 'Hi coach', timestamp: '10:00' },
        stack: Array.from({ length: 60 }, (_, i) => `Item ${i}`),
        scores: [{ energy_score: '9', focus_score: null, sleep_score: 8 }],
        biomarkers: [{ name: 'Vitamin D', value: 42, unit: 'ng/mL' }],
        goals: [{ title: 'Deep Sleep' }],
        genotypes: [{ marker_name: 'MTHFR', status: 'Heterozygous' }],
    })
    assert.equal(chatPayload.messages.length, 1)
    assert.equal(chatPayload.context.supplements.length, 50)
    assert.deepEqual(chatPayload.context.recentScores, [
        { energy_score: 9, focus_score: null, sleep_score: 8 },
    ])
})

test('/api/chat: enforces auth, rate limits, strict schema with numeric string scores, forwards all context sections, normalizes history, and falls back on first-chunk errors', async () => {
    resetRateLimitStore()
    const prevKey = process.env.GEMINI_API_KEY
    process.env.GEMINI_API_KEY = 'AIzaTestMockKeyValueForUnitTestingOnly'

    try {
        // 1. Auth 401
        globalThis.__GEMINI_TEST_USER = null
        const unauthRes = await chatPost(
            new Request('http://localhost/api/chat', {
                method: 'POST',
                body: JSON.stringify({ messages: [{ role: 'user', content: 'Hi' }] }),
            })
        )
        assert.equal(unauthRes.status, 401)

        // 2. Rejects NaN/Infinity strings & extra unknown keys in recentScores
        globalThis.__GEMINI_TEST_USER = { id: 'chat-user-1' }
        for (const badScore of [
            { energy_score: 'NaN' },
            { focus_score: 'Infinity' },
            { sleep_score: 'not-a-number' },
            { energy_score: 8, extra_col: 123 },
        ]) {
            const badRes = await chatPost(
                new Request('http://localhost/api/chat', {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({
                        messages: [{ role: 'user', content: 'Hi' }],
                        context: { recentScores: [badScore] },
                    }),
                })
            )
            assert.equal(badRes.status, 400)
        }

        // 3. Accepts numeric strings, forwards biomarkers/goals/genotypes, normalizes history,
        //    falls back from empty/throwing 2.5-flash first chunk to 2.0-flash, and re-enqueues first chunk
        const seenCalls = []
        globalThis.__MOCK_GENAI_HANDLER = {
            async sendMessageStream(call) {
                seenCalls.push(call)
                if (call.model === 'gemini-3.5-flash-lite') {
                    return {
                        stream: {
                            async *[Symbol.asyncIterator]() {
                                throw new Error('503 transient error on first chunk')
                            },
                        },
                    }
                }
                return {
                    stream: {
                        async *[Symbol.asyncIterator]() {
                            yield { text: () => 'First chunk ' }
                            yield { text: () => 'Second chunk' }
                        },
                    },
                }
            },
        }

        const okRes = await chatPost(
            new Request('http://localhost/api/chat', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    messages: [
                        { role: 'assistant', content: 'Hello! Ask me anything.' },
                        { role: 'user', content: 'Part A' },
                        { role: 'user', content: 'Part B' },
                        { role: 'assistant', content: 'Answer 1' },
                        { role: 'user', content: 'Check my stack' },
                    ],
                    context: {
                        supplements: [{ name: 'Magnesium Glycinate' }],
                        recentScores: [{ energy_score: '8', focus_score: 7.5, sleep_score: '' }],
                        biomarkers: [{ name: 'Vitamin D', value: 38, unit: 'ng/mL' }],
                        goals: [{ title: 'Better Sleep' }],
                        genotypes: [{ marker_name: 'COMT', status: 'Val/Met' }],
                    },
                }),
            })
        )

        assert.equal(okRes.status, 200)
        assert.equal(okRes.headers.get('content-type'), 'text/plain; charset=utf-8')
        assert.equal(okRes.headers.get('cache-control'), 'no-cache, no-transform')
        assert.equal(okRes.headers.get('x-content-type-options'), 'nosniff')
        assert.equal(await okRes.text(), 'First chunk Second chunk')

        assert.equal(seenCalls.length, 2)
        assert.equal(seenCalls[0].model, 'gemini-3.5-flash-lite')
        assert.equal(seenCalls[1].model, 'gemini-3.8-flash')
        assert.deepEqual(seenCalls[1].history, [
            { role: 'user', parts: [{ text: 'Part A\n\nPart B' }] },
            { role: 'model', parts: [{ text: 'Answer 1' }] },
        ])
        assert.equal(seenCalls[1].latestMsg, 'Check my stack')

        const sys = seenCalls[1].systemInstruction
        assert.match(sys, /CURRENT STACK: Magnesium Glycinate/)
        assert.match(sys, /LATEST SCORES: Energy=8, Focus=7\.5, Sleep=N\/A/)
        assert.match(sys, /RECENT BIOMARKERS: Vitamin D: 38 ng\/mL/)
        assert.match(sys, /GOALS: Better Sleep/)
        assert.match(sys, /GENOTYPES: COMT \(Val\/Met\)/)

        // 4. Empty stream on first model also falls back to second model
        const emptyFallbackModels = []
        globalThis.__MOCK_GENAI_HANDLER = {
            async sendMessageStream(call) {
                emptyFallbackModels.push(call.model)
                if (call.model === 'gemini-3.5-flash-lite') {
                    return {
                        stream: {
                            async *[Symbol.asyncIterator]() {
                                yield { text: () => '' }
                            },
                        },
                    }
                }
                return {
                    stream: {
                        async *[Symbol.asyncIterator]() {
                            yield { text: () => 'Recovered from empty stream' }
                        },
                    },
                }
            },
        }
        const emptyFallbackRes = await chatPost(
            new Request('http://localhost/api/chat', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ messages: [{ role: 'user', content: 'Ping' }] }),
            })
        )
        assert.equal(emptyFallbackRes.status, 200)
        assert.equal(await emptyFallbackRes.text(), 'Recovered from empty stream')
        assert.deepEqual(emptyFallbackModels, ['gemini-3.5-flash-lite', 'gemini-3.8-flash'])

        // 5. Upstream error mapping: 503 AI_CONFIG_ERROR, 429 AI_RATE_LIMITED, 502 AI_UPSTREAM_ERROR
        for (const [mockErr, expectedStatus, expectedCode] of [
            [
                Object.assign(new Error('API_KEY_INVALID: AIzaSyLeakedPrefix'), { status: 400 }),
                503,
                'AI_CONFIG_ERROR',
            ],
            [
                Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 }),
                429,
                'AI_RATE_LIMITED',
            ],
            [new Error('Model backend unavailable'), 502, 'AI_UPSTREAM_ERROR'],
        ]) {
            globalThis.__MOCK_GENAI_HANDLER = {
                async sendMessageStream() {
                    throw mockErr
                },
            }
            const errRes = await chatPost(
                new Request('http://localhost/api/chat', {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ messages: [{ role: 'user', content: 'Test error' }] }),
                })
            )
            assert.equal(errRes.status, expectedStatus)
            const body = await errRes.json()
            assert.equal(body.code, expectedCode)
            assert.equal(body.error.includes('AIza'), false)
        }

        // 6. Rate limit 429 + Retry-After after 30 requests
        globalThis.__GEMINI_TEST_USER = { id: 'chat-rate-user' }
        globalThis.__MOCK_GENAI_HANDLER = {
            async sendMessageStream() {
                return {
                    stream: {
                        async *[Symbol.asyncIterator]() {
                            yield { text: () => 'ok' }
                        },
                    },
                }
            },
        }
        let lastRes
        for (let i = 0; i < 31; i++) {
            lastRes = await chatPost(
                new Request('http://localhost/api/chat', {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ messages: [{ role: 'user', content: 'Hi' }] }),
                })
            )
        }
        assert.equal(lastRes.status, 429)
        assert.ok(Number(lastRes.headers.get('Retry-After')) >= 1)
    } finally {
        if (prevKey === undefined) delete process.env.GEMINI_API_KEY
        else process.env.GEMINI_API_KEY = prevKey
    }
})

test('/api/gemini: passes mediaType on image parts, falls back across models, and maps upstream errors', async () => {
    resetRateLimitStore()
    const prevKey = process.env.GEMINI_API_KEY
    process.env.GEMINI_API_KEY = 'AIzaTestMockKeyValueForUnitTestingOnly'

    try {
        globalThis.__GEMINI_TEST_USER = { id: 'gemini-user-1' }
        const attempts = []

        globalThis.__MOCK_AI_GENERATE_TEXT = async (opts) => {
            attempts.push(opts)
            if (opts.model.modelName === 'gemini-3.5-flash-lite') {
                throw Object.assign(new Error('Model temporarily unavailable'), { status: 503 })
            }
            return { text: '{"ok":true}' }
        }

        const res = await geminiPost(
            new Request('http://localhost/api/gemini', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    prompt: 'Extract labs',
                    image: VALID_PNG_DATA_URL,
                }),
            })
        )
        assert.equal(res.status, 200)
        assert.deepEqual(await res.json(), { response: '{"ok":true}' })
        assert.equal(attempts.length, 2)
        assert.equal(attempts[0].model.modelName, 'gemini-3.5-flash-lite')
        assert.equal(attempts[1].model.modelName, 'gemini-3.8-flash')
        assert.equal(attempts[1].messages[0].content[1].type, 'image')
        assert.equal(attempts[1].messages[0].content[1].mediaType, 'image/png')

        // Error mapping
        globalThis.__MOCK_AI_GENERATE_TEXT = async () => {
            throw Object.assign(new Error('API key not valid. Please pass a valid API key.'), {
                status: 400,
            })
        }
        const cfgErrRes = await geminiPost(
            new Request('http://localhost/api/gemini', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ prompt: 'Hello' }),
            })
        )
        assert.equal(cfgErrRes.status, 503)
        assert.equal((await cfgErrRes.json()).code, 'AI_CONFIG_ERROR')
    } finally {
        if (prevKey === undefined) delete process.env.GEMINI_API_KEY
        else process.env.GEMINI_API_KEY = prevKey
    }
})

test('/api/analyze-stack: falls back across models, enforces strict schema, and maps upstream errors', async () => {
    resetRateLimitStore()
    const prevKey = process.env.GEMINI_API_KEY
    process.env.GEMINI_API_KEY = 'AIzaTestMockKeyValueForUnitTestingOnly'

    try {
        globalThis.__GEMINI_TEST_USER = { id: 'analyze-user-1' }

        const unknownKeyRes = await analyzePost(
            new Request('http://localhost/api/analyze-stack', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    supplements: [{ name: 'Creatine' }],
                    unexpected: true,
                }),
            })
        )
        assert.equal(unknownKeyRes.status, 400)

        const modelOrder = []
        globalThis.__MOCK_GENAI_HANDLER = {
            async generateContent({ model }) {
                modelOrder.push(model)
                if (model === 'gemini-3.5-flash-lite') {
                    throw new Error('Transient 503')
                }
                return { response: { text: () => '## Stack Analysis\nLooks solid.' } }
            },
        }

        const okRes = await analyzePost(
            new Request('http://localhost/api/analyze-stack', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    supplements: [{ name: 'Creatine', brand: 'Thorne', form: 'Powder', category: 'Performance' }],
                    goals: 'Strength',
                }),
            })
        )
        assert.equal(okRes.status, 200)
        assert.deepEqual(await okRes.json(), { result: '## Stack Analysis\nLooks solid.' })
        assert.deepEqual(modelOrder, ['gemini-3.5-flash-lite', 'gemini-3.8-flash'])

        globalThis.__MOCK_GENAI_HANDLER = {
            async generateContent() {
                throw Object.assign(new Error('quota exceeded'), { status: 429 })
            },
        }
        const rateRes = await analyzePost(
            new Request('http://localhost/api/analyze-stack', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ supplements: [{ name: 'Creatine' }] }),
            })
        )
        assert.equal(rateRes.status, 429)
        assert.equal((await rateRes.json()).code, 'AI_RATE_LIMITED')
    } finally {
        if (prevKey === undefined) delete process.env.GEMINI_API_KEY
        else process.env.GEMINI_API_KEY = prevKey
    }
})

test('Client callers propagate server error messages and never fall back to swallowed generic AI failure strings', () => {
    const stackCoachSrc = readRepoFile('src/components/library/stack-coach-drawer.tsx')
    assert.equal(
        stackCoachSrc.includes('Unable to generate a response right now. Please try again.'),
        false,
        'StackCoachDrawer must not hardcode swallowed generic failure string'
    )
    assert.match(stackCoachSrc, /buildStackCoachPayload/)
    assert.match(stackCoachSrc, /errData\?\.error/)

    const chatPageSrc = readRepoFile('src/app/chat/page.tsx')
    assert.match(chatPageSrc, /buildChatPagePayload/)
    assert.match(chatPageSrc, /errObj\?\.error/)

    const aiDialogSrc = readRepoFile('src/components/library/ai-analysis-dialog.tsx')
    assert.match(aiDialogSrc, /error instanceof Error && error\.message/)
    assert.equal(aiDialogSrc.includes('prose-invert'), false)

    for (const relPath of [
        'src/app/insights/page.tsx',
        'src/app/labs/page.tsx',
        'src/app/stack-builder/page.tsx',
        'src/app/research/[name]/page.tsx',
        'src/components/dashboard/handful-scanner.tsx',
        'src/components/dashboard/smart-recs.tsx',
        'src/components/dashboard/smart-timing.tsx',
        'src/components/dashboard/voice-logger.tsx',
        'src/components/dashboard/weekly-report.tsx',
    ]) {
        const src = readRepoFile(relPath)
        assert.match(
            src,
            /errData\?\.error|errPayload\?\.error/,
            `${relPath} must extract and surface server error messages`
        )
    }
})
