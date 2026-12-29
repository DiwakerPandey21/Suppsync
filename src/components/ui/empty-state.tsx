import * as React from "react"

import { cn } from "@/lib/utils"

interface EmptyStateProps {
  icon?: React.ReactNode
  title: React.ReactNode
  description: React.ReactNode
  action?: React.ReactNode
  className?: string
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      data-slot="empty-state"
      className={cn(
        "bg-[var(--hv-card)] text-[var(--hv-text)] border border-[var(--hv-line)] rounded-[var(--radius-card)] px-6 py-10 text-center flex flex-col items-center justify-center gap-3",
        className
      )}
    >
      {icon ? (
        <div className="flex size-11 items-center justify-center rounded-full bg-[var(--hv-badge-bg)] text-[var(--hv-accent-ink)] border border-[var(--hv-badge-border)]">
          {icon}
        </div>
      ) : null}
      <div className="max-w-md space-y-1">
        <h3 className="font-display text-[17.5px] font-semibold tracking-tight text-[var(--hv-text)]">
          {title}
        </h3>
        <p className="text-sm text-[var(--hv-mute)] leading-relaxed">
          {description}
        </p>
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  )
}
