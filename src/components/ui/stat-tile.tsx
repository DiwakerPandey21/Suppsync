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
  default: "text-white",
  teal: "text-[#7ee8d0]",
  ember: "text-[#e3fbb0]",
}

const iconContainerClasses: Record<StatTileTone, string> = {
  default: "bg-white/10 text-white border-white/16",
  teal: "bg-[#3cc4b4]/20 text-[#7ee8d0] border-[#7ee8d0]/30",
  ember: "bg-[#e3fbb0]/18 text-[#e3fbb0] border-[#e3fbb0]/30",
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
        "bg-white/[0.075] text-white border border-white/14 rounded-[var(--radius-card)] p-4 sm:p-5 flex flex-col justify-between gap-2",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12.5px] font-medium text-white/82">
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
            "text-2xl font-bold tracking-tight tabular-nums",
            valueToneClasses[tone]
          )}
        >
          {value}
        </div>
        {sublabel ? (
          <p className="text-[12.5px] text-white/80">{sublabel}</p>
        ) : null}
      </div>
    </div>
  )
}
