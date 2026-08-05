import * as React from "react"

import { cn } from "@/lib/utils"

/** Shared empty / no-results state: muted icon, title, optional hint. */
export function EmptyState({
  icon,
  title,
  hint,
  className,
}: {
  icon?: React.ReactNode
  title: string
  hint?: string
  className?: string
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-1.5 px-6 py-10 text-center", className)}>
      {icon ? <span className="text-muted-foreground/50 [&>svg]:size-7" aria-hidden>{icon}</span> : null}
      <span className="text-sm font-medium text-foreground">{title}</span>
      {hint ? <span className="max-w-sm text-xs text-muted-foreground">{hint}</span> : null}
    </div>
  )
}
