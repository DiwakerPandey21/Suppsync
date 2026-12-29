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
        "bg-white/[0.075] text-white border border-white/14 rounded-[var(--radius-card)]",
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
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-[#7ee8d0] border border-white/16">
                {icon}
              </div>
            ) : null}
            <div className="min-w-0 space-y-0.5">
              {title ? (
                <h2 className="text-[17.5px] font-semibold tracking-tight text-white">
                  {title}
                </h2>
              ) : null}
              {subtitle ? (
                <p className="text-[12.5px] text-white/82 leading-relaxed">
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
