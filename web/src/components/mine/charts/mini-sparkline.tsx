import * as React from "react"
import { Area, AreaChart, XAxis } from "recharts"

import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { cn } from "@/lib/utils"

/** One point on a sparkline. Declared here so the chart stays a pure
 *  presentational component with no dependency on any data module. */
export interface SparkPoint {
  i: number
  /** Short label for the tooltip (a clock time, a date, a period). */
  t: string
  value: number
}

/** Tiny filled trend line for KPI cards and compact panels: token-driven, no
 *  axes. Hovering reveals a tooltip with the point label and value. */
export function MiniSparkline({
  data,
  color = "var(--chart-2)",
  label = "Value",
  className,
}: {
  data: SparkPoint[]
  color?: string
  label?: string
  className?: string
}) {
  const gradientId = React.useId()
  const config = { value: { label, color } } satisfies ChartConfig

  return (
    <ChartContainer config={config} className={cn("aspect-auto h-10 w-full", className)}>
      <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.28} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis dataKey="t" hide />
        <ChartTooltip cursor={{ stroke: "var(--border)", strokeWidth: 1 }} content={<ChartTooltipContent indicator="dot" />} />
        <Area
          dataKey="value"
          type="monotone"
          stroke={color}
          strokeWidth={2}
          fill={`url(#${gradientId})`}
          dot={false}
          activeDot={{ r: 3 }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ChartContainer>
  )
}
