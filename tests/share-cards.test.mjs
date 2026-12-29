import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')

function readRepoFile(relPath) {
    return fs.readFileSync(path.join(ROOT, relPath), 'utf8')
}

test('R5: ShareSummaryCard implements exact 1080x1920 canvas, 5-band vertical layout, and eager-decoded official SuppSync logos', () => {
    const cardSrc = readRepoFile('src/components/profile/share-summary-card.tsx')

    // Exact 1080x1920 canvas dimensions & metadata marker
    assert.match(cardSrc, /width:\s*['"]1080px['"]/)
    assert.match(cardSrc, /height:\s*['"]1920px['"]/)
    assert.match(cardSrc, /data-story-canvas=["']1080x1920["']/)

    // Official SuppSync logo assets with loading="eager" and decoding="sync"
    assert.match(
        cardSrc,
        /src=["']\/assets\/suppsync-logo-horizontal\.png["'][\s\S]*?loading=["']eager["'][\s\S]*?decoding=["']sync["']/
    )
    assert.match(
        cardSrc,
        /src=["']\/assets\/suppsync-app-icon\.png["'][\s\S]*?loading=["']eager["'][\s\S]*?decoding=["']sync["']/
    )

    // Balanced 5-band composition
    for (const band of [
        'brand-header',
        'identity',
        'metrics-centerpiece',
        'milestones',
        'footer',
    ]) {
        assert.match(
            cardSrc,
            new RegExp(`data-band=["']${band}["']`),
            `ShareSummaryCard must include ${band} band`
        )
    }

    assert.match(cardSrc, /Protocol Summary/)
    assert.match(cardSrc, /Level \{level\}/)
    assert.match(cardSrc, /7-Day Adherence/)
    assert.match(cardSrc, /<svg[\s\S]*?<circle[\s\S]*?strokeDasharray/)
    assert.match(cardSrc, /Streak Days/)
    assert.match(cardSrc, /Doses Logged/)
    assert.match(cardSrc, /Active Stack/)
    assert.match(cardSrc, /Lab Entries/)
    assert.match(cardSrc, /unlockedBadges\.slice\(0,\s*3\)/)
    assert.match(cardSrc, /Tracked with SuppSync/)

    // All 5 themes supported (Sage default + Morning, Afternoon, Evening, Night)
    for (const theme of ['sage', 'morning', 'afternoon', 'evening', 'night']) {
        assert.match(
            cardSrc,
            new RegExp(`\\b${theme}:\\s*\\{`),
            `STORY_THEME_SPECS must define ${theme} theme`
        )
    }
})

test('R5: ProfilePage exports 1080x1920 PNG explicitly, previews at 0.25 scale in 270x480 frame, and syncs wrappedTemplate to resolvedTheme', () => {
    const profileSrc = readRepoFile('src/app/profile/page.tsx')

    assert.match(profileSrc, /import\s+\{\s*useTheme\s*\}\s+from\s+['"]@\/components\/haven\/theme-context['"]/)
    assert.match(profileSrc, /import\s+\{\s*RESOLVED_THEMES,\s*type ResolvedTheme\s*\}\s+from\s+['"]@\/lib\/theme['"]/)
    assert.match(profileSrc, /import\s+\{\s*ShareSummaryCard,\s*STORY_THEME_SPECS\s*\}\s+from\s+['"]@\/components\/profile\/share-summary-card['"]/)

    // Explicit 1080x1920 toPng options
    assert.match(
        profileSrc,
        /toPng\(node,\s*\{[\s\S]*?width:\s*1080,[\s\S]*?height:\s*1920,[\s\S]*?pixelRatio:\s*1,[\s\S]*?cacheBust:\s*true,[\s\S]*?transform:\s*['"]scale\(1\)['"]/
    )

    // 270x480 preview frame + ShareSummaryCard at 0.25 scale
    assert.match(profileSrc, /w-\[270px\]\s+h-\[480px\]/)
    assert.match(profileSrc, /<ShareSummaryCard[\s\S]*?ref=\{wrappedRef\}[\s\S]*?theme=\{wrappedTemplate\}[\s\S]*?previewScale=\{0\.25\}/)

    // Sync wrappedTemplate with resolvedTheme when modal opens
    assert.match(
        profileSrc,
        /useEffect\(\(\)\s*=>\s*\{\s*if\s*\(showWrappedModal\)\s*\{\s*setWrappedTemplate\(resolvedTheme\)\s*\}\s*\},\s*\[showWrappedModal,\s*resolvedTheme\]\)/
    )

    // Export selector maps over RESOLVED_THEMES (Morning, Afternoon, Evening, Night)
    assert.match(profileSrc, /RESOLVED_THEMES\.map\(/)
})

test('R5: ShareStackCard and LibraryPage align compact stack sharing with official branding and resolvedTheme', () => {
    const stackCardSrc = readRepoFile('src/components/library/share-stack-card.tsx')
    const librarySrc = readRepoFile('src/app/library/page.tsx')

    assert.match(stackCardSrc, /data-share-stack-card=["']true["']/)
    assert.match(stackCardSrc, /STORY_THEME_SPECS/)
    assert.match(
        stackCardSrc,
        /src=["']\/assets\/suppsync-logo-horizontal\.png["'][\s\S]*?loading=["']eager["'][\s\S]*?decoding=["']sync["']/
    )
    assert.match(
        stackCardSrc,
        /src=["']\/assets\/suppsync-app-icon\.png["'][\s\S]*?loading=["']eager["'][\s\S]*?decoding=["']sync["']/
    )
    assert.match(stackCardSrc, /supplements\.slice\(0,\s*5\)/)
    assert.match(stackCardSrc, /supplements\.length\s*-\s*5/)
    assert.match(stackCardSrc, /Day Streak/)
    assert.match(stackCardSrc, /Adherence/)

    assert.match(librarySrc, /import\s+\{\s*ShareStackCard\s*\}\s+from\s+['"]@\/components\/library\/share-stack-card['"]/)
    assert.match(librarySrc, /import\s+\{\s*useTheme\s*\}\s+from\s+['"]@\/components\/haven\/theme-context['"]/)
    assert.match(librarySrc, /<ShareStackCard[\s\S]*?ref=\{shareCardRef\}[\s\S]*?theme=\{resolvedTheme\}/)
})

test('R2/R4: M4 profile and library files use semantic --hv-* tokens with zero hardcoded glass text-white/bg-white/backdrop-blur regressions', () => {
    const m4Files = [
        'src/components/profile/share-summary-card.tsx',
        'src/components/library/share-stack-card.tsx',
        'src/app/profile/page.tsx',
        'src/app/library/page.tsx',
        'src/components/profile/progress-photos.tsx',
        'src/components/library/add-schedule-dialog.tsx',
        'src/components/library/add-supplement-dialog.tsx',
        'src/components/library/barcode-scanner.tsx',
    ]

    for (const relPath of m4Files) {
        const content = readRepoFile(relPath)
        for (const forbidden of [
            /\btext-white(?:\/\d+)?\b/,
            /\bborder-white\/\d+/,
            /\bbg-white\/\[/,
            /backdrop-blur/,
            /dangerouslySetInnerHTML/,
            /SuppSync Member|@member/,
        ]) {
            assert.doesNotMatch(
                content,
                forbidden,
                `${relPath} must not contain ${forbidden}`
            )
        }
    }
})
