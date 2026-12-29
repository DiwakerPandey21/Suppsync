export type ThemeMode = 'All' | 'Morning' | 'Afternoon' | 'Evening' | 'Night'

export type ResolvedTheme = 'sage' | 'morning' | 'afternoon' | 'evening' | 'night'

export const THEME_STORAGE_KEY = 'suppsync-theme-mode'

export const THEME_MODES: readonly ThemeMode[] = [
  'All',
  'Morning',
  'Afternoon',
  'Evening',
  'Night',
] as const

export const RESOLVED_THEMES: readonly ResolvedTheme[] = [
  'sage',
  'morning',
  'afternoon',
  'evening',
  'night',
] as const

export interface ThemeTabDescriptor {
  id: ThemeMode
  label: string
}

export const THEME_TAB_ITEMS: readonly ThemeTabDescriptor[] = [
  { id: 'All', label: 'All day' },
  { id: 'Morning', label: 'Morning' },
  { id: 'Afternoon', label: 'Afternoon' },
  { id: 'Evening', label: 'Evening' },
  { id: 'Night', label: 'Night' },
] as const

export function isThemeMode(value: unknown): value is ThemeMode {
  return (
    value === 'All' ||
    value === 'Morning' ||
    value === 'Afternoon' ||
    value === 'Evening' ||
    value === 'Night'
  )
}

export function resolveThemeForHour(hour: number): Exclude<ResolvedTheme, 'sage'> {
  const safeHour = Number.isFinite(hour)
    ? ((Math.floor(hour) % 24) + 24) % 24
    : 12

  if (safeHour >= 5 && safeHour < 12) return 'morning'
  if (safeHour >= 12 && safeHour < 17) return 'afternoon'
  if (safeHour >= 17 && safeHour < 21) return 'evening'
  return 'night'
}

export function resolveThemeMode(mode: ThemeMode): ResolvedTheme {
  switch (mode) {
    case 'Morning':
      return 'morning'
    case 'Afternoon':
      return 'afternoon'
    case 'Evening':
      return 'evening'
    case 'Night':
      return 'night'
    case 'All':
    default:
      // Default "All day" theme is light greenish sage matching the SuppSync logo.
      return 'sage'
  }
}

/**
 * Deterministic pre-hydration script mounted as a plain JSX string inside <head><script>.
 * Reads persisted ThemeMode from localStorage, resolves 'All' to the default light greenish
 * 'sage' theme matching the SuppSync logo, and writes data-theme + data-theme-mode onto <html>
 * before first paint (zero FOUC, CSP-safe).
 */
export const THEME_INIT_SCRIPT = `(function(){try{var k='${THEME_STORAGE_KEY}';var raw=window.localStorage.getItem(k);var mode=(raw==='Morning'||raw==='Afternoon'||raw==='Evening'||raw==='Night'||raw==='All')?raw:'All';var resolved=mode==='All'?'sage':mode.toLowerCase();var root=document.documentElement;root.dataset.theme=resolved;root.dataset.themeMode=mode;}catch(e){document.documentElement.dataset.theme='sage';document.documentElement.dataset.themeMode='All';}})();`
