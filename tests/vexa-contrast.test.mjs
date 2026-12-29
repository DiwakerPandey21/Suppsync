import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const GLOBALS_CSS_PATH = path.resolve(import.meta.dirname, '../src/app/globals.css')
const HAVEN_CSS_PATH = path.resolve(import.meta.dirname, '../src/app/haven.css')
const LAYOUT_TSX_PATH = path.resolve(import.meta.dirname, '../src/app/layout.tsx')

function parseCssTokens(cssText) {
    const rootMatch = cssText.match(/:root\s*\{([\s\S]*?)\}/)
    assert.ok(rootMatch, 'Could not find :root block')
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
        /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9]*\.?[0-9]+))?\s*\)$/i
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

function contrastRatio(fgColor, bgColor, backdrop = '#d8d2c6') {
    const base = typeof bgColor === 'string' && bgColor.startsWith('rgba')
        ? compositeOver(bgColor, backdrop)
        : compositeOver(bgColor, '#ffffff')
    const fg = compositeOver(fgColor, base)
    const l1 = relativeLuminance(fg)
    const l2 = relativeLuminance(base)
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

test('haven.css and globals.css define Haven Glass tokens, import Manrope, and contain zero legacy VeXA/Botanical tokens', () => {
    const havenCss = fs.readFileSync(HAVEN_CSS_PATH, 'utf8')
    const globalsCss = fs.readFileSync(GLOBALS_CSS_PATH, 'utf8')
    const layoutTsx = fs.readFileSync(LAYOUT_TSX_PATH, 'utf8')

    const havenTokens = parseCssTokens(havenCss)
    const globalTokens = parseCssTokens(globalsCss)

    assert.match(havenTokens['--hv-grad'], /#e3fbb0[\s\S]*#8ef0d6[\s\S]*#3cc4b4/i)
    assert.equal(havenTokens['--hv-teal'].toLowerCase(), '#3cc4b4')
    assert.equal(havenTokens['--hv-mint'].toLowerCase(), '#7ee8d0')
    assert.equal(havenTokens['--hv-ink'].toLowerCase(), '#1b1d19')
    assert.equal(havenTokens['--hv-ink-grad'].toLowerCase(), '#1d3a35')
    assert.ok(havenTokens['--hv-glass'])
    assert.ok(havenTokens['--hv-glass-strong'])
    assert.ok(havenTokens['--hv-card'])
    assert.ok(havenTokens['--hv-line'])
    assert.ok(havenTokens['--hv-mute'])

    assert.match(globalsCss, /@import\s+["']\.\/haven\.css["'];/)
    assert.match(globalsCss, /--font-manrope/)
    assert.match(layoutTsx, /Manrope/)
    assert.match(layoutTsx, /--font-manrope/)

    const combinedCss = `${havenCss}\n${globalsCss}`
    assert.doesNotMatch(combinedCss, /--vexa-/i)
    assert.doesNotMatch(combinedCss, /--botanical-/i)
    assert.doesNotMatch(combinedCss, /#(?:F6F1E5|2D4B3A|9A3422|7B1928|FCF9F2)/i)
    assert.ok(globalTokens['--destructive-text'])
})

test('Haven strong-glass data surfaces and ink pairings satisfy WCAG 2.1 AA (>= 4.5:1)', () => {
    const havenCss = fs.readFileSync(HAVEN_CSS_PATH, 'utf8')
    const globalsCss = fs.readFileSync(GLOBALS_CSS_PATH, 'utf8')
    const havenTokens = parseCssTokens(havenCss)
    const globalTokens = parseCssTokens(globalsCss)

    const strongGlass = havenTokens['--hv-glass-strong']

    // Over real room fallback (#d8d2c6) and worst-case bright room highlight (#ffffff)
    assert.ok(contrastRatio('#ffffff', strongGlass, '#d8d2c6') >= 4.5)
    assert.ok(contrastRatio('#ffffff', strongGlass, '#ffffff') >= 4.5)

    // Muted text on strong glass (rgba(255,255,255,.82))
    assert.ok(contrastRatio('rgba(255, 255, 255, 0.82)', strongGlass, '#d8d2c6') >= 4.5)

    // Destructive text (#ffd0ca) on strong glass and filled destructive button
    assert.ok(contrastRatio(globalTokens['--destructive-text'], strongGlass, '#d8d2c6') >= 4.5)
    assert.ok(contrastRatio(globalTokens['--destructive-foreground'], globalTokens['--destructive']) >= 4.5)

    // Mint & lime accents on strong glass
    assert.ok(contrastRatio('#7ee8d0', strongGlass, '#d8d2c6') >= 4.5)
    assert.ok(contrastRatio('#e3fbb0', strongGlass, '#d8d2c6') >= 4.5)

    // Dark ink on white pills and on all 3 stops of --hv-grad
    assert.ok(contrastRatio(havenTokens['--hv-ink'], '#ffffff') >= 4.5)
    for (const stop of ['#e3fbb0', '#8ef0d6', '#3cc4b4']) {
        assert.ok(
            contrastRatio(havenTokens['--hv-ink-grad'], stop) >= 4.5,
            `--hv-ink-grad on ${stop} failed >= 4.5:1`
        )
    }
})

test('Glass blur budget & accessibility media queries are present in haven.css', () => {
    const havenCss = fs.readFileSync(HAVEN_CSS_PATH, 'utf8')
    assert.match(havenCss, /prefers-reduced-motion:\s*reduce/)
    assert.match(havenCss, /prefers-reduced-transparency:\s*reduce/)

    // Inner cards (.hv-card, .hv-tile, .hv-slider, .hv-scene) must not set backdrop-filter
    const innerCardMatch = havenCss.match(/\.hv-card\s*\{[^}]*\}/)
    assert.ok(innerCardMatch)
    assert.doesNotMatch(innerCardMatch[0], /backdrop-filter/)
})
