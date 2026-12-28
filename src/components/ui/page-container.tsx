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
        "max-w-[var(--content-max-width)] mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8",
        className
      )}
      {...props}
    >
      {children}
    </Component>
  )
}
