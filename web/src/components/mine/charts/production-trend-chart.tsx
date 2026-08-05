import * as React from "react"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { cn } from "@/lib/utils"

/** One point on the trend chart. Declared here so the chart stays a pure
 *  presentational component with no dependency on any data module. */
export interface ProductionPoint {
  t: string
  actual: number
  target: number
  forecast: number
}

const config = {
  actual: { label: "Actual", color: "var(--chart-2)" },
  forecast: { label: "Forecast", color: "var(--chart-1)" },
  target: { label: "Target", color: "var(--muted-foreground)" },
} satisfies ChartConfig

/** Cumulative shift production: Actual (graphite, filled) vs Target (dashed
 *  plan) vs Forecast (red accent, dashed). Tons formatted as k. */
export function ProductionTrendChart({ data, className }: { data: ProductionPoint[]; className?: string }) {
  const fillId = React.useId()

  return (
    <ChartContainer config={config} className={cn("aspect-auto h-[200px] w-full", className)}>
      <AreaChart data={data} margin={{ left: 4, right: 8, top: 8, bottom: 0 }}>
        <defs>
          <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-actual)" stopOpacity={0.25} />
            <stop offset="100%" stopColor="var(--color-actual)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="t" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={34}
          tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Area
          dataKey="target"
          type="monotone"
          stroke="var(--color-target)"
          strokeDasharray="4 4"
          strokeWidth={1.5}
          fill="none"
          dot={false}
          isAnimationActive={false}
        />
        <Area
          dataKey="actual"
          type="monotone"
          stroke="var(--color-actual)"
          strokeWidth={2}
          fill={`url(#${fillId})`}
          dot={false}
          isAnimationActive={false}
        />
        <Area
          dataKey="forecast"
          type="monotone"
          stroke="var(--color-forecast)"
          strokeDasharray="5 3"
          strokeWidth={2}
          fill="none"
          dot={false}
          isAnimationActive={false}
        />
      </AreaChart>
    </ChartContainer>
  )
}
