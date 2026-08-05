import * as React from "react"

import { cn } from "@/lib/utils"

/** Standard page header for feature views. The page title already lives in the
 *  topbar, so `title`/`description` are optional, most pages now pass only an
 *  actions slot (right-aligned). Renders nothing when given neither. */
export function MinePageHeader({
  title,
  description,
  children,
  className,
}: {
  title?: string
  description?: string
  children?: React.ReactNode
  className?: string
}) {
  const hasHeading = Boolean(title || description)
  if (!hasHeading && !children) return null

  return (
    <div
      className={cn(
        "flex flex-wrap items-start gap-3",
        hasHeading ? "justify-between" : "justify-end",
        className
      )}
    >
      {hasHeading && (
        <div className="flex flex-col gap-1">
          {title && <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>}
          {description && <p className="max-w-prose text-sm text-muted-foreground">{description}</p>}
        </div>
      )}
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}
