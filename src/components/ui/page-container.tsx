import * as React from "react"

import { cn } from "@/lib/utils"

interface PageContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  as?: "div" | "main" | "section"
}

export function PageContainer({
  as: Component = "div",
  className,
  children,
  ...props
}: PageContainerProps) {
  return (
    <Component
      data-slot="page-container"
      className={cn(
        "w-full max-w-[var(--content-max-width)] mx-auto px-1 sm:px-2 py-2 sm:py-3",
        className
      )}
      {...props}
    >
      {children}
    </Component>
  )
}
