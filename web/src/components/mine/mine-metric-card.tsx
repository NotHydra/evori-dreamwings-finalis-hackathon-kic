import * as React from "react"
import { ArrowDown, ArrowUp } from "@/lib/icons"

import { Card } from "@/components/ui/card"
import { IconTile, type IconTone } from "@/components/mine/icon-tile"
import { cn } from "@/lib/utils"

type Trend = "up" | "down" | "flat"

const trendColor: Record<Trend, string> = {
  up: "text-success-foreground",
  down: "text-destructive",
  flat: "text-muted-foreground",
}

const deltaChip: Record<Trend, string> = {
  up: "bg-success-subtle text-success-foreground",
  down: "bg-destructive-subtle text-destructive-text",
  flat: "bg-muted text-muted-foreground",
}

export type { IconTone }

/** KPI card: a domain wrapper over shadcn Card. Uppercase label,
 *  tabular-numeric value, optional trend-colored meta, an optional delta chip
 *  (arrow + value), a small tinted icon chip, and an optional full-width spark /
 *  visual slot below. */
export function MineMetricCard({
  label,
  value,
  meta,
  trend = "flat",
  delta,
  icon,
  iconTone = "neutral",
  spark,
  className,
  children,
}: {
  label: string
  value: React.ReactNode
  meta?: string
  trend?: Trend
  delta?: { value: string; direction: Trend }
  icon?: React.ReactNode
  iconTone?: IconTone
  /** Full-width visual under the value (e.g. a <MiniSparkline />). */
  spark?: React.ReactNode
  className?: string
  children?: React.ReactNode
}) {
  return (
    <Card className={cn("gap-0 py-3.5", className)}>
      <div className="flex items-start justify-between gap-2 px-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">{label}</span>
          <span className="font-mono text-[1.75rem] leading-none font-bold tabular-nums text-foreground">{value}</span>
          {meta || delta ? (
            <div className="flex items-center gap-1.5">
              {delta ? (
                <span
                  className={cn(
                    "inline-flex items-center gap-0.5 rounded px-1 py-px text-2xs font-semibold tabular-nums",
                    deltaChip[delta.direction]
                  )}
                >
                  {delta.direction === "up" ? (
                    <ArrowUp className="size-3" aria-hidden />
                  ) : delta.direction === "down" ? (
                    <ArrowDown className="size-3" aria-hidden />
                  ) : null}
                  {delta.value}
                </span>
              ) : null}
              {meta ? <span className={cn("text-xs", trendColor[trend])}>{meta}</span> : null}
            </div>
          ) : null}
        </div>
        {icon ? (
          <IconTile tone={iconTone} size="sm">
            {icon}
          </IconTile>
        ) : null}
      </div>
      {spark ? <div className="mt-2.5 px-2">{spark}</div> : null}
      {children ? <div className="flex flex-wrap gap-1.5 px-4 pt-2">{children}</div> : null}
    </Card>
  )
}
