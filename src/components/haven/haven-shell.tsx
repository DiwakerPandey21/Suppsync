'use client';

import {
  CSSProperties,
  ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { HavenToastState, ToastUndoAction } from './haven-shell-context';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

export type HavenShellToastProp =
  | string
  | HavenToastState
  | { message: string; undoAction?: ToastUndoAction }
  | null
  | undefined;

/** Background, mouse tilt, and layout. Tilt is off on touch, small screens, and reduced motion. */
export function HavenShell({
  roomImage = '/haven/room.webp',
  tabs,
  rail,
  children,
  toast,
  onDismissToast,
  className,
}: {
  roomImage?: string;
  tabs?: ReactNode;
  rail?: ReactNode;
  children: ReactNode;
  toast?: HavenShellToastProp;
  onDismissToast?: () => void;
  className?: string;
}) {
  const depth = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const [prevToast, setPrevToast] = useState<HavenShellToastProp>(toast);
  const [retainedMessage, setRetainedMessage] = useState('');
  const [retainedUndo, setRetainedUndo] = useState<ToastUndoAction | undefined>(undefined);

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

  useEffect(() => {
    const allowed = window.matchMedia(
      '(min-width: 901px) and (pointer: fine) and (prefers-reduced-motion: no-preference)'
    );
    let mx = 0,
      my = 0,
      sx = 0,
      sy = 0,
      raf = 0;

    const tick = () => {
      sx += (mx - sx) * 0.05;
      sy += (my - sy) * 0.05;
      if (depth.current) {
        depth.current.style.transform = `rotateY(${sx * 4}deg) rotateX(${-sy * 3}deg) translate3d(${sx * -14}px, ${sy * -10}px, 0)`;
      }
      if (room.current) {
        room.current.style.transform = `scale(1.04) translate(${sx * 18}px, ${sy * 12}px)`;
      }
      raf =
        Math.abs(mx - sx) + Math.abs(my - sy) > 0.001
          ? requestAnimationFrame(tick)
          : 0;
    };

    const move = (e: PointerEvent) => {
      mx = e.clientX / window.innerWidth - 0.5;
      my = e.clientY / window.innerHeight - 0.5;
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const stop = () => {
      window.removeEventListener('pointermove', move);
      cancelAnimationFrame(raf);
      raf = 0;
      depth.current?.style.removeProperty('transform');
      room.current?.style.removeProperty('transform');
    };

    const apply = () => {
      stop();
      if (allowed.matches) {
        window.addEventListener('pointermove', move);
      }
    };

    apply();
    allowed.addEventListener('change', apply);
    return () => {
      stop();
      allowed.removeEventListener('change', apply);
    };
  }, []);

  const handleUndo = async () => {
    if (!retainedUndo) return;
    const action = retainedUndo;
    onDismissToast?.();
    await action.onUndo();
  };

  return (
    <div className={cx('hv-app', className)}>
      <div
        ref={room}
        className="hv-room"
        style={
          roomImage
            ? ({ '--hv-room-image': `url("${roomImage}")` } as CSSProperties)
            : undefined
        }
      />
      <div className="hv-stage">
        <div ref={depth} className="hv-shell">
          {tabs}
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
