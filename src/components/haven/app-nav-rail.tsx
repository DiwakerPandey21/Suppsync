'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  Dumbbell,
  Home,
  LogOut,
  Pill,
  Search,
  Settings,
  Target,
  User,
  Users,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { resolveProfileIdentity } from '@/lib/profile-helpers';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

const APP_RAIL_ITEMS = [
  { id: 'home', label: 'Home', href: '/dashboard', icon: Home, mobile: true },
  { id: 'library', label: 'Library', href: '/library', icon: Pill, mobile: true },
  { id: 'goals', label: 'Goals', href: '/goals', icon: Target, mobile: true },
  { id: 'workouts', label: 'Workouts', href: '/workouts', icon: Dumbbell, mobile: false },
  { id: 'labs', label: 'Labs', href: '/labs', icon: Activity, mobile: true },
  { id: 'social', label: 'Social', href: '/social', icon: Users, mobile: false },
] as const;

interface RailIdentity {
  displayName: string;
  username: string;
}

/**
 * Signed-in Haven navigation rail:
 * - Desktop (>900px): floating vertical rail with 6 routes + account avatar popover.
 * - Mobile (<=900px): fixed bottom bar with exactly 5 items (Home, Library, Goals, Labs, Account Avatar menu).
 */
export function AppNavRail() {
  const pathname = usePathname() || '/';
  const [openForPath, setOpenForPath] = useState<string | null>(null);
  const [identity, setIdentity] = useState<RailIdentity | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuOpen = openForPath === pathname;

  const setMenuOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    setOpenForPath((current) => {
      const wasOpen = current === pathname;
      const resolved = typeof next === 'function' ? next(wasOpen) : next;
      return resolved ? pathname : null;
    });
  };

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    async function loadIdentity() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user || !active) return;

        const { data: profile } = await supabase
          .from('profiles')
          .select('display_name, username, bio, created_at')
          .eq('id', user.id)
          .maybeSingle();

        if (!active) return;
        const resolved = resolveProfileIdentity(profile, user);
        setIdentity({
          displayName: resolved.displayName,
          username: resolved.username,
        });
      } catch {
        // Best-effort account menu identity
      }
    }

    void loadIdentity();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpenForPath(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenForPath(null);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const displayName = identity?.displayName || 'Account';
  const username = identity?.username || '';
  const initial = displayName.charAt(0).toUpperCase() || 'A';
  const isAccountRoute =
    pathname === '/profile' ||
    pathname.startsWith('/profile/') ||
    pathname === '/settings' ||
    pathname.startsWith('/settings/');

  const openCommandPalette = () => {
    setMenuOpen(false);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('suppsync:open-command-palette'));
    }
  };

  return (
    <nav ref={menuRef} className="hv-rail hv-glass" aria-label="Main">
      {APP_RAIL_ITEMS.map((item) => {
        const Icon = item.icon;
        const isCurrent =
          pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.id}
            href={item.href}
            aria-label={item.label}
            title={item.label}
            aria-current={isCurrent ? 'page' : undefined}
            className={cx(
              'hv-rb',
              !item.mobile && 'hidden min-[901px]:grid'
            )}
          >
            <Icon aria-hidden="true" />
          </Link>
        );
      })}

      {/* 5th mobile item / desktop account menu trigger */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label="Account menu"
          title="Account menu"
          aria-current={isAccountRoute ? 'page' : undefined}
          className="hv-rb font-bold text-xs"
        >
          <span
            className={cx(
              'flex size-8 items-center justify-center rounded-full border text-xs font-bold transition-colors',
              isAccountRoute
                ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)] border-[var(--hv-btn-bg)]'
                : 'bg-[var(--hv-pill-bg)] text-[var(--hv-text)] border-[var(--hv-pill-border)]'
            )}
          >
            {initial}
          </span>
        </button>

        {menuOpen ? (
          <div
            role="menu"
            aria-label="Account menu"
            className={cx(
              'hv-glass hv-strong absolute z-50 w-56 rounded-[24px] p-2 text-[var(--hv-text)] shadow-[var(--shadow-elevated)]',
              'border border-[var(--hv-glass-border)]',
              'bottom-[calc(100%+14px)] right-0 min-[901px]:bottom-0 min-[901px]:left-[calc(100%+14px)] min-[901px]:right-auto'
            )}
          >
            <div className="px-3 py-2 border-b border-[var(--hv-line)] mb-1">
              <p className="text-xs font-semibold text-[var(--hv-text)] truncate">
                {displayName}
              </p>
              {username ? (
                <p className="text-[11px] text-[var(--hv-mute)] truncate">
                  @{username}
                </p>
              ) : null}
            </div>

            <Link
              href="/profile"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-medium text-[var(--hv-text)] hover:bg-[var(--hv-pill-bg)] transition-colors"
            >
              <User className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Profile</span>
            </Link>

            <Link
              href="/settings"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-medium text-[var(--hv-text)] hover:bg-[var(--hv-pill-bg)] transition-colors"
            >
              <Settings className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Settings</span>
            </Link>

            <Link
              href="/workouts"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className="flex min-[901px]:hidden items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-medium text-[var(--hv-text)] hover:bg-[var(--hv-pill-bg)] transition-colors"
            >
              <Dumbbell className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Workouts</span>
            </Link>

            <Link
              href="/social"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className="flex min-[901px]:hidden items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-medium text-[var(--hv-text)] hover:bg-[var(--hv-pill-bg)] transition-colors"
            >
              <Users className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Social</span>
            </Link>

            <button
              type="button"
              role="menuitem"
              onClick={openCommandPalette}
              className="w-full flex items-center justify-between gap-2.5 rounded-2xl px-3 py-2 text-xs font-medium text-[var(--hv-text)] hover:bg-[var(--hv-pill-bg)] transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <Search className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Quick Actions</span>
              </span>
              <kbd className="rounded-md border border-[var(--hv-pill-border)] bg-[var(--hv-pill-bg)] px-1.5 py-0.5 text-[10px] font-mono font-semibold text-[var(--hv-mute)]">
                Ctrl+K
              </kbd>
            </button>

            <form
              action="/auth/signout"
              method="post"
              className="mt-1 pt-1 border-t border-[var(--hv-line)]"
            >
              <button
                type="submit"
                role="menuitem"
                className="w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-semibold text-[var(--hv-destructive-text)] hover:bg-[var(--hv-destructive-bg)] transition-colors"
              >
                <LogOut className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </form>
          </div>
        ) : null}
      </div>
    </nav>
  );
}
