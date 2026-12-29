import * as React from "react"

import { cn } from "@/lib/utils"

type StatTileTone = "default" | "teal" | "ember"

interface StatTileProps {
  label: React.ReactNode
  value: React.ReactNode
  sublabel?: React.ReactNode
  icon?: React.ReactNode
  tone?: StatTileTone
  className?: string
}

const valueToneClasses: Record<StatTileTone, string> = {
  default: "text-[var(--hv-text)]",
  teal: "text-[var(--hv-accent-ink)]",
  ember: "text-[var(--hv-accent-warm)]",
}

const iconContainerClasses: Record<StatTileTone, string> = {
  default: "bg-[var(--hv-pill-bg)] text-[var(--hv-text)] border-[var(--hv-pill-border)]",
  teal: "bg-[var(--hv-badge-bg)] text-[var(--hv-accent-ink)] border-[var(--hv-badge-border)]",
  ember: "bg-[var(--hv-warm-bg)] text-[var(--hv-accent-warm)] border-[var(--hv-warm-border)]",
}

export function StatTile({
  label,
  value,
  sublabel,
  icon,
  tone = "default",
  className,
}: StatTileProps) {
  return (
    <div
      data-slot="stat-tile"
      className={cn(
        "bg-[var(--hv-card)] text-[var(--hv-text)] border border-[var(--hv-line)] rounded-[var(--radius-card)] p-4 sm:p-5 flex flex-col justify-between gap-2",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12.5px] font-medium text-[var(--hv-mute)]">
          {label}
        </span>
        {icon ? (
          <span
            className={cn(
              "inline-flex size-8 shrink-0 items-center justify-center rounded-full border",
              iconContainerClasses[tone]
            )}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <div className="space-y-0.5">
        <div
          className={cn(
            "font-display text-2xl font-bold tracking-tight tabular-nums",
            valueToneClasses[tone]
          )}
        >
          {value}
        </div>
        {sublabel ? (
          <p className="text-[12.5px] text-[var(--hv-mute)]">{sublabel}</p>
        ) : null}
      </div>
    </div>
  )
}
