'use client';

import { ReactNode, useState } from 'react';
import { Heart, Moon, Sun, Sunrise, Sunset } from 'lucide-react';
import { THEME_TAB_ITEMS, type ThemeMode } from '@/lib/theme';
import { PillTabs, type Item } from './haven-controls';
import type { HavenToastState, ToastUndoAction } from './haven-shell-context';
import { useTheme } from './theme-context';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

export type HavenShellToastProp =
  | string
  | HavenToastState
  | { message: string; undoAction?: ToastUndoAction }
  | null
  | undefined;

const THEME_ICONS: Record<ThemeMode, ReactNode> = {
  All: <Heart className="w-4 h-4" aria-hidden="true" />,
  Morning: <Sun className="w-4 h-4" aria-hidden="true" />,
  Afternoon: <Sunrise className="w-4 h-4" aria-hidden="true" />,
  Evening: <Sunset className="w-4 h-4" aria-hidden="true" />,
  Night: <Moon className="w-4 h-4" aria-hidden="true" />,
};

const GLOBAL_THEME_ITEMS: Item[] = THEME_TAB_ITEMS.map((item) => ({
  id: item.id,
  label: item.label,
  icon: THEME_ICONS[item.id],
}));

function GlobalThemeTabs({ compact = false }: { compact?: boolean }) {
  const { mode, setMode } = useTheme();
  return (
    <PillTabs
      label="Theme time of day"
      items={GLOBAL_THEME_ITEMS}
      value={mode}
      onChange={(id) => setMode(id as ThemeMode)}
      className={compact ? 'hv-tabs-compact' : undefined}
    />
  );
}

/** Background wash, global time-of-day theme switcher, and Haven glass shell layout. */
export function HavenShell({
  tabs,
  includesThemeTabs = false,
  rail,
  children,
  toast,
  onDismissToast,
  className,
}: {
  tabs?: ReactNode;
  includesThemeTabs?: boolean;
  rail?: ReactNode;
  children: ReactNode;
  toast?: HavenShellToastProp;
  onDismissToast?: () => void;
  className?: string;
}) {
  const [prevToast, setPrevToast] = useState<HavenShellToastProp>(toast);
  const [retainedMessage, setRetainedMessage] = useState('');
  const [retainedUndo, setRetainedUndo] = useState<ToastUndoAction | undefined>(
    undefined
  );

  if (toast !== prevToast) {
    setPrevToast(toast);
    if (!toast) {
      setRetainedUndo(undefined);
    } else if (typeof toast === 'string') {
      setRetainedMessage(toast);
      setRetainedUndo(undefined);
    } else if (toast.message) {
      setRetainedMessage(toast.message);
      setRetainedUndo(toast.undoAction);
    }
  }

  const isToastVisible = Boolean(
    typeof toast === 'string' ? toast.trim() : toast?.message?.trim()
  );

  const handleUndo = async () => {
    if (!retainedUndo) return;
    const action = retainedUndo;
    onDismissToast?.();
    await action.onUndo();
  };

  const renderedHeaderTabs = includesThemeTabs
    ? tabs ?? null
    : tabs ? (
        <div className="flex flex-col items-center gap-2.5 max-w-full">
          <GlobalThemeTabs compact />
          {tabs}
        </div>
      ) : (
        <GlobalThemeTabs />
      );

  return (
    <div className={cx('hv-app', className)}>
      <div aria-hidden="true" className="suppsync-bg-layer">
        <picture>
          <source
            type="image/webp"
            media="(min-aspect-ratio: 3/2)"
            srcSet="/assets/suppsync-bg-desktop.webp"
          />
          <source
            type="image/webp"
            media="(min-width: 640px) and (orientation: landscape)"
            srcSet="/assets/suppsync-bg-tablet-landscape.webp"
          />
          <source
            type="image/webp"
            media="(min-width: 640px) and (orientation: portrait)"
            srcSet="/assets/suppsync-bg-tablet-portrait.webp"
          />
          <source
            type="image/webp"
            srcSet="/assets/suppsync-bg-mobile.webp"
          />
          <source
            media="(min-aspect-ratio: 3/2)"
            srcSet="/assets/suppsync-bg-desktop.png"
          />
          <source
            media="(min-width: 640px) and (orientation: landscape)"
            srcSet="/assets/suppsync-bg-tablet-landscape.png"
          />
          <source
            media="(min-width: 640px) and (orientation: portrait)"
            srcSet="/assets/suppsync-bg-tablet-portrait.png"
          />
          <img
            src="/assets/suppsync-bg-mobile.png"
            alt=""
            decoding="async"
            className="suppsync-bg-img"
          />
        </picture>
      </div>
      <div className="hv-stage">
        <div className="hv-shell">
          {renderedHeaderTabs}
          {rail}
          {children}
        </div>
      </div>
      <div
        role="status"
        aria-live="polite"
        className={cx('hv-toast hv-glass', isToastVisible && 'is-on')}
      >
        <i aria-hidden="true">✓</i>
        <span>{retainedMessage}</span>
        {retainedUndo ? (
          <button
            type="button"
            className="hv-toast-undo"
            onClick={() => void handleUndo()}
          >
            {retainedUndo.label}
          </button>
        ) : null}
      </div>
    </div>
  );
}
