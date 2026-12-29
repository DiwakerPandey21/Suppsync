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
      <div className="h-24 rounded-[28px] bg-white/[0.075] border border-white/14 animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Array.from({ length: Math.max(1, rows) }, (_, i) => (
          <div
            key={i}
            className="h-32 rounded-[28px] bg-white/[0.075] border border-white/14 animate-pulse"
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
        "rounded-[28px] border border-[#ffd0ca]/30 bg-[#e56b5e]/12 p-6 text-center flex flex-col items-center justify-center gap-3 text-white",
        className
      )}
    >
      <div className="flex size-11 items-center justify-center rounded-full bg-[#e56b5e]/20 border border-[#ffd0ca]/30 text-[#ffd0ca]">
        <AlertTriangle className="size-5" aria-hidden="true" />
      </div>
      <div className="max-w-md space-y-1">
        <h3 className="text-[17.5px] font-semibold tracking-tight text-white">
          {title}
        </h3>
        <p className="text-sm text-[#ffd0ca] leading-relaxed">{message}</p>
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
