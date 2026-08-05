import * as React from "react"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

export type MineStatus = "active" | "normal" | "watch" | "critical" | "draft"

const statusStyles: Record<MineStatus, string> = {
  active: "border-primary/25 bg-accent text-accent-foreground",
  normal: "border-success/25 bg-success-subtle text-success-foreground",
  watch: "border-warning/30 bg-warning-subtle text-warning-foreground",
  critical: "border-destructive/30 bg-destructive/10 text-destructive",
  draft: "border-border bg-muted text-muted-foreground",
}

/** Operational status badge: a thin domain wrapper over shadcn Badge.
 *  Maps a semantic status to token-driven colors, with an optional status dot. */
export function MineStatusBadge({
  status,
  dot = true,
  className,
  children,
  ...props
}: React.ComponentProps<typeof Badge> & {
  status: MineStatus
  dot?: boolean
}) {
  return (
    <Badge className={cn("font-semibold", statusStyles[status], className)} {...props}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </Badge>
  )
}
