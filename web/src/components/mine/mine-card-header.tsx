import * as React from "react"

import { IconTile } from "@/components/mine/icon-tile"
import { cn } from "@/lib/utils"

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
    <div
      data-slot="card-header"
      className={cn(
        "relative z-0 flex items-center justify-between gap-3 border-b-0 bg-muted/35 p-4",
        className
      )}
    >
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
              <span className="rounded-full border border-border bg-card px-1.5 text-2xs font-semibold text-muted-foreground tabular-nums">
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
