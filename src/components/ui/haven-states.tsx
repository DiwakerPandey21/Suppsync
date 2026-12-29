import * as React from "react"
import { AlertTriangle, RotateCcw } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "./button"

export function LoadingSkeleton({
  rows = 3,
  className,
}: {
  rows?: number
  className?: string
}) {
  return (
    <div
      data-slot="loading-skeleton"
      role="status"
      aria-label="Loading content"
      className={cn("space-y-4", className)}
    >
      <div className="h-24 rounded-[28px] bg-[var(--hv-card)] border border-[var(--hv-line)] animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Array.from({ length: Math.max(1, rows) }, (_, i) => (
          <div
            key={i}
            className="h-32 rounded-[28px] bg-[var(--hv-card)] border border-[var(--hv-line)] animate-pulse"
          />
        ))}
      </div>
      <span className="sr-only">Loading...</span>
    </div>
  )
}

export function ErrorState({
  title = "Unable to load this section",
  message,
  onRetry,
  actionLabel = "Try again",
  className,
}: {
  title?: string
  message: string
  onRetry?: () => void
  actionLabel?: string
  className?: string
}) {
  return (
    <div
      data-slot="error-state"
      role="alert"
      className={cn(
        "rounded-[28px] border border-[var(--hv-destructive-border)] bg-[var(--hv-destructive-bg)] p-6 text-center flex flex-col items-center justify-center gap-3 text-[var(--hv-text)]",
        className
      )}
    >
      <div className="flex size-11 items-center justify-center rounded-full bg-[var(--hv-destructive-bg)] border border-[var(--hv-destructive-border)] text-[var(--hv-destructive-text)]">
        <AlertTriangle className="size-5" aria-hidden="true" />
      </div>
      <div className="max-w-md space-y-1">
        <h3 className="font-display text-[17.5px] font-semibold tracking-tight text-[var(--hv-text)]">
          {title}
        </h3>
        <p className="text-sm text-[var(--hv-destructive-text)] leading-relaxed">{message}</p>
      </div>
      {onRetry ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="rounded-full"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          <span>{actionLabel}</span>
        </Button>
      ) : null}
    </div>
  )
}
