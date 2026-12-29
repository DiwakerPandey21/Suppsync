import * as React from "react"

import { cn } from "@/lib/utils"

type SectionCardPadding = boolean | "none" | "sm" | "md" | "lg"

interface SectionCardProps {
  title?: React.ReactNode
  subtitle?: React.ReactNode
  icon?: React.ReactNode
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
  padding?: SectionCardPadding
}

const paddingClasses: Record<Exclude<SectionCardPadding, boolean>, string> = {
  none: "",
  sm: "p-4 sm:p-5",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
}

export function SectionCard({
  title,
  subtitle,
  icon,
  action,
  children,
  className,
  padding = true,
}: SectionCardProps) {
  const resolvedPadding =
    typeof padding === "boolean"
      ? padding
        ? paddingClasses.md
        : paddingClasses.none
      : paddingClasses[padding]

  const hasHeader = Boolean(title || subtitle || icon || action)

  return (
    <section
      data-slot="section-card"
      className={cn(
        "bg-[var(--hv-card)] text-[var(--hv-text)] border border-[var(--hv-line)] rounded-[var(--radius-card)]",
        resolvedPadding,
        className
      )}
    >
      {hasHeader ? (
        <div
          className={cn(
            "flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4",
            padding === false || padding === "none" ? "px-5 pt-5 pb-4 sm:px-6 sm:pt-6" : "mb-4"
          )}
        >
          <div className="flex min-w-0 items-start gap-3">
            {icon ? (
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--hv-badge-bg)] text-[var(--hv-accent-ink)] border border-[var(--hv-badge-border)]">
                {icon}
              </div>
            ) : null}
            <div className="min-w-0 space-y-0.5">
              {title ? (
                <h2 className="font-display text-[17.5px] font-semibold tracking-tight text-[var(--hv-text)]">
                  {title}
                </h2>
              ) : null}
              {subtitle ? (
                <p className="text-[12.5px] text-[var(--hv-mute)] leading-relaxed">
                  {subtitle}
                </p>
              ) : null}
            </div>
          </div>
          {action ? <div className="min-w-0 sm:shrink-0">{action}</div> : null}
        </div>
      ) : null}
      <div>{children}</div>
    </section>
  )
}
