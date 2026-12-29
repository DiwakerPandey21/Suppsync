import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-[var(--radius-control)] text-sm font-semibold whitespace-nowrap transition-all outline-none focus-visible:border-[var(--hv-ring)] focus-visible:ring-[3px] focus-visible:ring-[var(--hv-ring)]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hv-ring)] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-[var(--hv-destructive-border)] aria-invalid:ring-[var(--hv-destructive-bg)] [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)] hover:opacity-90 shadow-xs",
        mint: "bg-[image:var(--hv-grad)] text-[#1d3a35] hover:brightness-105 shadow-xs",
        destructive:
          "bg-[#e56b5e] text-[#1b1d19] hover:bg-[#f28478] focus-visible:ring-[#e56b5e]/35",
        outline:
          "border border-[var(--hv-pill-border)] bg-[var(--hv-pill-bg)] text-[var(--hv-text)] shadow-xs hover:bg-[var(--hv-card-hover)] hover:border-[var(--hv-border-strong)]",
        secondary:
          "bg-[var(--hv-pill-bg)] text-[var(--hv-text)] hover:bg-[var(--hv-card-hover)]",
        ghost:
          "text-[var(--hv-text)] hover:bg-[var(--hv-pill-bg)]",
        link: "text-[var(--hv-accent-ink)] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        xs: "h-6 gap-1 rounded-[var(--radius-control)] px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 rounded-[var(--radius-control)] px-3 has-[>svg]:px-2.5",
        lg: "h-10 rounded-[var(--radius-control)] px-6 has-[>svg]:px-4",
        icon: "size-9",
        "icon-xs": "size-6 rounded-[var(--radius-control)] [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
