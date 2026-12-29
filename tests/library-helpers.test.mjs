import test from 'node:test'
import assert from 'node:assert/strict'

import {
    DEFAULT_SUPPLEMENT_COLOR,
    HAVEN_SUPPLEMENT_COLORS,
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

test('isSafeHttpUrl rejects unsafe protocols and accepts http/https', () => {
    const cases = [
        ['https://example.com/buy', true],
        ['  http://shop.example.org/item?id=1  ', true],
        ['javascript:alert(1)', false],
        ['JAVASCRIPT:void(0)', false],
        ['data:text/html,<script>alert(1)</script>', false],
        ['vbscript:msgbox(1)', false],
        ['/relative/path', false],
        ['', false],
        [null, false],
        [undefined, false],
        [123, false],
    ]
    for (const [input, expected] of cases) {
        assert.equal(isSafeHttpUrl(input), expected, `URL case: ${String(input)}`)
    }
})

test('safeColorHex accepts 3/6 digit hex and falls back to Haven default', () => {
    assert.equal(safeColorHex('#3cc4b4'), '#3cc4b4')
    assert.equal(safeColorHex(' #abc '), '#abc')
    assert.equal(safeColorHex('not-a-color'), DEFAULT_SUPPLEMENT_COLOR)
    assert.equal(safeColorHex(null), DEFAULT_SUPPLEMENT_COLOR)
    assert.equal(DEFAULT_SUPPLEMENT_COLOR, '#3cc4b4')
    assert.ok(HAVEN_SUPPLEMENT_COLORS.includes(DEFAULT_SUPPLEMENT_COLOR))
})

test('safeResearchHref encodes valid names and falls back on null/blank', () => {
    assert.equal(safeResearchHref('Creatine Monohydrate'), '/research/Creatine%20Monohydrate')
    assert.equal(safeResearchHref(null), '/research/supplement')
    assert.equal(safeResearchHref('   '), '/research/supplement')
})

test('normalizeSupplements handles empty, valid, and malformed/legacy rows', () => {
    assert.deepEqual(normalizeSupplements(null), [])
    assert.deepEqual(normalizeSupplements(undefined), [])
    assert.deepEqual(normalizeSupplements([]), [])

    const normalized = normalizeSupplements([
        null,
        'bad-row',
        ['nested-array'],
        {
            id: 42,
            name: null,
            brand: null,
            category: '',
            color_hex: 'invalid',
            form: undefined,
            reorder_url: 'javascript:alert(1)',
            notes: '  Take with food  ',
        },
        {
            id: 'sup-2',
            name: 'Creatine',
            brand: 'Thorne',
            category: 'Recovery',
            color_hex: '#445642',
            form: 'Powder',
            reorder_url: 'https://example.com/creatine',
        },
    ])

    assert.equal(normalized.length, 2)
    assert.deepEqual(normalized[0], {
        id: '42',
        name: 'Unnamed Supplement',
        brand: '',
        category: 'General',
        color_hex: DEFAULT_SUPPLEMENT_COLOR,
        form: 'Supplement',
        notes: 'Take with food',
    })
    assert.equal('reorder_url' in normalized[0], false)
    assert.equal(normalized[1].reorder_url, 'https://example.com/creatine')
    assert.equal(normalizeSupplement([]), null)
})

test('unwrapJoinedSupplement & normalizeSchedules handle array-wrapped [Supplement] and [] PostgREST joins', () => {
    assert.equal(unwrapJoinedSupplement([]), null)
    assert.equal(unwrapJoinedSupplement(null), null)

    const validSup = {
        id: 'sup-1',
        name: 'Magnesium Glycinate',
        brand: 'Pure',
        category: 'Sleep',
        color_hex: '#2D4B3A',
        form: 'Capsule',
    }
    const unwrapped = unwrapJoinedSupplement([validSup])
    assert.equal(unwrapped?.name, 'Magnesium Glycinate')

    const schedules = normalizeSchedules([
        null,
        { id: 'drop-empty-join', supplements: [] },
        { id: 'drop-null-join', supplements: null },
        {
            id: 'sched-array-join',
            supplement_id: null,
            time_of_day: null,
            dosage_unit: '',
            dosage_amount: 'NaN',
            is_active: null,
            supplements: [{ id: 's1', name: null, brand: null, category: null, color_hex: null, form: null }],
        },
        {
            id: 'sched-object-join',
            supplement_id: 'sup-1',
            time_of_day: 'Evening',
            dosage_unit: 'mg',
            dosage_amount: '400',
            is_active: false,
            supplements: validSup,
        },
    ])

    assert.equal(schedules.length, 2)
    assert.equal(schedules[0].id, 'sched-array-join')
    assert.equal(schedules[0].supplement_id, 's1')
    assert.equal(schedules[0].time_of_day, 'morning')
    assert.equal(schedules[0].dosage_unit, 'serving')
    assert.equal(schedules[0].dosage_amount, 1)
    assert.equal(schedules[0].is_active, true)
    assert.equal(schedules[0].supplements.name, 'Unnamed Supplement')

    assert.equal(schedules[1].dosage_amount, 400)
    assert.equal(schedules[1].is_active, false)
    assert.equal(schedules[1].supplements.name, 'Magnesium Glycinate')
})

test('normalizeInventory handles array-wrapped joins, [] joins, unsafe URLs, and low_stock_threshold ?? 5', () => {
    const inventory = normalizeInventory([
        { id: 'inv-drop', supplements: [] },
        {
            id: 'inv-legacy',
            amount_remaining: '3',
            total_capacity: '30',
            unit: null,
            low_stock_threshold: null,
            supplements: [
                {
                    id: 'sup-legacy',
                    name: null,
                    reorder_url: 'javascript:alert(document.cookie)',
                },
            ],
        },
        {
            id: 'inv-ok',
            amount_remaining: 10,
            total_capacity: 60,
            unit: 'capsules',
            low_stock_threshold: 12,
            supplements: {
                id: 'sup-ok',
                name: 'Omega-3',
                reorder_url: 'https://example.org/omega3',
            },
        },
    ])

    assert.equal(inventory.length, 2)
    assert.equal(inventory[0].low_stock_threshold, 5)
    assert.equal(inventory[0].amount_remaining, 3)
    assert.equal(inventory[0].total_capacity, 30)
    assert.equal(inventory[0].unit, 'servings')
    assert.equal(inventory[0].supplements.name, 'Unnamed Supplement')
    assert.equal(inventory[0].supplements.reorder_url, undefined)

    assert.equal(inventory[1].low_stock_threshold, 12)
    assert.equal(inventory[1].supplements.reorder_url, 'https://example.org/omega3')
})

test('normalizeStackVersions and formatStackVersionDate handle invalid dates, nulls, and JSON string snapshots', () => {
    const versions = normalizeStackVersions([
        null,
        {
            id: 'ver-1',
            version_name: null,
            is_active: 1,
            created_at: null,
            stack_snapshot_json: null,
        },
        {
            id: 'ver-2',
            version_name: 'Spring Cut',
            is_active: false,
            created_at: 'not-a-date',
            stack_snapshot_json: JSON.stringify({
                supplements: [null, { name: null, amount: '', frequency: null, time: null }],
            }),
        },
        {
            id: 'ver-3',
            version_name: 'Broken JSON',
            is_active: false,
            created_at: '2026-12-01T10:00:00.000Z',
            stack_snapshot_json: '{bad json',
        },
    ])

    assert.equal(versions.length, 3)
    assert.equal(versions[0].version_name, 'Untitled Snapshot')
    assert.deepEqual(versions[0].stack_snapshot_json, { supplements: [] })
    assert.equal(formatStackVersionDate(versions[0].created_at), 'Unknown date')

    assert.equal(formatStackVersionDate(versions[1].created_at), 'Unknown date')
    assert.deepEqual(versions[1].stack_snapshot_json.supplements, [
        {
            name: 'Unnamed Supplement',
            amount: '1 serving',
            frequency: 'Daily',
            time: 'morning',
        },
    ])

    assert.deepEqual(versions[2].stack_snapshot_json, { supplements: [] })
    assert.notEqual(formatStackVersionDate(versions[2].created_at), 'Unknown date')
})

test('filterSupplements handles null/malformed names, query matching, and goal categories', () => {
    const supplements = normalizeSupplements([
        { id: '1', name: null, brand: 'BrandA', category: 'Sleep Aid' },
        { id: '2', name: 'Creatine', brand: null, category: 'Recovery & Amino' },
        { id: '3', name: 'L-Theanine', brand: 'Nootropics', category: 'Cognitive Focus' },
        { id: '4', name: 'Ashwagandha', brand: 'HerbCo', category: 'Adaptogen' },
        { id: '5', name: 'Vitamin D3', brand: 'Pure', category: 'Vitamin' },
    ])

    assert.equal(filterSupplements(supplements, '').length, 5)
    assert.equal(filterSupplements(supplements, 'unnamed').length, 1)
    assert.equal(filterSupplements(supplements, 'creat').length, 1)
    assert.equal(filterSupplements(supplements, '', 'Sleep').map((s) => s.id).join(','), '1')
    assert.equal(filterSupplements(supplements, '', 'Recovery').map((s) => s.id).join(','), '2')
    assert.equal(filterSupplements(supplements, '', 'Focus').map((s) => s.id).join(','), '3')
    assert.equal(filterSupplements(supplements, '', 'Stress').map((s) => s.id).join(','), '4')
    assert.equal(filterSupplements(supplements, '', 'Longevity').map((s) => s.id).join(','), '5')
})

test('computeRecentSubjectiveAverage and computeLibraryStats handle numeric strings, NaN, nulls, and empty data', () => {
    const scores = [
        { energy_score: '8', focus_score: NaN, sleep_score: null },
        { energy_score: 6, focus_score: '0', sleep_score: '7.5' },
        { energy_score: 'invalid', focus_score: '9', sleep_score: undefined },
    ]
    assert.equal(computeRecentSubjectiveAverage(scores, 'energy_score'), 7)
    assert.equal(computeRecentSubjectiveAverage(scores, 'focus_score'), 9)
    assert.equal(computeRecentSubjectiveAverage(scores, 'sleep_score'), 7.5)
    assert.equal(computeRecentSubjectiveAverage([], 'energy_score'), null)

    const emptyStats = computeLibraryStats({
        schedules: [],
        inventory: [],
        recentLogs: [],
        recentScores: [],
    })
    assert.deepEqual(emptyStats, {
        activeSchedulesCount: 0,
        adherencePct: null,
        avgEnergy: null,
        avgFocus: null,
        avgSleep: null,
        inventoryCapacityPct: null,
        lowStockCount: 0,
    })

    const stats = computeLibraryStats({
        schedules: normalizeSchedules([
            { id: '1', is_active: true, supplements: { id: 's1', name: 'A' } },
            { id: '2', is_active: false, supplements: { id: 's2', name: 'B' } },
        ]),
        inventory: normalizeInventory([
            {
                id: 'i1',
                amount_remaining: 4,
                total_capacity: 20,
                low_stock_threshold: null, // defaults to 5 -> low stock!
                supplements: { id: 's1', name: 'A' },
            },
            {
                id: 'i2',
                amount_remaining: 16,
                total_capacity: 20,
                low_stock_threshold: 5,
                supplements: { id: 's2', name: 'B' },
            },
        ]),
        recentLogs: [{ status: 'taken' }, { status: 'missed' }, { status: 'taken' }, { status: null }],
        recentScores: scores,
    })

    assert.deepEqual(stats, {
        activeSchedulesCount: 1,
        adherencePct: 50,
        avgEnergy: 7,
        avgFocus: 9,
        avgSleep: 7.5,
        inventoryCapacityPct: 50,
        lowStockCount: 1,
    })
})

test('computeComplianceAlerts and buildTimelineSlots respect threshold ?? 5 and group timings cleanly', () => {
    const supplements = normalizeSupplements([
        { id: 's1', name: null },
        { id: 's2', name: 'Creatine' },
        { id: 's3', name: 'Magnesium' },
    ])
    const schedules = normalizeSchedules([
        { id: 'sc1', supplement_id: 's1', time_of_day: 'Breakfast AM', supplements: { id: 's1', name: null } },
        { id: 'sc2', supplement_id: 's2', time_of_day: 'Pre-Workout', supplements: { id: 's2', name: 'Creatine' } },
        { id: 'sc3', supplement_id: 's2', time_of_day: 'Post-Workout', supplements: { id: 's2', name: 'Creatine' } },
        { id: 'sc4', supplement_id: 's2', time_of_day: 'Bedtime', supplements: { id: 's2', name: 'Creatine' } },
    ])
    const inventory = normalizeInventory([
        {
            id: 'inv1',
            supplement_id: 's1',
            amount_remaining: 5,
            total_capacity: 30,
            low_stock_threshold: null,
            supplements: [{ id: 's1', name: null }],
        },
    ])

    const alerts = computeComplianceAlerts({ inventory, schedules, supplements })
    assert.deepEqual(alerts, [
        {
            title: 'Low Stock: Unnamed Supplement',
            body: 'Only 5 servings remaining.',
            tone: 'amber',
        },
        {
            title: 'Unscheduled: Magnesium',
            body: 'Add a daily schedule so it appears on your checklist.',
            tone: 'glacier',
        },
    ])

    const slots = buildTimelineSlots(schedules)
    assert.equal(slots.Morning.length, 1)
    assert.equal(slots.Afternoon.length, 1)
    assert.equal(slots.Evening.length, 1)
    assert.equal(slots.Night.length, 1)
})
