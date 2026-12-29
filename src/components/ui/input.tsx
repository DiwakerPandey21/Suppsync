import * as React from "react"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-10 w-full min-w-0 rounded-[var(--radius-control)] border border-[var(--hv-input-border)] bg-[var(--hv-input-bg)] px-4 py-1.5 text-base text-[var(--hv-text)] shadow-xs transition-[color,box-shadow,border-color,background-color] outline-none selection:bg-[#7ee8d0] selection:text-[#1d3a35] file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-[var(--hv-text)] placeholder:text-[var(--hv-mute)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        "focus-visible:border-[var(--hv-ring)] focus-visible:bg-[var(--hv-card-hover)] focus-visible:ring-[3px] focus-visible:ring-[var(--hv-ring)]/35",
        "aria-invalid:border-[var(--hv-destructive-border)] aria-invalid:ring-[var(--hv-destructive-bg)]",
        className
      )}
      {...props}
    />
  )
}

export { Input }
