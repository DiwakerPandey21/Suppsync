'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  THEME_STORAGE_KEY,
  isThemeMode,
  resolveThemeMode,
  type ResolvedTheme,
  type ThemeMode,
} from '@/lib/theme'

export interface ThemeContextValue {
  mode: ThemeMode
  resolvedTheme: ResolvedTheme
  setMode: (mode: ThemeMode) => void
  mounted: boolean
}

const DEFAULT_CONTEXT: ThemeContextValue = {
  mode: 'All',
  resolvedTheme: 'afternoon',
  setMode: () => {},
  mounted: false,
}

const ThemeContext = createContext<ThemeContextValue>(DEFAULT_CONTEXT)

function applyThemeToDocument(mode: ThemeMode, resolved: ResolvedTheme) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.dataset.theme = resolved
  root.dataset.themeMode = mode
}

function readPersistedMode(): ThemeMode {
  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
      if (isThemeMode(stored)) return stored
    } catch {
      // Storage unavailable (private mode / restricted)
    }
  }
  if (typeof document !== 'undefined') {
    const fromDataset = document.documentElement.dataset.themeMode
    if (isThemeMode(fromDataset)) return fromDataset
  }
  return 'All'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Deterministic SSR default prevents hydration mismatch on aria-pressed tabs.
  const [mode, setModeState] = useState<ThemeMode>('All')
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>('afternoon')
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    const initialMode = readPersistedMode()
    const initialResolved = resolveThemeMode(initialMode)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setModeState(initialMode)
    setResolvedTheme(initialResolved)
    setMounted(true)
    applyThemeToDocument(initialMode, initialResolved)
  }, [])

  const setMode = useCallback((nextMode: ThemeMode) => {
    const safeMode: ThemeMode = isThemeMode(nextMode) ? nextMode : 'All'
    const nextResolved = resolveThemeMode(safeMode)
    setModeState(safeMode)
    setResolvedTheme(nextResolved)
    applyThemeToDocument(safeMode, nextResolved)

    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, safeMode)
      } catch {
        // Storage restricted
      }
    }
  }, [])

  useEffect(() => {
    if (!mounted) return

    const syncNow = () => {
      const nextResolved = resolveThemeMode(mode)
      setResolvedTheme(nextResolved)
      applyThemeToDocument(mode, nextResolved)
    }

    syncNow()

    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        syncNow()
      }
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) return
      const nextMode: ThemeMode = isThemeMode(event.newValue) ? event.newValue : 'All'
      const nextResolved = resolveThemeMode(nextMode)
      setModeState(nextMode)
      setResolvedTheme(nextResolved)
      applyThemeToDocument(nextMode, nextResolved)
    }

    const intervalId =
      mode === 'All' ? window.setInterval(syncNow, 60_000) : null

    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('storage', handleStorage)

    return () => {
      if (intervalId !== null) window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('storage', handleStorage)
    }
  }, [mode, mounted])

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      resolvedTheme,
      setMode,
      mounted,
    }),
    [mode, resolvedTheme, setMode, mounted]
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext)
}
