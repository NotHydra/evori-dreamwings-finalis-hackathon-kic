import * as React from "react"

import { IconTile, type IconTone } from "@/components/mine/icon-tile"
import { Card } from "@/components/ui/card"
import { ArrowDown, ArrowUp } from "@/lib/icons"
import { cn } from "@/lib/utils"

type Trend = "up" | "down" | "flat"

const trendColor: Record<Trend, string> = {
  up: "text-success-foreground",
  down: "text-destructive-text",
  flat: "text-muted-foreground",
}

const deltaChip: Record<Trend, string> = {
  up: "bg-success-subtle text-success-foreground",
  down: "bg-destructive-subtle text-destructive-text",
  flat: "bg-muted text-muted-foreground",
}

export type { IconTone }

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
    <Card className={cn("gap-0", className)}>
      <div className="flex items-center justify-between gap-3 px-4 pt-3.5">
        <span className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
          {label}
        </span>
        {icon ? (
          <IconTile tone={iconTone} size="sm">
            {icon}
          </IconTile>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col gap-1.5 px-4 pt-1.5">
        <span className="block min-w-0 font-mono text-xl leading-tight font-bold whitespace-nowrap text-foreground tabular-nums sm:text-2xl">
          {value}
        </span>
        {meta || delta ? (
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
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
      {spark ? <div className="mt-2.5 px-2">{spark}</div> : null}
      {children ? <div className="flex flex-wrap gap-1.5 px-4 pt-2 pb-3.5">{children}</div> : null}
    </Card>
  )
}
