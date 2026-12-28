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
        "bg-card text-card-foreground border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-card)] px-6 py-10 text-center flex flex-col items-center justify-center gap-3",
        className
      )}
    >
      {icon ? (
        <div className="flex size-11 items-center justify-center rounded-[var(--radius-control)] bg-secondary text-foreground border border-border">
          {icon}
        </div>
      ) : null}
      <div className="max-w-md space-y-1">
        <h3 className="text-base font-semibold tracking-tight text-foreground">
          {title}
        </h3>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {description}
        </p>
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  )
}
