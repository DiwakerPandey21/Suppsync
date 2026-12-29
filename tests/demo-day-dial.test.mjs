import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import module from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = path.resolve(import.meta.dirname, '..')

// Resolve Next.js `@/*` path alias when running TS modules under Node's native test runner.
module.registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier.startsWith('@/')) {
            const relPath = specifier.slice(2)
            for (const candidate of [
                path.join(ROOT, 'src', `${relPath}.ts`),
                path.join(ROOT, 'src', `${relPath}.tsx`),
                path.join(ROOT, 'src', relPath),
            ]) {
                if (fs.existsSync(candidate)) {
                    return nextResolve(pathToFileURL(candidate).href, context)
                }
            }
        }
        return nextResolve(specifier, context)
    },
})

const {
    DEMO_COACH_QA,
    DEMO_DOSES,
    DEMO_SLOT_ORDER,
    buildDemoDayDialSlots,
    buildDemoHeatmapData,
    createInitialDemoTakenMap,
    resolveDemoCoachReply,
} = await import('../src/lib/demo-fixtures.ts')

function readRepoFile(relPath) {
    return fs.readFileSync(path.join(ROOT, relPath), 'utf8')
}

test('buildDemoDayDialSlots covers all 4 slots with consistent counts and nextDoses', () => {
    const initialMap = createInitialDemoTakenMap()
    const slots = buildDemoDayDialSlots(DEMO_DOSES, initialMap)

    assert.deepEqual(
        slots.map((s) => s.slot),
        ['Morning', 'Afternoon', 'Evening', 'Night']
    )
    assert.deepEqual(DEMO_SLOT_ORDER, ['Morning', 'Afternoon', 'Evening', 'Night'])

    let totalSum = 0
    let takenSum = 0

    for (const slotSummary of slots) {
        const expectedDoses = DEMO_DOSES.filter((d) => d.slot === slotSummary.slot)
        const expectedTaken = expectedDoses.filter((d) => Boolean(initialMap[d.id])).length

        assert.equal(slotSummary.total, expectedDoses.length)
        assert.equal(slotSummary.taken, expectedTaken)
        assert.equal(slotSummary.nextDoses.length, expectedDoses.length)
        assert.equal(
            slotSummary.nextDoses.filter((d) => d.taken).length,
            slotSummary.taken
        )

        for (const dose of slotSummary.nextDoses) {
            assert.equal(typeof dose.id, 'string')
            assert.equal(typeof dose.name, 'string')
            assert.equal(typeof dose.dosage, 'string')
            assert.equal(dose.taken, Boolean(initialMap[dose.id]))
        }

        totalSum += slotSummary.total
        takenSum += slotSummary.taken
    }

    assert.equal(totalSum, DEMO_DOSES.length)
    assert.equal(
        takenSum,
        DEMO_DOSES.filter((d) => d.defaultTaken).length
    )

    const emptySlots = buildDemoDayDialSlots(DEMO_DOSES, {})
    assert.equal(
        emptySlots.reduce((acc, s) => acc + s.taken, 0),
        0
    )
})

test('buildDemoHeatmapData returns 28 consecutive YYYY-MM-DD entries with bounded percentage (0..100)', () => {
    const data = buildDemoHeatmapData(80)
    assert.equal(data.length, 28)
    assert.equal(data[data.length - 1].percentage, 80)

    const dateRe = /^\d{4}-\d{2}-\d{2}$/
    for (let i = 0; i < data.length; i++) {
        const entry = data[i]
        assert.match(entry.date, dateRe)
        assert.ok(
            Number.isFinite(entry.percentage) &&
                entry.percentage >= 0 &&
                entry.percentage <= 100,
            `Bounded percentage expected at index ${i}, got ${entry.percentage}`
        )

        if (i > 0) {
            const [py, pm, pd] = data[i - 1].date.split('-').map(Number)
            const [cy, cm, cd] = entry.date.split('-').map(Number)
            const prevUtc = Date.UTC(py, pm - 1, pd)
            const currUtc = Date.UTC(cy, cm - 1, cd)
            assert.equal(
                currUtc - prevUtc,
                86_400_000,
                `Expected consecutive day between ${data[i - 1].date} and ${entry.date}`
            )
        }
    }

    const clampedLow = buildDemoHeatmapData(-25)
    assert.equal(clampedLow[clampedLow.length - 1].percentage, 0)

    const clampedHigh = buildDemoHeatmapData(145)
    assert.equal(clampedHigh[clampedHigh.length - 1].percentage, 100)
})

test('resolveDemoCoachReply returns deterministic non-empty local guidance without throwing', () => {
    for (const qa of DEMO_COACH_QA) {
        const first = resolveDemoCoachReply(qa.prompt)
        const second = resolveDemoCoachReply(qa.prompt)
        assert.equal(typeof first, 'string')
        assert.ok(first.trim().length > 0)
        assert.equal(first, second)
        assert.equal(first, qa.answer)
    }

    const arbitraryInputs = [
        '',
        '   ',
        'zinc and magnesium spacing',
        'best time for vitamin d3',
        'creatine timing',
        'sleep overlap check',
        'completely unrelated question ?! 123',
    ]

    for (const input of arbitraryInputs) {
        assert.doesNotThrow(() => {
            const reply = resolveDemoCoachReply(input)
            assert.equal(typeof reply, 'string')
            assert.ok(reply.trim().length > 0)
        })
    }
})

test('Static isolation: demo, landing, and ArcDial/DayDial files avoid Supabase, AI API routes, and WebGL', () => {
    const isolatedFiles = [
        'src/lib/demo-fixtures.ts',
        'src/app/demo/page.tsx',
        'src/components/landing/landing-page.tsx',
        'src/components/day-dial/day-dial.tsx',
        'src/components/day-dial/arc-dial.tsx',
    ]

    const forbiddenPatterns = [
        /@\/utils\/supabase/,
        /supabase\.auth/,
        /\/api\/chat/,
        /\/api\/gemini/,
        /\/api\/analyze-stack/,
        /getContext\(\s*['"]webgl/,
        /three/i,
    ]

    for (const relPath of isolatedFiles) {
        const content = readRepoFile(relPath)
        for (const pattern of forbiddenPatterns) {
            assert.doesNotMatch(
                content,
                pattern,
                `${relPath} must not reference ${pattern}`
            )
        }
    }

    assert.equal(fs.existsSync(path.join(ROOT, 'src/components/day-dial/day-dial-3d.tsx')), false)
    assert.equal(fs.existsSync(path.join(ROOT, 'src/components/day-dial/day-dial-svg.tsx')), false)
})

test('ArcDial implements Haven 270 deg dial, 31 ticks, 22px mint gradient glow, 700ms ease-out, reduced-motion jump, and sr-only summary', () => {
    const arcDial = readRepoFile('src/components/day-dial/arc-dial.tsx')
    const dayDial = readRepoFile('src/components/day-dial/day-dial.tsx')

    assert.match(arcDial, /arc\(-135,\s*135\)/)
    assert.match(arcDial, /length:\s*31/)
    assert.match(arcDial, /strokeWidth="22"/)
    assert.match(arcDial, /#3cc4b4/)
    assert.match(arcDial, /#8ef0d6/)
    assert.match(arcDial, /#e3fbb0/)
    assert.match(arcDial, /feGaussianBlur/)
    assert.match(arcDial, /ms\s*=\s*700/)
    assert.match(arcDial, /prefers-reduced-motion/)
    assert.match(arcDial, /hv-dial-btn/)
    assert.match(arcDial, /sr-only/)
    assert.match(dayDial, /<ArcDial\b/)
    assert.match(dayDial, /srSummary/)
})

test('Static isolation: footer links /demo and reads NEXT_PUBLIC_SUPPORT_EMAIL without hardcoded support@suppsync.ai', () => {
    const footer = readRepoFile('src/components/layout/footer.tsx')

    assert.match(footer, /\/demo/)
    assert.match(footer, /NEXT_PUBLIC_SUPPORT_EMAIL/)
    assert.doesNotMatch(footer, /support@suppsync\.ai/i)
})
