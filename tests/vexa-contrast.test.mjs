import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const GLOBALS_CSS_PATH = path.resolve(import.meta.dirname, '../src/app/globals.css')

function parseCssTokens(cssText) {
    const rootMatch = cssText.match(/:root\s*\{([\s\S]*?)\}/)
    assert.ok(rootMatch, 'Could not find :root block in src/app/globals.css')
    const tokens = {}
    const propRegex = /(--[a-zA-Z0-9-]+)\s*:\s*([^;]+);/g
    let match
    while ((match = propRegex.exec(rootMatch[1])) !== null) {
        tokens[match[1]] = match[2].trim()
    }
    return tokens
}

function parseColor(colorStr) {
    const trimmed = colorStr.trim()
    if (trimmed.startsWith('#')) {
        const hex = trimmed.slice(1)
        if (hex.length === 3) {
            return {
                r: parseInt(hex[0] + hex[0], 16),
                g: parseInt(hex[1] + hex[1], 16),
                b: parseInt(hex[2] + hex[2], 16),
                a: 1,
            }
        }
        if (hex.length === 6) {
            return {
                r: parseInt(hex.slice(0, 2), 16),
                g: parseInt(hex.slice(2, 4), 16),
                b: parseInt(hex.slice(4, 6), 16),
                a: 1,
            }
        }
    }
    const rgbaMatch = trimmed.match(
        /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)$/i
    )
    if (rgbaMatch) {
        return {
            r: Number(rgbaMatch[1]),
            g: Number(rgbaMatch[2]),
            b: Number(rgbaMatch[3]),
            a: rgbaMatch[4] !== undefined ? Number(rgbaMatch[4]) : 1,
        }
    }
    throw new Error(`Unsupported CSS color format: ${colorStr}`)
}

function compositeOver(fgColor, bgColor) {
    const fg = typeof fgColor === 'string' ? parseColor(fgColor) : fgColor
    const bg = typeof bgColor === 'string' ? parseColor(bgColor) : bgColor
    const alpha = fg.a
    return {
        r: fg.r * alpha + bg.r * (1 - alpha),
        g: fg.g * alpha + bg.g * (1 - alpha),
        b: fg.b * alpha + bg.b * (1 - alpha),
        a: 1,
    }
}

function relativeLuminance(rgb) {
    const channel = (val) => {
        const srgb = val / 255
        return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b)
}

function contrastRatio(fgColor, bgColor) {
    const bg = compositeOver(bgColor, '#FFFFFF')
    const fg = compositeOver(fgColor, bg)
    const l1 = relativeLuminance(fg)
    const l2 = relativeLuminance(bg)
    const lighter = Math.max(l1, l2)
    const darker = Math.min(l1, l2)
    return (lighter + 0.05) / (darker + 0.05)
}

test('globals.css defines all 6 canonical VeXA palette tokens and semantic tokens', () => {
    const css = fs.readFileSync(GLOBALS_CSS_PATH, 'utf8')
    const tokens = parseCssTokens(css)

    assert.equal(tokens['--botanical-forest'].toUpperCase(), '#2D4B3A')
    assert.equal(tokens['--botanical-sage'].toUpperCase(), '#8C9C7E')
    assert.equal(tokens['--botanical-clay'].toUpperCase(), '#C79672')
    assert.equal(tokens['--botanical-ivory'].toUpperCase(), '#F6F1E5')
    assert.equal(tokens['--botanical-moss'].toUpperCase(), '#5A6E57')

    assert.equal(tokens['--vexa-glacier'].toUpperCase(), '#E4EBE0')
    assert.equal(tokens['--vexa-blush'].toUpperCase(), '#D5DFCE')
    assert.equal(tokens['--vexa-coral'].toUpperCase(), '#C79672')
    assert.equal(tokens['--vexa-ember'].toUpperCase(), '#9A3422')
    assert.equal(tokens['--vexa-wine'].toUpperCase(), '#2D4B3A')
    assert.equal(tokens['--vexa-cream'].toUpperCase(), '#F6F1E5')

    assert.equal(tokens['--background'].toUpperCase(), '#F6F1E5')
    assert.equal(tokens['--foreground'].toUpperCase(), '#2D4B3A')
    assert.equal(tokens['--destructive'].toUpperCase(), '#9A3422')
    assert.equal(tokens['--destructive-foreground'].toUpperCase(), '#FFFFFF')
    assert.equal(tokens['--destructive-text'].toUpperCase(), '#7D2A1B')
})

test('Core semantic foreground/background pairings satisfy WCAG 2.1 AA (>= 4.5:1)', () => {
    const css = fs.readFileSync(GLOBALS_CSS_PATH, 'utf8')
    const tokens = parseCssTokens(css)

    const aaTextPairs = [
        ['--foreground on --background (Wine on Cream)', tokens['--foreground'], tokens['--background'], 4.5],
        ['--card-foreground on --card (Wine on SoftCream)', tokens['--card-foreground'], tokens['--card'], 4.5],
        ['--primary-foreground on --primary (Cream on Wine)', tokens['--primary-foreground'], tokens['--primary'], 4.5],
        ['--secondary-foreground on --secondary (Wine on BlushTint)', tokens['--secondary-foreground'], tokens['--secondary'], 4.5],
        ['--accent-foreground on --accent (Wine on Glacier)', tokens['--accent-foreground'], tokens['--accent'], 4.5],
        ['--muted-foreground on --background (MutedWine on Cream)', tokens['--muted-foreground'], tokens['--background'], 4.5],
        ['--muted-foreground on --card (MutedWine on SoftCream)', tokens['--muted-foreground'], tokens['--card'], 4.5],
        ['--muted-foreground on --accent (MutedWine on Glacier)', tokens['--muted-foreground'], tokens['--accent'], 4.5],
        ['--muted-foreground on --vexa-blush (worst-case light gradient stop)', tokens['--muted-foreground'], tokens['--vexa-blush'], 4.5],
        ['--vexa-wine on --vexa-blush (Wine on Blush)', tokens['--vexa-wine'], tokens['--vexa-blush'], 4.5],
        ['--vexa-dark-wine on --vexa-coral (DarkWine on Coral)', tokens['--vexa-dark-wine'], tokens['--vexa-coral'], 4.5],
        ['--vexa-glacier on --vexa-ember (Glacier on Ember)', tokens['--vexa-glacier'], tokens['--vexa-ember'], 4.5],
        ['--vexa-glacier on --vexa-wine (Glacier on Wine)', tokens['--vexa-glacier'], tokens['--vexa-wine'], 4.5],
        ['--vexa-cream on --vexa-deep-ember (Cream on DeepEmber)', tokens['--vexa-cream'], tokens['--vexa-deep-ember'], 4.5],
        ['--vexa-glacier-teal on --background (GlacierTeal on Cream)', tokens['--vexa-glacier-teal'], tokens['--background'], 4.5],
        ['--vexa-glacier-teal on --accent (GlacierTeal on Glacier)', tokens['--vexa-glacier-teal'], tokens['--accent'], 4.5],
    ]

    for (const [label, fg, bg, minRatio] of aaTextPairs) {
        const ratio = contrastRatio(fg, bg)
        assert.ok(
            ratio >= minRatio,
            `${label} expected >= ${minRatio}:1, got ${ratio.toFixed(2)}:1`
        )
    }
})

test('Destructive text (#7D2A1B on light) and filled destructive button (#9A3422 + #FFFFFF) pass >= 4.5:1', () => {
    const css = fs.readFileSync(GLOBALS_CSS_PATH, 'utf8')
    const tokens = parseCssTokens(css)

    const destructiveOnCream = contrastRatio(tokens['--destructive-text'], tokens['--background'])
    const destructiveOnCard = contrastRatio(tokens['--destructive-text'], tokens['--card'])
    const destructiveOnGlacier = contrastRatio(tokens['--destructive-text'], tokens['--accent'])
    const filledDestructiveBtn = contrastRatio(tokens['--destructive-foreground'], tokens['--destructive'])

    assert.ok(destructiveOnCream >= 4.5, `--destructive-text on Cream: ${destructiveOnCream.toFixed(2)}:1`)
    assert.ok(destructiveOnCard >= 4.5, `--destructive-text on SoftCream: ${destructiveOnCard.toFixed(2)}:1`)
    assert.ok(destructiveOnGlacier >= 4.5, `--destructive-text on Glacier: ${destructiveOnGlacier.toFixed(2)}:1`)
    assert.ok(filledDestructiveBtn >= 4.5, `Filled destructive button: ${filledDestructiveBtn.toFixed(2)}:1`)

    // Rust (#9A3422) on Ivory (#F6F1E5) clears WCAG 2.1 AA (>= 4.5:1) directly
    const emberOnCream = contrastRatio(tokens['--vexa-ember'], tokens['--background'])
    assert.ok(emberOnCream >= 4.5, `Rust on Ivory expected >= 4.5, got ${emberOnCream.toFixed(2)}`)
})

test('Gradient worst-case stops satisfy WCAG 2.1 text contrast', () => {
    const css = fs.readFileSync(GLOBALS_CSS_PATH, 'utf8')
    const tokens = parseCssTokens(css)

    // Light editorial gradient: Glacier -> Cream -> Blush (worst stop: Blush)
    for (const fgToken of ['--vexa-wine', '--vexa-dark-wine', '--vexa-muted-wine']) {
        const ratio = contrastRatio(tokens[fgToken], tokens['--vexa-blush'])
        assert.ok(ratio >= 4.5, `Light gradient ${fgToken} on Blush: ${ratio.toFixed(2)}:1`)
    }

    // Dark Wine gradient: Wine -> DeepWine -> DarkWine (worst stop: Wine)
    for (const fgToken of ['--vexa-cream', '--vexa-glacier', '--vexa-blush']) {
        const ratio = contrastRatio(tokens[fgToken], tokens['--vexa-wine'])
        assert.ok(ratio >= 4.5, `Dark gradient ${fgToken} on Wine: ${ratio.toFixed(2)}:1`)
    }

    // Ember-to-Wine gradient (worst stop: Ember)
    for (const fg of [tokens['--vexa-glacier'], '#FFFFFF']) {
        const ratio = contrastRatio(fg, tokens['--vexa-ember'])
        assert.ok(ratio >= 4.5, `Ember gradient ${fg} on Ember: ${ratio.toFixed(2)}:1`)
    }
})

test('Non-text UI controls: input border, focus ring, and chart palette series meet WCAG 1.4.11 (>= 3.0:1 / >= 4.0:1)', () => {
    const css = fs.readFileSync(GLOBALS_CSS_PATH, 'utf8')
    const tokens = parseCssTokens(css)

    const inputOnCream = contrastRatio(tokens['--input'], tokens['--background'])
    const inputOnCard = contrastRatio(tokens['--input'], tokens['--card'])
    const ringOnCream = contrastRatio(tokens['--ring'], tokens['--background'])
    const ringOnCard = contrastRatio(tokens['--ring'], tokens['--card'])

    assert.ok(inputOnCream >= 3.0, `--input on Cream expected >= 3.0:1, got ${inputOnCream.toFixed(2)}:1`)
    assert.ok(inputOnCard >= 3.0, `--input on SoftCream expected >= 3.0:1, got ${inputOnCard.toFixed(2)}:1`)
    assert.ok(ringOnCream >= 3.0, `--ring on Cream expected >= 3.0:1, got ${ringOnCream.toFixed(2)}:1`)
    assert.ok(ringOnCard >= 3.0, `--ring on SoftCream expected >= 3.0:1, got ${ringOnCard.toFixed(2)}:1`)

    const chartTokens = ['--chart-1', '--chart-2', '--chart-3', '--chart-4', '--chart-5']
    for (const chartToken of chartTokens) {
        const onCream = contrastRatio(tokens[chartToken], tokens['--background'])
        const onCard = contrastRatio(tokens[chartToken], tokens['--card'])
        assert.ok(onCream >= 4.0, `${chartToken} on Cream expected >= 4.0:1, got ${onCream.toFixed(2)}:1`)
        assert.ok(onCard >= 4.0, `${chartToken} on SoftCream expected >= 4.0:1, got ${onCard.toFixed(2)}:1`)
    }
})
