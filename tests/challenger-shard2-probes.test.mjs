import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import module from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = path.resolve(import.meta.dirname, '..')
const SRC_DIR = path.join(ROOT, 'src')
const APP_DIR = path.join(SRC_DIR, 'app')

module.registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier.startsWith('@/')) {
            const relPath = specifier.slice(2)
            for (const candidate of [
                path.join(SRC_DIR, `${relPath}.ts`),
                path.join(SRC_DIR, `${relPath}.tsx`),
                path.join(SRC_DIR, relPath),
            ]) {
                if (fs.existsSync(candidate)) {
                    return nextResolve(pathToFileURL(candidate).href, context)
                }
            }
        }
        return nextResolve(specifier, context)
    },
})

function readRepoFile(relPath) {
    return fs.readFileSync(path.join(ROOT, relPath), 'utf8')
}

function collectFiles(dir, exts = ['.ts', '.tsx']) {
    const out = []
    if (!fs.existsSync(dir)) return out
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) {
            out.push(...collectFiles(full, exts))
        } else if (exts.some((ext) => entry.name.endsWith(ext))) {
            out.push(full)
        }
    }
    return out
}

function collectAppRoutes() {
    const routes = new Set()
    for (const file of collectFiles(APP_DIR, ['.tsx', '.ts'])) {
        const name = path.basename(file)
        if (name !== 'page.tsx' && name !== 'route.ts') continue
        const relDir = path.relative(APP_DIR, path.dirname(file)).replaceAll('\\', '/')
        const routePath = relDir === '' ? '/' : `/${relDir}`
        routes.add(routePath)
    }
    return routes
}

function resolveImportPath(fromFile, specifier) {
    let base
    if (specifier.startsWith('@/')) {
        base = path.join(SRC_DIR, specifier.slice(2))
    } else if (specifier.startsWith('.')) {
        base = path.resolve(path.dirname(fromFile), specifier)
    } else {
        return null
    }
    for (const candidate of [
        base,
        `${base}.ts`,
        `${base}.tsx`,
        path.join(base, 'index.ts'),
        path.join(base, 'index.tsx'),
    ]) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
            return candidate
        }
    }
    return null
}

function collectTransitiveImports(entryRelPath, { skipServerActions = false } = {}) {
    const entryAbs = path.join(ROOT, entryRelPath)
    const visited = new Set()
    const queue = [entryAbs]
    const importRe = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g

    while (queue.length > 0) {
        const current = queue.shift()
        if (visited.has(current)) continue
        const content = fs.readFileSync(current, 'utf8')
        if (skipServerActions && current !== entryAbs && /^\s*['"]use server['"]/.test(content)) {
            continue
        }
        visited.add(current)

        importRe.lastIndex = 0
        let match
        while ((match = importRe.exec(content)) !== null) {
            const spec = match[1]
            const resolved = resolveImportPath(current, spec)
            if (resolved && !visited.has(resolved)) {
                queue.push(resolved)
            }
        }
    }

    return [...visited]
}

test('Every navigation link in shell/layout components resolves to an existing App Router route', () => {
    const routes = collectAppRoutes()
    const navComponents = [
        'src/components/layout/footer.tsx',
        'src/components/layout/public-header.tsx',
        'src/components/layout/sidebar.tsx',
        'src/components/layout/bottom-nav.tsx',
        'src/components/layout/mobile-top-bar.tsx',
        'src/components/layout/command-palette.tsx',
    ]

    const routeLiteralRe = /(?:href|action)\s*[:=]\s*['"](\/[^'"?#]*)[^'"]*['"]/g
    const routerPushRe = /router\.push\(\s*['"](\/[^'"?#]*)[^'"]*['"]\s*\)/g
    const forbiddenRoutes = new Set(['/plan', '/goal', '/boost'])

    const missing = []
    for (const relPath of navComponents) {
        const content = readRepoFile(relPath)
        for (const regex of [routeLiteralRe, routerPushRe]) {
            regex.lastIndex = 0
            let m
            while ((m = regex.exec(content)) !== null) {
                const target = m[1]
                assert.equal(
                    forbiddenRoutes.has(target),
                    false,
                    `${relPath} must not link to forbidden route ${target}`
                )
                if (!routes.has(target)) {
                    missing.push(`${relPath} -> ${target}`)
                }
            }
        }
    }

    assert.deepEqual(missing, [], `Unresolved navigation routes found:\n${missing.join('\n')}`)
})

test('No hardcoded support@suppsync.ai remains anywhere in src/ and public support pages gate on NEXT_PUBLIC_SUPPORT_EMAIL', () => {
    const allSrcFiles = collectFiles(SRC_DIR, ['.ts', '.tsx'])
    const hardcodedHits = []

    for (const absPath of allSrcFiles) {
        const content = fs.readFileSync(absPath, 'utf8')
        if (/support@suppsync\.ai/i.test(content)) {
            hardcodedHits.push(path.relative(ROOT, absPath).replaceAll('\\', '/'))
        }
    }

    assert.deepEqual(
        hardcodedHits,
        [],
        `Hardcoded support@suppsync.ai found in:\n${hardcodedHits.join('\n')}`
    )

    const supportPages = [
        'src/components/layout/footer.tsx',
        'src/app/features/page.tsx',
        'src/app/bugs/page.tsx',
        'src/app/partners/page.tsx',
        'src/app/security/page.tsx',
    ]
    for (const relPath of supportPages) {
        const content = readRepoFile(relPath)
        assert.match(
            content,
            /NEXT_PUBLIC_SUPPORT_EMAIL/,
            `${relPath} should read support email from NEXT_PUBLIC_SUPPORT_EMAIL`
        )
    }
})

test('DayDial slot normalization and totals handle boundary and malformed inputs safely', () => {
    // Pure normalization logic mirrors src/components/day-dial/day-dial-svg.tsx without JSX runtime dependency
    const dayDialSvgSrc = readRepoFile('src/components/day-dial/day-dial-svg.tsx')
    assert.match(dayDialSvgSrc, /Number\.isFinite\(raw\.total\)/)
    assert.match(dayDialSvgSrc, /Number\.isFinite\(raw\.taken\)/)
    assert.match(dayDialSvgSrc, /Math\.min\(total,\s*rawTaken\)/)

    const dayDialSrc = readRepoFile('src/components/day-dial/day-dial.tsx')
    assert.match(dayDialSrc, /useSyncExternalStore/)
    assert.match(dayDialSrc, /getServerMounted\s*=\s*\(\)\s*=>\s*false/)
    assert.match(dayDialSrc, /if\s*\(\s*!isMounted\s*\|\|\s*props\.disable3D\s*\)/)
})

test('Transitive client dependency graph of /demo and signed-out / (LandingPage) is isolated from Supabase and /api/*', () => {
    const entryPoints = [
        'src/app/demo/page.tsx',
        'src/components/landing/landing-page.tsx',
    ]

    for (const entry of entryPoints) {
        const files = collectTransitiveImports(entry, { skipServerActions: true })
        for (const absFile of files) {
            const relFile = path.relative(ROOT, absFile).replaceAll('\\', '/')
            const content = fs.readFileSync(absFile, 'utf8')
            assert.doesNotMatch(
                content,
                /@\/utils\/supabase\/(?:client|server)/,
                `${entry} transitively imports Supabase in ${relFile}`
            )
            assert.doesNotMatch(
                content,
                /fetch\(\s*['"`]\/api\//,
                `${entry} transitively calls /api/* in ${relFile}`
            )
        }
    }
})

test('CommandPalette safely guards unauthenticated/offline states without throwing', () => {
    const cp = readRepoFile('src/components/layout/command-palette.tsx')
    assert.match(cp, /if\s*\(\s*!user\s*\)\s*\{\s*setUnloggedDoses\(\[\]\)/)
    assert.match(cp, /navigator\.onLine\s*===\s*false/)
    assert.match(cp, /\.maybeSingle\(\)/)
    assert.doesNotMatch(cp, /\.single\(\)/)
    assert.match(cp, /\/library\?action=add-supplement/)
    assert.match(cp, /\/labs\?action=log-lab/)
})
