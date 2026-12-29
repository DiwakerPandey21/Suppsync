import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'

const ROOT = path.resolve(import.meta.dirname, '..')

const {
  THEME_STORAGE_KEY,
  THEME_TAB_ITEMS,
  THEME_INIT_SCRIPT,
  isThemeMode,
  resolveThemeForHour,
  resolveThemeMode,
} = await import('../src/lib/theme.ts')

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8')
}

test('R4: resolveThemeForHour maps all 24 local clock hours accurately', () => {
  for (let hour = 0; hour < 24; hour++) {
    const resolved = resolveThemeForHour(hour)
    if (hour >= 5 && hour < 12) {
      assert.equal(resolved, 'morning', `Hour ${hour} should resolve to morning`)
    } else if (hour >= 12 && hour < 17) {
      assert.equal(resolved, 'afternoon', `Hour ${hour} should resolve to afternoon`)
    } else if (hour >= 17 && hour < 21) {
      assert.equal(resolved, 'evening', `Hour ${hour} should resolve to evening`)
    } else {
      assert.equal(resolved, 'night', `Hour ${hour} should resolve to night`)
    }
  }

  assert.equal(resolveThemeForHour(-1), 'night')
  assert.equal(resolveThemeForHour(25), 'night')
  assert.equal(resolveThemeForHour(Number.NaN), 'afternoon')
})

test('R4: resolveThemeMode and THEME_TAB_ITEMS support All day and explicit themes', () => {
  assert.deepEqual(
    THEME_TAB_ITEMS.map((item) => [item.id, item.label]),
    [
      ['All', 'All day'],
      ['Morning', 'Morning'],
      ['Afternoon', 'Afternoon'],
      ['Evening', 'Evening'],
      ['Night', 'Night'],
    ]
  )

  assert.equal(isThemeMode('All'), true)
  assert.equal(isThemeMode('Morning'), true)
  assert.equal(isThemeMode('Afternoon'), true)
  assert.equal(isThemeMode('Evening'), true)
  assert.equal(isThemeMode('Night'), true)
  assert.equal(isThemeMode('Midnight'), false)

  assert.equal(resolveThemeMode('Morning', new Date(2026, 0, 1, 23, 0)), 'morning')
  assert.equal(resolveThemeMode('Afternoon', new Date(2026, 0, 1, 6, 0)), 'afternoon')
  assert.equal(resolveThemeMode('Evening', new Date(2026, 0, 1, 13, 0)), 'evening')
  assert.equal(resolveThemeMode('Night', new Date(2026, 0, 1, 9, 0)), 'night')

  assert.equal(resolveThemeMode('All', new Date(2026, 0, 1, 7, 30)), 'morning')
  assert.equal(resolveThemeMode('All', new Date(2026, 0, 1, 14, 15)), 'afternoon')
  assert.equal(resolveThemeMode('All', new Date(2026, 0, 1, 19, 0)), 'evening')
  assert.equal(resolveThemeMode('All', new Date(2026, 0, 1, 22, 45)), 'night')
  assert.equal(resolveThemeMode('All', new Date(2026, 0, 1, 3, 15)), 'night')
})

test('R4: THEME_INIT_SCRIPT sets dataset.theme safely without HTML injection or throwing', () => {
  assert.doesNotMatch(THEME_INIT_SCRIPT, /<\/?script/i)
  assert.equal(THEME_INIT_SCRIPT.includes(THEME_STORAGE_KEY), true)

  const runInitScript = (storedValue, { throwStorage = false } = {}) => {
    const dataset = {}
    const storage = {
      getItem(key) {
        assert.equal(key, THEME_STORAGE_KEY)
        if (throwStorage) throw new Error('Storage disabled')
        return storedValue
      },
    }
    const sandbox = {
      document: { documentElement: { dataset } },
      window: { localStorage: storage },
      Date,
    }
    vm.runInNewContext(THEME_INIT_SCRIPT, sandbox)
    return dataset
  }

  for (const [mode, expectedTheme] of [
    ['Morning', 'morning'],
    ['Afternoon', 'afternoon'],
    ['Evening', 'evening'],
    ['Night', 'night'],
  ]) {
    const ds = runInitScript(mode)
    assert.equal(ds.themeMode, mode)
    assert.equal(ds.theme, expectedTheme)
  }

  const autoDs = runInitScript(null)
  assert.equal(autoDs.themeMode, 'All')
  assert.equal(autoDs.theme, resolveThemeForHour(new Date().getHours()))

  const corruptDs = runInitScript('not-a-theme')
  assert.equal(corruptDs.themeMode, 'All')
  assert.equal(corruptDs.theme, resolveThemeForHour(new Date().getHours()))

  const throwDs = runInitScript('Morning', { throwStorage: true })
  assert.equal(throwDs.themeMode, 'All')
  assert.equal(throwDs.theme, resolveThemeForHour(new Date().getHours()))
})

test('R4: layout.tsx and globals.css configure Outfit, Plus Jakarta Sans, JetBrains Mono within CSP', () => {
  const layoutTsx = readRepoFile('src/app/layout.tsx')
  const globalsCss = readRepoFile('src/app/globals.css')
  const nextConfig = readRepoFile('next.config.ts')

  assert.match(layoutTsx, /Outfit/)
  assert.match(layoutTsx, /Plus_Jakarta_Sans/)
  assert.match(layoutTsx, /JetBrains_Mono/)
  assert.match(layoutTsx, /variable:\s*["']--font-display["']/)
  assert.match(layoutTsx, /variable:\s*["']--font-sans["']/)
  assert.match(layoutTsx, /variable:\s*["']--font-mono["']/)
  assert.match(layoutTsx, /suppressHydrationWarning/)
  assert.match(layoutTsx, /<head>[\s\S]*?<script>\{THEME_INIT_SCRIPT\}<\/script>[\s\S]*?<\/head>/)
  assert.match(layoutTsx, /<ThemeProvider>/)
  assert.match(layoutTsx, /<ColdLaunchSplash\s*\/>/)

  assert.match(globalsCss, /@theme inline\s*\{[\s\S]*?--font-display:/)
  assert.match(globalsCss, /@theme inline\s*\{[\s\S]*?--font-sans:/)
  assert.match(globalsCss, /@theme inline\s*\{[\s\S]*?--font-mono:/)
  assert.match(globalsCss, /\.suppsync-bg-layer::after\s*\{[\s\S]*?pointer-events:\s*none[\s\S]*?var\(--hv-bg-scrim/)

  assert.match(nextConfig, /font-src\s+'self'\s+data:/)
  assert.match(nextConfig, /script-src\s+'self'\s+'unsafe-inline'/)
})

test('R4: ThemeProvider initializes SSR-deterministically to All, persists to localStorage, and HavenShell wires global switcher', () => {
  const themeContext = readRepoFile('src/components/haven/theme-context.tsx')
  const havenShell = readRepoFile('src/components/haven/haven-shell.tsx')
  const dashboardPage = readRepoFile('src/app/dashboard/page.tsx')
  const demoPage = readRepoFile('src/app/demo/page.tsx')
  const landingPage = readRepoFile('src/components/landing/landing-page.tsx')

  assert.match(themeContext, /useState<ThemeMode>\(['"]All['"]\)/)
  assert.match(themeContext, /localStorage\.setItem\(THEME_STORAGE_KEY/)
  assert.match(themeContext, /setInterval\([\s\S]*?60_000/)
  assert.match(themeContext, /visibilitychange/)

  assert.match(havenShell, /GlobalThemeTabs/)
  assert.match(havenShell, /THEME_TAB_ITEMS/)
  assert.match(havenShell, /useTheme/)
  assert.match(havenShell, /includesThemeTabs\s*\?\s*tabs\s*\?\?\s*null/)

  assert.match(dashboardPage, /useTheme/)
  assert.match(dashboardPage, /includesThemeSwitcher:\s*true/)
  assert.match(demoPage, /useTheme/)
  assert.match(demoPage, /includesThemeTabs/)
  assert.match(landingPage, /useTheme/)
})

test('R2: mouse-tracking 3D tilt rotation is completely removed and background PNGs are preserved', () => {
  const havenShell = readRepoFile('src/components/haven/haven-shell.tsx')
  const havenCss = readRepoFile('src/app/haven.css')

  for (const forbidden of [
    /pointermove/,
    /rotateX/,
    /rotateY/,
    /translate3d/,
    /requestAnimationFrame/,
    /\bperspective\s*:/,
  ]) {
    assert.doesNotMatch(havenShell, forbidden, `haven-shell.tsx must not contain ${forbidden}`)
    assert.doesNotMatch(havenCss, forbidden, `haven.css must not contain ${forbidden}`)
  }

  for (const bgFile of [
    'public/assets/suppsync-bg-mobile.png',
    'public/assets/suppsync-bg-tablet-portrait.png',
    'public/assets/suppsync-bg-tablet-landscape.png',
    'public/assets/suppsync-bg-desktop.png',
  ]) {
    assert.equal(fs.existsSync(path.join(ROOT, bgFile)), true, `${bgFile} must exist`)
  }
})
