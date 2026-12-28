import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
    DEFAULT_SUPPLEMENT_COLOR,
    VEXA_SUPPLEMENT_COLORS,
    buildTimelineSlots,
    computeComplianceAlerts,
    computeLibraryStats,
    computeRecentSubjectiveAverage,
    filterSupplements,
    formatStackVersionDate,
    isSafeHttpUrl,
    normalizeInventory,
    normalizeSchedules,
    normalizeStackVersions,
    normalizeSupplement,
    normalizeSupplements,
    safeColorHex,
    safeResearchHref,
    unwrapJoinedSupplement,
} from '../src/lib/library-helpers.ts'

const ROOT = path.resolve(import.meta.dirname, '..')
const SRC_APP = path.join(ROOT, 'src', 'app')
const SRC_COMPONENTS = path.join(ROOT, 'src', 'components')

function walkFiles(dir, exts = ['.ts', '.tsx']) {
    const results = []
    if (!fs.existsSync(dir)) return results
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) {
            results.push(...walkFiles(full, exts))
        } else if (exts.some((ext) => entry.name.endsWith(ext))) {
            results.push(full)
        }
    }
    return results
}

function rel(filePath) {
    return path.relative(ROOT, filePath).replaceAll('\\', '/')
}

test('1. library-helpers handles null, undefined, and non-array payloads without throwing', () => {
    for (const bad of [null, undefined, {}, 123, 'bad', true]) {
        assert.deepEqual(normalizeSupplements(bad), [])
        assert.deepEqual(normalizeSchedules(bad), [])
        assert.deepEqual(normalizeInventory(bad), [])
        assert.deepEqual(normalizeStackVersions(bad), [])
        assert.deepEqual(filterSupplements(bad, 'creatine', 'All'), [])
        assert.equal(computeRecentSubjectiveAverage(bad, 'energy_score'), null)
        assert.deepEqual(buildTimelineSlots(bad), {
            Morning: [],
            Afternoon: [],
            Evening: [],
            Night: [],
        })
        assert.deepEqual(
            computeComplianceAlerts({
                inventory: bad,
                schedules: bad,
                supplements: bad,
            }),
            []
        )
        assert.deepEqual(
            computeLibraryStats({
                schedules: bad,
                inventory: bad,
                recentLogs: bad,
                recentScores: bad,
            }),
            {
                activeSchedulesCount: 0,
                adherencePct: null,
                avgEnergy: null,
                avgFocus: null,
                avgSleep: null,
                inventoryCapacityPct: null,
                lowStockCount: 0,
            }
        )
    }
})

test('2. normalizeSupplement & normalizeSupplements sanitize extreme pathological supplement fields', () => {
    const pathological = {
        id: null,
        name: null,
        brand: 123,
        category: undefined,
        color_hex: 'not-a-color',
        form: 456,
        notes: 789,
        reorder_url: 'javascript:alert(1)',
    }

    const normalized = normalizeSupplement(pathological)
    assert.deepEqual(normalized, {
        id: '',
        name: 'Unnamed Supplement',
        brand: '',
        category: 'General',
        color_hex: DEFAULT_SUPPLEMENT_COLOR,
        form: 'Supplement',
    })
    assert.equal('reorder_url' in normalized, false)
    assert.equal('notes' in normalized, false)
    assert.ok(VEXA_SUPPLEMENT_COLORS.includes(normalized.color_hex))

    const batch = normalizeSupplements([
        null,
        undefined,
        [],
        'str',
        pathological,
        {
            id: 'ok-1',
            name: '  Creatine  ',
            brand: 'Thorne',
            category: 'Recovery',
            color_hex: '#1B6B78',
            reorder_url: 'https://example.com/creatine',
        },
    ])
    assert.equal(batch.length, 2)
    assert.equal(batch[1].name, 'Creatine')
    assert.equal(batch[1].reorder_url, 'https://example.com/creatine')
})

test('3. PostgREST joins ([], [null], [Supplement], null) unwrap safely across schedules and inventory', () => {
    assert.equal(unwrapJoinedSupplement([]), null)
    assert.equal(unwrapJoinedSupplement([null]), null)
    assert.equal(unwrapJoinedSupplement(null), null)
    assert.equal(unwrapJoinedSupplement(undefined), null)
    assert.equal(unwrapJoinedSupplement('bad-join'), null)

    const joinedSupp = {
        id: 'sup-join-1',
        name: 'Glycine',
        brand: 123,
        category: undefined,
        color_hex: 'not-a-color',
    }
    const unwrapped = unwrapJoinedSupplement([joinedSupp])
    assert.equal(unwrapped?.id, 'sup-join-1')
    assert.equal(unwrapped?.name, 'Glycine')
    assert.equal(unwrapped?.brand, '')
    assert.equal(unwrapped?.color_hex, DEFAULT_SUPPLEMENT_COLOR)

    const schedules = normalizeSchedules([
        { id: 's-empty', supplements: [] },
        { id: 's-arr-null', supplements: [null] },
        { id: 's-null', supplements: null },
        {
            id: 's-valid',
            supplement_id: null,
            time_of_day: 'evening',
            dosage_unit: null,
            dosage_amount: 'NaN',
            is_active: 'not-bool',
            supplements: [joinedSupp],
        },
    ])
    assert.equal(schedules.length, 1)
    assert.equal(schedules[0].id, 's-valid')
    assert.equal(schedules[0].supplement_id, 'sup-join-1')
    assert.equal(schedules[0].dosage_amount, 1)
    assert.equal(schedules[0].is_active, true)

    const inventory = normalizeInventory([
        { id: 'i-empty', supplements: [] },
        { id: 'i-arr-null', supplements: [null] },
        { id: 'i-null', supplements: null },
        {
            id: 'i-valid',
            supplement_id: null,
            amount_remaining: -5,
            total_capacity: 'Infinity',
            low_stock_threshold: 'NaN',
            supplements: [joinedSupp],
        },
    ])
    assert.equal(inventory.length, 1)
    assert.equal(inventory[0].amount_remaining, 0)
    assert.equal(inventory[0].total_capacity, 0)
    assert.equal(inventory[0].low_stock_threshold, 5)
})

test('4. stack_snapshot_json & dates handle malformed JSON, null, {}, and invalid date strings', () => {
    const versions = normalizeStackVersions([
        null,
        { id: 'v1', version_name: null, is_active: true, created_at: 'not-a-date', stack_snapshot_json: 'invalid-json' },
        { id: 'v2', version_name: '', is_active: 0, created_at: '', stack_snapshot_json: null },
        { id: 'v3', version_name: 'Valid', is_active: 1, created_at: '2026-12-28T12:00:00Z', stack_snapshot_json: {} },
        {
            id: 'v4',
            version_name: 'Mixed',
            is_active: false,
            created_at: null,
            stack_snapshot_json: JSON.stringify({
                supplements: [null, 123, { name: null, amount: 5, frequency: null, time: '' }],
            }),
        },
    ])

    assert.equal(versions.length, 4)
    assert.deepEqual(versions[0].stack_snapshot_json, { supplements: [] })
    assert.deepEqual(versions[1].stack_snapshot_json, { supplements: [] })
    assert.deepEqual(versions[2].stack_snapshot_json, { supplements: [] })
    assert.deepEqual(versions[3].stack_snapshot_json, {
        supplements: [{ name: 'Unnamed Supplement', amount: '1 serving', frequency: 'Daily', time: 'morning' }],
    })

    assert.equal(formatStackVersionDate('not-a-date'), 'Unknown date')
    assert.equal(formatStackVersionDate(''), 'Unknown date')
    assert.equal(formatStackVersionDate(null), 'Unknown date')
    assert.equal(formatStackVersionDate(undefined), 'Unknown date')
    assert.notEqual(formatStackVersionDate('2026-12-28T12:00:00Z'), 'Unknown date')
})

test('5. subjective_scores ignores NaN, Infinity, null, negative, and zero while parsing valid numeric strings', () => {
    const scores = [
        null,
        { energy_score: 'NaN', focus_score: Infinity, sleep_score: -Infinity },
        { energy_score: null, focus_score: 0, sleep_score: -3 },
        { energy_score: '4.5', focus_score: '8', sleep_score: 7.5 },
        { energy_score: 5.5, focus_score: 'NaN', sleep_score: null },
    ]
    assert.equal(computeRecentSubjectiveAverage(scores, 'energy_score'), 5)
    assert.equal(computeRecentSubjectiveAverage(scores, 'focus_score'), 8)
    assert.equal(computeRecentSubjectiveAverage(scores, 'sleep_score'), 7.5)
    assert.equal(
        computeRecentSubjectiveAverage([{ energy_score: 'NaN', focus_score: Infinity, sleep_score: 0 }], 'energy_score'),
        null
    )
})

test('6. reorder_url, color_hex, and research href neutralize XSS and malformed values', () => {
    assert.equal(isSafeHttpUrl('javascript:alert(1)'), false)
    assert.equal(isSafeHttpUrl('  JAVASCRIPT:alert(1)  '), false)
    assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false)
    assert.equal(isSafeHttpUrl('vbscript:msgbox(1)'), false)
    assert.equal(isSafeHttpUrl('https://example.com'), true)
    assert.equal(isSafeHttpUrl('http://example.com/item?id=2'), true)

    assert.equal(safeColorHex('not-a-color'), DEFAULT_SUPPLEMENT_COLOR)
    assert.equal(safeColorHex('#12345'), DEFAULT_SUPPLEMENT_COLOR)
    assert.equal(safeColorHex('#E6623D'), '#E6623D')

    assert.equal(safeResearchHref(null), '/research/supplement')
    assert.equal(safeResearchHref('Vitamin D3 & K2'), '/research/Vitamin%20D3%20%26%20K2')
})

test('7. Regression probe: filterSupplements and buildTimelineSlots tolerate non-string runtime fields on direct calls', () => {
    assert.doesNotThrow(() => {
        const res = filterSupplements(
            [
                {
                    id: '1',
                    name: null,
                    brand: 123,
                    category: undefined,
                    color_hex: 'not-a-color',
                    form: 'Pill',
                },
            ],
            '123',
            'All'
        )
        assert.ok(Array.isArray(res))
    })

    assert.doesNotThrow(() => {
        const slots = buildTimelineSlots([
            {
                id: 's1',
                supplement_id: '1',
                time_of_day: 123,
                dosage_unit: 'g',
                dosage_amount: 5,
                is_active: true,
                supplements: {
                    id: '1',
                    name: 'Creatine',
                    brand: '',
                    category: 'General',
                    color_hex: '#7B1928',
                    form: 'Powder',
                },
            },
        ])
        assert.ok(slots && typeof slots === 'object')
    })
})

test('8. Regression probe: computeLibraryStats ignores null/non-object entries in recentLogs and inventory', () => {
    const summary = computeLibraryStats({
        schedules: [null],
        inventory: [null],
        recentLogs: [null],
        recentScores: [null],
    })
    assert.equal(summary.adherencePct, null, 'null entries in recentLogs should not count toward total logs')
    assert.equal(summary.lowStockCount, 0, 'null entries in inventory should not count as low stock')
})

test('9. Static audit across src/app/**/page.tsx and src/components/**/*.tsx for runtime & XSS hazards', () => {
    const pageFiles = walkFiles(SRC_APP).filter((f) => path.basename(f) === 'page.tsx')
    const componentFiles = walkFiles(SRC_COMPONENTS)
    const targetFiles = [...pageFiles, ...componentFiles]

    assert.ok(targetFiles.length >= 70, `Expected at least 70 page/component files, found ${targetFiles.length}`)

    const violations = []

    for (const file of targetFiles) {
        const content = fs.readFileSync(file, 'utf8')
        const lines = content.split(/\r?\n/)
        const fileRel = rel(file)

        // 9a. No html2canvas-pro usage
        if (/html2canvas-pro/i.test(content)) {
            violations.push(`${fileRel}: forbidden html2canvas-pro usage`)
        }

        // 9b. Every decodeURIComponent( must be inside a try block
        lines.forEach((line, i) => {
            if (/decodeURIComponent\(/.test(line)) {
                const windowBefore = lines.slice(Math.max(0, i - 5), i + 1).join('\n')
                if (!/\btry\s*\{/.test(windowBefore)) {
                    violations.push(`${fileRel}:${i + 1}: unguarded decodeURIComponent(`)
                }
            }
        })

        // 9c. Every localStorage. call must be inside a try block
        lines.forEach((line, i) => {
            if (/localStorage\./.test(line)) {
                const windowBefore = lines.slice(Math.max(0, i - 10), i + 1).join('\n')
                if (!/\btry\s*\{/.test(windowBefore)) {
                    violations.push(`${fileRel}:${i + 1}: raw localStorage without try/catch -> ${line.trim()}`)
                }
            }
        })

        // 9d. No .from('profiles') with .single() (must use .maybeSingle())
        if (/\.from\(\s*['"]profiles['"]\s*\)[\s\S]{0,250}?\.single\(/.test(content)) {
            violations.push(`${fileRel}: .from('profiles') uses .single() instead of .maybeSingle()`)
        }

        // 9e. Any window.open( must use a validated URL variable (not raw reorder_url / reorderUrl)
        lines.forEach((line, i) => {
            if (/window\.open\(/.test(line)) {
                if (!/safeReorderUrl/.test(line)) {
                    violations.push(`${fileRel}:${i + 1}: potentially unvalidated window.open( -> ${line.trim()}`)
                }
            }
        })

        // 9f. No unsafe href="javascript:..." or href="data:..."
        lines.forEach((line, i) => {
            if (/href\s*=\s*["']\s*(?:javascript|data|vbscript):/i.test(line)) {
                violations.push(`${fileRel}:${i + 1}: unsafe href protocol -> ${line.trim()}`)
            }
        })
    }

    // 9g. library/page.tsx must guard reorder_url with isSafeHttpUrl before href={reorderUrl}
    const libraryPage = fs.readFileSync(path.join(SRC_APP, 'library', 'page.tsx'), 'utf8')
    assert.match(libraryPage, /isSafeHttpUrl\(reorderUrl\)/)
    assert.doesNotMatch(libraryPage, /href=\{item\.supplements\.reorder_url\}/)

    assert.deepEqual(violations, [], `Static resilience violations found:\n${violations.join('\n')}`)
})
