"use client";

import { useEffect, useState } from "react";

// Module-level flag ensures the splash shows only on cold page load / full refresh
// and never re-triggers across in-app Next.js <Link> / router.push navigation.
let hasShownColdSplash = false;

export interface ColdLaunchSplashProps {
  durationMs?: number;
}

export function ColdLaunchSplash({ durationMs = 1000 }: ColdLaunchSplashProps) {
  const [rendered, setRendered] = useState<boolean>(() => !hasShownColdSplash);
  const [fading, setFading] = useState<boolean>(false);

  useEffect(() => {
    if (!rendered || hasShownColdSplash) {
      return;
    }

    const totalMs = Math.max(0, durationMs);
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      const reducedMs = Math.min(totalMs, 150);
      const doneTimer = window.setTimeout(() => {
        // Flip only on completion so React 19 StrictMode double-effects do not skip the cold splash.
        hasShownColdSplash = true;
        setRendered(false);
      }, reducedMs);

      return () => {
        window.clearTimeout(doneTimer);
      };
    }

    const fadeMs = Math.min(150, Math.round(totalMs * 0.15));
    const holdMs = Math.max(0, totalMs - fadeMs);

    const fadeTimer = window.setTimeout(() => {
      setFading(true);
    }, holdMs);

    const doneTimer = window.setTimeout(() => {
      // Flip only on completion so React 19 StrictMode double-effects do not skip the cold splash.
      hasShownColdSplash = true;
      setRendered(false);
    }, totalMs);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [durationMs, rendered]);

  if (!rendered || hasShownColdSplash) {
    return null;
  }

  return (
    <div
      role="status"
      aria-label="Loading SuppSync"
      aria-live="polite"
      data-cold-splash="true"
      data-fading={fading ? "true" : "false"}
      className={`fixed inset-0 z-[100] flex items-center justify-center px-6 transition-opacity duration-150 ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      style={{
        backgroundColor: "var(--hv-glass-strong, #faf8f4)",
        color: "var(--hv-text, #1a221b)",
      }}
    >
      <div
        className="flex flex-col items-center gap-3 rounded-3xl border px-10 py-8 shadow-2xl"
        style={{
          backgroundColor: "#f4f1ea",
          color: "#1a221b",
          borderColor: "rgba(92, 70, 48, 0.22)",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/suppsync-logo-stacked.png"
          alt="SuppSync"
          width={112}
          height={112}
          decoding="sync"
          className="h-24 w-24 object-contain"
        />
        <span className="text-lg font-semibold tracking-tight text-[#1a221b]">
          SuppSync
        </span>
        <span className="text-xs font-medium uppercase tracking-[0.18em] text-[#4c574d]">
          Daily Protocol Sync
        </span>
      </div>
    </div>
  );
}
