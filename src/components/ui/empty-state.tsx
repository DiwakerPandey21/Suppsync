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
        "bg-white/[0.075] text-white border border-white/14 rounded-[var(--radius-card)] px-6 py-10 text-center flex flex-col items-center justify-center gap-3",
        className
      )}
    >
      {icon ? (
        <div className="flex size-11 items-center justify-center rounded-full bg-white/10 text-[#7ee8d0] border border-white/16">
          {icon}
        </div>
      ) : null}
      <div className="max-w-md space-y-1">
        <h3 className="text-[17.5px] font-semibold tracking-tight text-white">
          {title}
        </h3>
        <p className="text-sm text-white/82 leading-relaxed">
          {description}
        </p>
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  )
}
