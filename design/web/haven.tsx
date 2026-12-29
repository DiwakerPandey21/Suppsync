'use client';
// Haven glass components. Styles live in haven.css.
import { CSSProperties, ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

export type Item = { id: string; label: string; icon: ReactNode; href?: string };

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

/** Background, mouse tilt and layout. Tilt is off on touch, small screens and reduced motion. */
export function HavenShell({ roomImage, tabs, rail, children, toast }: {
  roomImage?: string; tabs?: ReactNode; rail?: ReactNode; children: ReactNode; toast?: string | null;
}) {
  const depth = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState('');
  useEffect(() => { if (toast) setMessage(toast); }, [toast]);

  useEffect(() => {
    const allowed = window.matchMedia('(min-width: 901px) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    let mx = 0, my = 0, sx = 0, sy = 0, raf = 0;
    const tick = () => {
      sx += (mx - sx) * 0.05; sy += (my - sy) * 0.05;
      if (depth.current) depth.current.style.transform = `rotateY(${sx * 4}deg) rotateX(${-sy * 3}deg) translate3d(${sx * -14}px, ${sy * -10}px, 0)`;
      if (room.current) room.current.style.transform = `scale(1.04) translate(${sx * 18}px, ${sy * 12}px)`;
      raf = Math.abs(mx - sx) + Math.abs(my - sy) > 0.001 ? requestAnimationFrame(tick) : 0;
    };
    const move = (e: PointerEvent) => {
      mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      cancelAnimationFrame(raf); raf = 0;
      depth.current?.style.removeProperty('transform');
      room.current?.style.removeProperty('transform');
    };
    const apply = () => { stop(); if (allowed.matches) window.addEventListener('pointermove', move); };
    apply();
    allowed.addEventListener('change', apply);
    return () => { stop(); allowed.removeEventListener('change', apply); };
  }, []);

  return (
    <div className="hv-app">
      <div ref={room} className="hv-room" style={roomImage ? ({ '--hv-room-image': `url("${roomImage}")` } as CSSProperties) : undefined} />
      <div className="hv-stage">
        <div ref={depth} className="hv-shell">{tabs}{rail}{children}</div>
      </div>
      <div role="status" className={cx('hv-toast hv-glass', !!toast && 'is-on')}><i aria-hidden>✓</i><span>{message}</span></div>
    </div>
  );
}

export function PillTabs({ items, value, onChange, label }: { items: Item[]; value: string; onChange: (id: string) => void; label: string }) {
  const nav = useRef<HTMLElement>(null);
  const [ind, setInd] = useState<{ left: number; width: number }>();
  useLayoutEffect(() => {
    const measure = () => {
      const el = nav.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (el) setInd({ left: el.offsetLeft, width: el.offsetWidth });
    };
    measure();
    document.fonts.ready.then(measure);
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [value, items.length]);
  return (
    <nav ref={nav} className="hv-tabs hv-glass" aria-label={label}>
      {ind && <span className="hv-tab-ind" style={ind} />}
      {items.map((t) => (
        <button key={t.id} type="button" className="hv-tab" aria-pressed={t.id === value} onClick={() => onChange(t.id)}>{t.icon}{t.label}</button>
      ))}
    </nav>
  );
}

/** Pass href on items for real navigation (swap <a> for next/link in the app). */
export function NavRail({ items, value, onSelect }: { items: Item[]; value: string; onSelect?: (id: string) => void }) {
  return (
    <nav className="hv-rail hv-glass" aria-label="Main">
      {items.map((i) => {
        const props = { className: 'hv-rb', 'aria-label': i.label, title: i.label, 'aria-current': i.id === value ? ('page' as const) : undefined, onClick: () => onSelect?.(i.id) };
        return i.href ? <a key={i.id} href={i.href} {...props}>{i.icon}</a> : <button key={i.id} type="button" {...props}>{i.icon}</button>;
      })}
    </nav>
  );
}

export function Window({ children, strong }: { children: ReactNode; strong?: boolean }) {
  return <main className={cx('hv-window hv-glass', strong && 'hv-strong')}>{children}</main>;
}

export function Card({ children, className, index = 0 }: { children: ReactNode; className?: string; index?: number }) {
  return <section className={cx('hv-card hv-enter', className)} style={{ '--i': index } as CSSProperties}>{children}</section>;
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className="hv-toggle" onClick={() => onChange(!checked)} />;
}

export function GradientTile({ on, children, index = 0 }: { on: boolean; children: ReactNode; index?: number }) {
  return <section className="hv-tile hv-enter" data-on={on} style={{ '--i': index } as CSSProperties}>{children}</section>;
}

export function PillSlider({ name, value, min = 0, max = 10, onChange }: { name: string; value: number; min?: number; max?: number; onChange: (v: number) => void }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="hv-slider hv-enter">
      <div className="hv-slider-fill" style={{ width: `${Math.max(34, pct)}%` }} />
      <span className="hv-slider-name">{name}</span>
      <span className="hv-slider-value" style={{ color: pct > 82 ? 'var(--hv-ink-grad)' : '#fff' }}>{value}/{max}</span>
      <input type="range" aria-label={name} min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

function useTween(target: number, ms = 700) {
  const [v, setV] = useState(0);
  const shown = useRef(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { shown.current = target; setV(target); return; }
    const from = shown.current, t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - t0) / ms));
      shown.current = from + (target - from) * (1 - Math.pow(1 - p, 3));
      setV(shown.current);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

const pol = (a: number, r: number) => {
  const t = ((a - 90) * Math.PI) / 180;
  return [130 + r * Math.cos(t), 130 + r * Math.sin(t)].map((n) => n.toFixed(2));
};
const arc = (a1: number, a2: number) => `M${pol(a1, 104).join(' ')}A104 104 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${pol(a2, 104).join(' ')}`;

/** The reference thermostat, reused as a progress dial. */
export function ArcDial({ title, status, fraction, value, caption, actionLabel, actionIcon, onAction }: {
  title: string; status: string; fraction: number; value: string; caption: string;
  actionLabel: string; actionIcon: ReactNode; onAction: () => void;
}) {
  const id = useId().replace(/:/g, '');
  const f = useTween(Math.min(1, Math.max(0, fraction)));
  const end = -135 + 270 * Math.max(0.001, f);
  const [kx, ky] = pol(end, 104);
  return (
    <section className="hv-card hv-dial hv-enter" style={{ '--i': 1 } as CSSProperties}>
      <h2 className="hv-title">{title}</h2>
      <div className="hv-status"><i />{status}</div>
      <div className="hv-ring">
        <svg viewBox="0 0 260 260" aria-hidden>
          <defs>
            <linearGradient id={`${id}g`} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="#3cc4b4" /><stop offset=".55" stopColor="#8ef0d6" /><stop offset="1" stopColor="#e3fbb0" />
            </linearGradient>
            <filter id={`${id}b`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6" /></filter>
          </defs>
          <path d={arc(-135, 135)} fill="none" stroke="rgba(40,42,38,.45)" strokeWidth="22" strokeLinecap="round" />
          <path d={arc(-135, end)} fill="none" stroke={`url(#${id}g)`} strokeWidth="22" strokeLinecap="round" opacity=".55" filter={`url(#${id}b)`} />
          <path d={arc(-135, end)} fill="none" stroke={`url(#${id}g)`} strokeWidth="22" strokeLinecap="round" />
          {Array.from({ length: 31 }, (_, i) => {
            const a = -135 + (270 * i) / 30;
            const [x1, y1] = pol(a, 80);
            const [x2, y2] = pol(a, i % 5 ? 74 : 70);
            return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={i / 30 <= f ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.35)'} strokeWidth={i % 5 ? 1.4 : 2} strokeLinecap="round" />;
          })}
          <circle cx={kx} cy={ky} r="9" fill="#fff" stroke="rgba(0,0,0,.15)" />
        </svg>
        <button type="button" className="hv-dial-btn" aria-label={actionLabel} onClick={onAction}>{actionIcon}</button>
      </div>
      <div className="hv-dial-value">{value}<small>{caption}</small></div>
    </section>
  );
}

export function ScenePill({ icon, title, subtitle, playLabel, onPlay }: { icon: ReactNode; title: string; subtitle: string; playLabel: string; onPlay: () => void }) {
  return (
    <section className="hv-card hv-scene hv-enter" style={{ '--i': 2 } as CSSProperties}>
      <span className="hv-orb">{icon}</span>
      <div><div className="hv-title" style={{ fontSize: 16 }}>{title}</div><div className="hv-label">{subtitle}</div></div>
      <button type="button" className="hv-round" aria-label={playLabel} onClick={onPlay}>
        <svg viewBox="0 0 16 16"><path d="M4.5 2.5v11l9-5.5z" fill="currentColor" /></svg>
      </button>
    </section>
  );
}
