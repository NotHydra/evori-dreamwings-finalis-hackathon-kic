import {
  CartesianGrid,
  Cell,
  ReferenceArea,
  Scatter,
  ScatterChart,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts"

import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { useI18n } from "@/i18n/i18n"
import { cn } from "@/lib/utils"

export interface OutlierPoint {
  label: string
  x: number
  y: number
  /** Marks a point outside the SPO range. Shape and label carry it too, not only colour. */
  outlier: boolean
}

/**
 * Implied consumption against a chosen axis, with the SPO band shaded. Points outside the band
 * are a signal to investigate, not an error, so they are marked rather than hidden.
 */
export function OutlierScatterChart({
  data,
  xLabel,
  yLabel,
  band,
  formatX,
  formatY,
  className,
}: {
  data: OutlierPoint[]
  xLabel: string
  yLabel: string
  /** The acceptable range on the y axis, drawn as a shaded region. */
  band?: { low: number; high: number } | null
  formatX: (value: number) => string
  formatY: (value: number) => string
  className?: string
}) {
  const { t } = useI18n()
  const config = { y: { label: yLabel, color: "var(--chart-3)" } } satisfies ChartConfig

  return (
    <ChartContainer config={config} className={cn("aspect-auto h-[260px] w-full", className)}>
      <ScatterChart margin={{ left: 4, right: 12, top: 12, bottom: 8 }}>
        <CartesianGrid />
        <XAxis
          type="number"
          dataKey="x"
          name={xLabel}
          tickLine={false}
          axisLine={false}
          tickFormatter={formatX}
        />
        <YAxis
          type="number"
          dataKey="y"
          name={yLabel}
          tickLine={false}
          axisLine={false}
          width={48}
          tickFormatter={formatY}
        />
        <ZAxis range={[60, 60]} />

        {band ? (
          <ReferenceArea
            y1={band.low}
            y2={band.high}
            fill="var(--success)"
            fillOpacity={0.08}
            stroke="var(--success)"
            strokeOpacity={0.25}
            strokeDasharray="4 4"
            label={{
              value: t("chart.spoRange"),
              position: "insideTopLeft",
              fill: "var(--muted-foreground)",
              fontSize: 11,
            }}
          />
        ) : null}

        <ChartTooltip
          cursor={{ strokeDasharray: "3 3" }}
          content={
            <ChartTooltipContent
              labelKey="label"
              formatter={(value, name) =>
                name === "y" ? formatY(Number(value)) : formatX(Number(value))
              }
            />
          }
        />

        <Scatter data={data} isAnimationActive={false}>
          {data.map((point) => (
            <Cell
              key={point.label}
              fill={point.outlier ? "var(--chart-1)" : "var(--chart-3)"}
              fillOpacity={point.outlier ? 0.95 : 0.55}
            />
          ))}
        </Scatter>
      </ScatterChart>
    </ChartContainer>
  )
}
