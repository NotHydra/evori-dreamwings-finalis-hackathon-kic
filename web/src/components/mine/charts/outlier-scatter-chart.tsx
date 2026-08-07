import { CartesianGrid, ReferenceArea, Scatter, ScatterChart, XAxis, YAxis } from "recharts"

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

const DOT_RADIUS = 5

function OutlierDot({ cx, cy, payload }: { cx?: number; cy?: number; payload?: OutlierPoint }) {
  if (cx == null || cy == null) return null

  if (payload?.outlier) {
    const r = DOT_RADIUS + 1
    const points = `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`
    return (
      <polygon
        points={points}
        fill="var(--chart-1)"
        fillOpacity={0.9}
        stroke="var(--background)"
        strokeWidth={1.5}
      />
    )
  }

  return (
    <circle
      cx={cx}
      cy={cy}
      r={DOT_RADIUS}
      fill="var(--chart-3)"
      fillOpacity={0.6}
      stroke="var(--background)"
      strokeWidth={1.5}
    />
  )
}

/**
 * Implied consumption against a chosen axis, with the SPO band shaded. Points outside the band
 * are a signal to investigate, not an error, so they are marked with a diamond, not just colour.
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
    <div className="flex flex-col gap-3">
      <ChartContainer config={config} className={cn("aspect-auto h-[260px] w-full", className)}>
        <ScatterChart margin={{ left: 4, right: 12, top: 12, bottom: 8 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            type="number"
            dataKey="x"
            name={xLabel}
            tickLine={false}
            axisLine={false}
            tickFormatter={formatX}
            label={{ value: xLabel, position: "insideBottom", offset: -4, fontSize: 11 }}
          />
          <YAxis
            type="number"
            dataKey="y"
            name={yLabel}
            tickLine={false}
            axisLine={false}
            width={48}
            tickFormatter={formatY}
            label={{ value: yLabel, angle: -90, position: "insideLeft", fontSize: 11 }}
          />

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

          <Scatter data={data} shape={OutlierDot} isAnimationActive={false} />
        </ScatterChart>
      </ChartContainer>

      <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-(--chart-3) opacity-60" />
          {t("unit.withinRange")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rotate-45 bg-(--chart-1)" />
          {t("chart.outlier")}
        </span>
      </div>
    </div>
  )
}
