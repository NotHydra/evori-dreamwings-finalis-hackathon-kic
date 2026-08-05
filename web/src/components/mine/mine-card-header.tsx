import * as React from "react"

import { IconTile } from "@/components/mine/icon-tile"
import { cn } from "@/lib/utils"

/**
 * Unified card section header: title (+ optional count badge), supporting line,
 * optional leading icon chip, and a right-aligned action slot. `border-b` is
 * built in, so it drops straight into a `Card className="p-0"` above content or a
 * table. Replaces the hand-rolled `<div className="border-b p-4">` headers.
 */
export function MineCardHeader({
  title,
  description,
  count,
  icon,
  action,
  className,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  count?: number
  icon?: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex items-center justify-between gap-3 border-b border-border p-4", className)}>
      <div className="flex min-w-0 items-center gap-2.5">
        {icon ? (
          <IconTile tone="neutral" size="sm">
            {icon}
          </IconTile>
        ) : null}
        <div className="flex min-w-0 flex-col">
          <div className="flex items-center gap-2">
            <span className="font-heading text-sm font-semibold">{title}</span>
            {count != null ? (
              <span className="rounded-full bg-muted px-1.5 text-2xs font-semibold tabular-nums text-muted-foreground">
                {count}
              </span>
            ) : null}
          </div>
          {description ? <div className="text-xs text-muted-foreground">{description}</div> : null}
        </div>
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </div>
  )
}
