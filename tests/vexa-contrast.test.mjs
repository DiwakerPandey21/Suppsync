import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const GLOBALS_CSS_PATH = path.resolve(import.meta.dirname, '../src/app/globals.css')
const HAVEN_CSS_PATH = path.resolve(import.meta.dirname, '../src/app/haven.css')
const LAYOUT_TSX_PATH = path.resolve(import.meta.dirname, '../src/app/layout.tsx')

const THEMES = ['morning', 'afternoon', 'evening', 'night']

function parseCssBlockTokens(cssText, blockRegex) {
    const match = cssText.match(blockRegex)
    assert.ok(match, `Could not find block matching ${blockRegex}`)
    const tokens = {}
    const propRegex = /(--[a-zA-Z0-9-]+|color-scheme)\s*:\s*([^;]+);/g
    let propMatch
    while ((propMatch = propRegex.exec(match[1])) !== null) {
        tokens[propMatch[1]] = propMatch[2].trim()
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

function contrastRatio(fgColor, surfaceStack) {
    let base = parseColor('#ffffff')
    const stack = Array.isArray(surfaceStack) ? surfaceStack : [surfaceStack]
    for (let i = 0; i < stack.length; i++) {
        base = i === 0 ? parseColor(stack[0]) : compositeOver(stack[i], base)
    }
    const fg = compositeOver(fgColor, base)
    const l1 = relativeLuminance(fg)
    const l2 = relativeLuminance(base)
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

test('haven.css and globals.css define Haven Glass 4-theme tokens, Outfit + Plus Jakarta Sans + JetBrains Mono fonts, and zero legacy tokens', () => {
    const havenCss = fs.readFileSync(HAVEN_CSS_PATH, 'utf8')
    const globalsCss = fs.readFileSync(GLOBALS_CSS_PATH, 'utf8')
    const layoutTsx = fs.readFileSync(LAYOUT_TSX_PATH, 'utf8')

    const havenTokens = parseCssBlockTokens(havenCss, /:root\s*\{([\s\S]*?)\}/)
    const globalTokens = parseCssBlockTokens(globalsCss, /:root\s*\{([\s\S]*?)\}/)

    assert.match(havenTokens['--hv-grad'], /#e3fbb0[\s\S]*#8ef0d6[\s\S]*#3cc4b4/i)
    assert.equal(havenTokens['--hv-teal'].toLowerCase(), '#3cc4b4')
    assert.equal(havenTokens['--hv-mint'].toLowerCase(), '#7ee8d0')
    assert.equal(havenTokens['--hv-ink'].toLowerCase(), '#1b1d19')
    assert.equal(havenTokens['--hv-ink-grad'].toLowerCase(), '#1d3a35')

    for (const theme of THEMES) {
        const themeTokens = parseCssBlockTokens(
            havenCss,
            new RegExp(`html\\[data-theme=["']${theme}["']\\]\\s*\\{([\\s\\S]*?)\\}`)
        )
        for (const reqToken of [
            '--hv-bg-scrim',
            '--hv-glass',
            '--hv-glass-strong',
            '--hv-card',
            '--hv-line',
            '--hv-pill-bg',
            '--hv-pill-border',
            '--hv-text',
            '--hv-mute',
            '--hv-accent-ink',
            '--hv-accent-warm',
            '--hv-btn-bg',
            '--hv-btn-ink',
            '--hv-glow',
            'color-scheme',
        ]) {
            assert.ok(themeTokens[reqToken], `${theme} theme missing ${reqToken}`)
        }
    }

    assert.match(globalsCss, /@import\s+["']\.\/haven\.css["'];/)
    assert.match(globalsCss, /--font-display/)
    assert.match(globalsCss, /--font-sans/)
    assert.match(globalsCss, /--font-mono/)
    assert.match(layoutTsx, /Outfit/)
    assert.match(layoutTsx, /Plus_Jakarta_Sans/)
    assert.match(layoutTsx, /JetBrains_Mono/)

    const combinedCss = `${havenCss}\n${globalsCss}`
    assert.doesNotMatch(combinedCss, /--vexa-/i)
    assert.doesNotMatch(combinedCss, /--botanical-/i)
    assert.doesNotMatch(combinedCss, /#(?:F6F1E5|2D4B3A|9A3422|7B1928|FCF9F2)/i)
    assert.ok(globalTokens['--destructive-text'])
})

test('All 4 time-of-day themes satisfy WCAG 2.1 AA (>= 4.5:1) on --hv-glass, --hv-glass-strong, and --hv-card over both #ffffff and #1b1d19 backdrops', () => {
    const havenCss = fs.readFileSync(HAVEN_CSS_PATH, 'utf8')
    const havenRoot = parseCssBlockTokens(havenCss, /:root\s*\{([\s\S]*?)\}/)

    for (const theme of THEMES) {
        const t = parseCssBlockTokens(
            havenCss,
            new RegExp(`html\\[data-theme=["']${theme}["']\\]\\s*\\{([\\s\\S]*?)\\}`)
        )

        const surfaces = [
            ['glass', [t['--hv-glass']]],
            ['glass-strong', [t['--hv-glass-strong']]],
            ['card-over-glass', [t['--hv-glass'], t['--hv-card']]],
        ]

        const inks = [
            ['--hv-text', t['--hv-text']],
            ['--hv-mute', t['--hv-mute']],
            ['--hv-accent-ink', t['--hv-accent-ink']],
            ['--hv-accent-warm', t['--hv-accent-warm']],
            ['--hv-destructive-text', t['--hv-destructive-text']],
        ]

        for (const backdrop of ['#ffffff', '#1b1d19']) {
            for (const [surfaceName, layers] of surfaces) {
                for (const [inkName, inkColor] of inks) {
                    const ratio = contrastRatio(inkColor, [backdrop, ...layers])
                    assert.ok(
                        ratio >= 4.5,
                        `[${theme}] ${inkName} (${inkColor}) on ${surfaceName} over ${backdrop} had contrast ${ratio.toFixed(2)}:1 < 4.5:1`
                    )
                }
            }
        }

        const btnContrast = contrastRatio(t['--hv-btn-ink'], [t['--hv-btn-bg']])
        assert.ok(
            btnContrast >= 4.5,
            `[${theme}] --hv-btn-ink on --hv-btn-bg had contrast ${btnContrast.toFixed(2)}:1 < 4.5:1`
        )
    }

    // Dark ink on white pills and on all 3 stops of --hv-grad
    assert.ok(contrastRatio(havenRoot['--hv-ink'], ['#ffffff']) >= 4.5)
    for (const stop of ['#e3fbb0', '#8ef0d6', '#3cc4b4']) {
        assert.ok(
            contrastRatio(havenRoot['--hv-ink-grad'], [stop]) >= 4.5,
            `--hv-ink-grad on ${stop} failed >= 4.5:1`
        )
    }
})

test('Glass blur budget, night glow, and accessibility media queries are present in haven.css', () => {
    const havenCss = fs.readFileSync(HAVEN_CSS_PATH, 'utf8')
    assert.match(havenCss, /prefers-reduced-motion:\s*reduce/)
    assert.match(havenCss, /prefers-reduced-transparency:\s*reduce/)
    assert.match(havenCss, /html\[data-theme=["']night["']\]/)

    // Inner cards (.hv-card) must not set backdrop-filter
    const innerCardMatch = havenCss.match(/\.hv-card\s*\{[^}]*\}/)
    assert.ok(innerCardMatch)
    assert.doesNotMatch(innerCardMatch[0], /backdrop-filter/)
})
