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
  default: "text-foreground",
  teal: "text-[#1B6B78]",
  ember: "text-[#A82117]",
}

const iconContainerClasses: Record<StatTileTone, string> = {
  default: "bg-secondary text-foreground border-border",
  teal: "bg-accent text-[#1B6B78] border-[#1B6B78]/25",
  ember: "bg-secondary text-[#A82117] border-[#A82117]/25",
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
        "bg-card text-card-foreground border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-card)] p-4 sm:p-5 flex flex-col justify-between gap-2",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {label}
        </span>
        {icon ? (
          <span
            className={cn(
              "inline-flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] border",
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
            "text-2xl font-bold tracking-tight tabular-nums",
            valueToneClasses[tone]
          )}
        >
          {value}
        </div>
        {sublabel ? (
          <p className="text-xs text-muted-foreground">{sublabel}</p>
        ) : null}
      </div>
    </div>
  )
}
