import * as React from "react"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

export type MineStatus = "active" | "normal" | "watch" | "critical" | "draft"

const statusStyles: Record<MineStatus, string> = {
  active: "border-signal/25 bg-signal/10 text-signal",
  normal: "border-success/25 bg-success-subtle text-success-foreground",
  watch: "border-warning/30 bg-warning-subtle text-warning-foreground",
  critical: "border-destructive/30 bg-destructive/10 text-destructive",
  draft: "border-border bg-muted text-muted-foreground",
}

export function MineStatusBadge({
  status,
  dot = true,
  icon,
  className,
  children,
  ...props
}: React.ComponentProps<typeof Badge> & {
  status: MineStatus
  dot?: boolean
  icon?: React.ReactNode
}) {
  return (
    <Badge className={cn("font-semibold", statusStyles[status], className)} {...props}>
      {icon ?? (dot ? <span className="size-1.5 rounded-full bg-current" aria-hidden /> : null)}
      {children}
    </Badge>
  )
}
