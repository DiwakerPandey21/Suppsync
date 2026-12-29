import * as React from "react"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-10 w-full min-w-0 rounded-[var(--radius-control)] border border-white/28 bg-white/10 px-4 py-1.5 text-base text-white shadow-xs transition-[color,box-shadow,border-color,background-color] outline-none [color-scheme:dark] selection:bg-[#7ee8d0] selection:text-[#1d3a35] file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-white placeholder:text-white/65 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        "focus-visible:border-[#e3fbb0] focus-visible:bg-white/14 focus-visible:ring-[3px] focus-visible:ring-[#e3fbb0]/40",
        "aria-invalid:border-[#ffd0ca] aria-invalid:ring-[#e56b5e]/30",
        className
      )}
      {...props}
    />
  )
}

export { Input }
