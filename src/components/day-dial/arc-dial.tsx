'use client';

import {
  CSSProperties,
  ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

function subscribeReducedMotion(cb: () => void) {
  if (typeof window === 'undefined') return () => {};
  const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
  mql.addEventListener('change', cb);
  return () => mql.removeEventListener('change', cb);
}

function getReducedMotionSnapshot() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getReducedMotionServerSnapshot() {
  return false;
}

function useTween(target: number, ms = 700) {
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );
  const [v, setV] = useState(0);
  const shown = useRef(0);

  useEffect(() => {
    if (reducedMotion) {
      shown.current = target;
      return;
    }
    const from = shown.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - t0) / ms));
      shown.current = from + (target - from) * (1 - Math.pow(1 - p, 3));
      setV(shown.current);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, reducedMotion]);

  return reducedMotion ? target : v;
}

const pol = (a: number, r: number) => {
  const t = ((a - 90) * Math.PI) / 180;
  return [130 + r * Math.cos(t), 130 + r * Math.sin(t)].map((n) =>
    n.toFixed(2)
  );
};

const arc = (a1: number, a2: number) =>
  `M${pol(a1, 104).join(' ')}A104 104 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${pol(a2, 104).join(' ')}`;

export interface ArcDialProps {
  title: string;
  status: string;
  fraction: number;
  value: string;
  caption: string;
  actionLabel: string;
  actionIcon: ReactNode;
  onAction: () => void;
  actionDisabled?: boolean;
  srSummary?: string;
  className?: string;
}

/** The reference thermostat, reused as a 270-degree progress dial with 31 ticks and mint glow. */
export function ArcDial({
  title,
  status,
  fraction,
  value,
  caption,
  actionLabel,
  actionIcon,
  onAction,
  actionDisabled = false,
  srSummary,
  className,
}: ArcDialProps) {
  const id = useId().replace(/:/g, '');
  const safeFraction = Number.isFinite(fraction)
    ? Math.min(1, Math.max(0, fraction))
    : 0;
  const f = useTween(safeFraction);
  const end = -135 + 270 * Math.max(0.001, f);
  const [kx, ky] = pol(end, 104);

  return (
    <section
      data-slot="arc-dial"
      className={cx('hv-card hv-dial hv-enter', className)}
      style={{ '--i': 1 } as CSSProperties}
    >
      <h2 className="hv-title">{title}</h2>
      <div className="hv-status">
        <i aria-hidden="true" />
        <span className="truncate max-w-[240px]">{status}</span>
      </div>
      <div className="hv-ring">
        <svg viewBox="0 0 260 260" aria-hidden="true">
          <defs>
            <linearGradient id={`${id}g`} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="#3cc4b4" />
              <stop offset=".55" stopColor="#8ef0d6" />
              <stop offset="1" stopColor="#e3fbb0" />
            </linearGradient>
            <filter id={`${id}b`} x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="6" />
            </filter>
          </defs>
          <path
            d={arc(-135, 135)}
            fill="none"
            stroke="rgba(40,42,38,.45)"
            strokeWidth="22"
            strokeLinecap="round"
          />
          <path
            d={arc(-135, end)}
            fill="none"
            stroke={`url(#${id}g)`}
            strokeWidth="22"
            strokeLinecap="round"
            opacity=".55"
            filter={`url(#${id}b)`}
          />
          <path
            d={arc(-135, end)}
            fill="none"
            stroke={`url(#${id}g)`}
            strokeWidth="22"
            strokeLinecap="round"
          />
          {Array.from({ length: 31 }, (_, i) => {
            const a = -135 + (270 * i) / 30;
            const [x1, y1] = pol(a, 80);
            const [x2, y2] = pol(a, i % 5 ? 74 : 70);
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={
                  i / 30 <= f
                    ? 'rgba(255,255,255,.95)'
                    : 'rgba(255,255,255,.35)'
                }
                strokeWidth={i % 5 ? 1.4 : 2}
                strokeLinecap="round"
              />
            );
          })}
          <circle cx={kx} cy={ky} r="9" fill="#fff" stroke="rgba(0,0,0,.15)" />
        </svg>
        <button
          type="button"
          className="hv-dial-btn"
          aria-label={actionLabel}
          title={actionLabel}
          disabled={actionDisabled}
          onClick={onAction}
        >
          {actionIcon}
        </button>
      </div>
      <div className="hv-dial-value">
        {value}
        <small>{caption}</small>
      </div>
      {srSummary ? <p className="sr-only">{srSummary}</p> : null}
    </section>
  );
}
