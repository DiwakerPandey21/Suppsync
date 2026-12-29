'use client';

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { usePathname } from 'next/navigation';

export interface ToastUndoAction {
  label: string;
  onUndo: () => void | Promise<void>;
}

export interface HavenToastState {
  id: number;
  message: string;
  undoAction?: ToastUndoAction;
}

export interface SetTabsOptions {
  includesThemeSwitcher?: boolean;
}

export interface HavenShellContextValue {
  tabs: ReactNode | null;
  tabsIncludesThemeSwitcher: boolean;
  setTabs: (tabs: ReactNode | null, options?: SetTabsOptions) => void;
  toast: HavenToastState | null;
  showToast: (message: string, undoAction?: ToastUndoAction) => void;
  dismissToast: () => void;
}

const noop = () => {};

const DEFAULT_CONTEXT: HavenShellContextValue = {
  tabs: null,
  tabsIncludesThemeSwitcher: false,
  setTabs: noop,
  toast: null,
  showToast: noop,
  dismissToast: noop,
};

const HavenShellContext = createContext<HavenShellContextValue>(DEFAULT_CONTEXT);

export function HavenShellProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() || '/';
  const [tabsEntry, setTabsEntry] = useState<{
    pathname: string;
    node: ReactNode;
    includesThemeSwitcher: boolean;
  } | null>(null);
  const [toast, setToast] = useState<HavenToastState | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const dismissToast = useCallback(() => {
    clearTimer();
    setToast(null);
  }, [clearTimer]);

  const showToast = useCallback(
    (message: string, undoAction?: ToastUndoAction) => {
      const text = typeof message === 'string' ? message.trim() : '';
      if (!text) return;
      clearTimer();
      const id = Date.now();
      setToast({ id, message: text, undoAction });
      const durationMs = undoAction ? 5200 : 2800;
      timerRef.current = window.setTimeout(() => {
        setToast((current) => (current?.id === id ? null : current));
        timerRef.current = null;
      }, durationMs);
    },
    [clearTimer]
  );

  const setTabs = useCallback(
    (nextTabs: ReactNode | null, options?: SetTabsOptions) => {
      setTabsEntry(
        nextTabs
          ? {
              pathname,
              node: nextTabs,
              includesThemeSwitcher: Boolean(options?.includesThemeSwitcher),
            }
          : null
      );
    },
    [pathname]
  );

  // Listen for imperative toast events from child components.
  useEffect(() => {
    const handleToastEvent = (event: Event) => {
      const custom = event as CustomEvent<{
        message?: string;
        undoAction?: ToastUndoAction;
      }>;
      if (custom.detail?.message) {
        showToast(custom.detail.message, custom.detail.undoAction);
      }
    };
    window.addEventListener('suppsync:toast', handleToastEvent);
    return () => {
      window.removeEventListener('suppsync:toast', handleToastEvent);
      clearTimer();
    };
  }, [clearTimer, showToast]);

  const activeTabs =
    tabsEntry && tabsEntry.pathname === pathname ? tabsEntry.node : null;
  const activeIncludesThemeSwitcher =
    Boolean(tabsEntry && tabsEntry.pathname === pathname && tabsEntry.includesThemeSwitcher);

  const value = useMemo<HavenShellContextValue>(
    () => ({
      tabs: activeTabs,
      tabsIncludesThemeSwitcher: activeIncludesThemeSwitcher,
      setTabs,
      toast,
      showToast,
      dismissToast,
    }),
    [activeTabs, activeIncludesThemeSwitcher, setTabs, toast, showToast, dismissToast]
  );

  return (
    <HavenShellContext.Provider value={value}>
      {children}
    </HavenShellContext.Provider>
  );
}

export function useHavenShell(): HavenShellContextValue {
  return useContext(HavenShellContext);
}
