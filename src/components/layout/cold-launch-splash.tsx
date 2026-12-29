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
      data-splash-style="ashlar"
      data-fading={fading ? "true" : "false"}
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden px-6 transition-opacity duration-150 ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      style={{
        backgroundColor: "#0a0907",
        backgroundImage:
          "radial-gradient(ellipse 46% 38% at 50% 46%, rgba(186, 152, 111, 0.24) 0%, rgba(126, 145, 114, 0.10) 42%, rgba(10, 9, 7, 0.96) 76%, #070605 100%)",
      }}
    >
      {/* Subtle architectural ambient halo — zero boxed card edges */}
      <div className="relative flex flex-col items-center justify-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 h-[320px] w-[320px] rounded-full blur-2xl"
          style={{
            background:
              "radial-gradient(circle, rgba(236, 230, 220, 0.22) 0%, rgba(186, 152, 111, 0.18) 38%, rgba(10, 9, 7, 0) 72%)",
          }}
        />

        {/* Floating SuppSync emblem with seamless feathered warm spotlight — zero hard edges */}
        <div className="hv-ashlar-emblem relative flex items-center justify-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-[380px] w-[380px] rounded-full"
            style={{
              background:
                "radial-gradient(circle closest-side, rgba(244, 241, 234, 0.92) 0%, rgba(236, 230, 220, 0.68) 28%, rgba(186, 152, 111, 0.24) 50%, rgba(126, 145, 114, 0.08) 70%, rgba(10, 9, 7, 0) 94%)",
            }}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/suppsync-logo-stacked.png"
            alt="SuppSync"
            width={128}
            height={128}
            decoding="sync"
            className="relative h-28 w-28 sm:h-32 sm:w-32 object-contain"
          />
        </div>

        {/* Hairline amber-to-mint loading bar */}
        <div
          aria-hidden="true"
          className="relative mt-10 h-[2px] w-[220px] sm:w-[250px] overflow-hidden rounded-full"
          style={{ backgroundColor: "rgba(255, 255, 255, 0.14)" }}
        >
          <div
            className="hv-ashlar-bar h-full w-full rounded-full"
            style={{
              background:
                "linear-gradient(90deg, #ba986f 0%, #d5bc99 62%, #7ee8d0 100%)",
              boxShadow: "0 0 12px rgba(213, 188, 153, 0.55)",
            }}
          />
        </div>

        {/* Minimalist wide-tracked tagline */}
        <p
          className="relative mt-4 text-center text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.34em]"
          style={{ color: "rgba(236, 230, 220, 0.72)" }}
        >
          Daily Protocol Sync
        </p>
      </div>
    </div>
  );
}
