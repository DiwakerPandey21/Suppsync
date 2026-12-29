'use client';

import {
  CSSProperties,
  ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArcDial } from '@/components/day-dial/arc-dial';

export type Item = {
  id: string;
  label: string;
  icon: ReactNode;
  href?: string;
};

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

export { ArcDial };

export function PillTabs({
  items,
  value,
  onChange,
  label,
  className,
}: {
  items: Item[];
  value: string;
  onChange: (id: string) => void;
  label: string;
  className?: string;
}) {
  const nav = useRef<HTMLElement>(null);
  const [ind, setInd] = useState<{ left: number; width: number }>();

  useLayoutEffect(() => {
    const measure = () => {
      const el = nav.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (el) {
        setInd({ left: el.offsetLeft, width: el.offsetWidth });
      }
    };
    measure();
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(measure).catch(() => {});
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [value, items.length]);

  return (
    <nav
      ref={nav}
      className={cx('hv-tabs hv-glass', className)}
      aria-label={label}
    >
      {ind && <span className="hv-tab-ind" style={ind} />}
      {items.map((t) => (
        <button
          key={t.id}
          type="button"
          className="hv-tab"
          aria-pressed={t.id === value}
          onClick={() => onChange(t.id)}
        >
          {t.icon}
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}

/** Pure Haven navigation rail for explicit item lists (uses next/link + usePathname). */
export function NavRail({
  items,
  value,
  onSelect,
}: {
  items: Item[];
  value?: string;
  onSelect?: (id: string) => void;
}) {
  const pathname = usePathname() || '/';

  return (
    <nav className="hv-rail hv-glass" aria-label="Main">
      {items.map((i) => {
        const isCurrent =
          value !== undefined
            ? i.id === value
            : Boolean(
                i.href &&
                  (pathname === i.href || pathname.startsWith(`${i.href}/`))
              );
        const sharedProps = {
          className: 'hv-rb',
          'aria-label': i.label,
          title: i.label,
          'aria-current': isCurrent ? ('page' as const) : undefined,
          onClick: () => onSelect?.(i.id),
        };
        return i.href ? (
          <Link key={i.id} href={i.href} {...sharedProps}>
            {i.icon}
          </Link>
        ) : (
          <button key={i.id} type="button" {...sharedProps}>
            {i.icon}
          </button>
        );
      })}
    </nav>
  );
}

export function Window({
  children,
  strong,
  className,
}: {
  children: ReactNode;
  strong?: boolean;
  className?: string;
}) {
  return (
    <main
      className={cx('hv-window hv-glass', strong && 'hv-strong', className)}
    >
      {children}
    </main>
  );
}

export function Card({
  children,
  className,
  index = 0,
}: {
  children: ReactNode;
  className?: string;
  index?: number;
}) {
  return (
    <section
      className={cx('hv-card hv-enter', className)}
      style={{ '--i': index } as CSSProperties}
    >
      {children}
    </section>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="hv-toggle"
      onClick={() => onChange(!checked)}
    />
  );
}

export function GradientTile({
  on,
  children,
  index = 0,
  className,
}: {
  on: boolean;
  children: ReactNode;
  index?: number;
  className?: string;
}) {
  return (
    <section
      className={cx('hv-tile hv-enter', className)}
      data-on={on}
      style={{ '--i': index } as CSSProperties}
    >
      {children}
    </section>
  );
}

export function PillSlider({
  name,
  value,
  min = 0,
  max = 10,
  onChange,
  className,
}: {
  name: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (v: number) => void;
  className?: string;
}) {
  const span = Math.max(1, max - min);
  const clamped = Math.min(max, Math.max(min, value));
  const pct = ((clamped - min) / span) * 100;
  return (
    <div className={cx('hv-slider hv-enter', className)}>
      <div
        className="hv-slider-fill"
        style={{ width: `${Math.max(34, pct)}%` }}
      />
      <span className="hv-slider-name">{name}</span>
      <span
        className="hv-slider-value"
        style={{ color: pct > 82 ? 'var(--hv-ink-grad)' : '#fff' }}
      >
        {clamped}/{max}
      </span>
      <input
        type="range"
        aria-label={name}
        min={min}
        max={max}
        value={clamped}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function ScenePill({
  icon,
  title,
  subtitle,
  playLabel,
  onPlay,
  href,
  className,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  playLabel: string;
  onPlay?: () => void;
  href?: string;
  className?: string;
}) {
  return (
    <section
      className={cx('hv-card hv-scene hv-enter', className)}
      style={{ '--i': 2 } as CSSProperties}
    >
      <span className="hv-orb">{icon}</span>
      <div className="min-w-0">
        <div className="hv-title truncate" style={{ fontSize: 16 }}>
          {title}
        </div>
        <div className="hv-label truncate">{subtitle}</div>
      </div>
      {href ? (
        <Link href={href} className="hv-round" aria-label={playLabel}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4.5 2.5v11l9-5.5z" fill="currentColor" />
          </svg>
        </Link>
      ) : (
        <button
          type="button"
          className="hv-round"
          aria-label={playLabel}
          onClick={onPlay}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4.5 2.5v11l9-5.5z" fill="currentColor" />
          </svg>
        </button>
      )}
    </section>
  );
}
