import * as React from "react"
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, XAxis, YAxis } from "recharts"

import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { useI18n } from "@/i18n/i18n"
import { formatCompact } from "@/lib/format"
import { cn } from "@/lib/utils"

export interface FrTrendPoint {
  t: string
  /** Measured. Solid line with gradient fill. */
  actual: number | null
  /** SPO baseline. Dotted line. */
  baseline: number | null
  /** Forecast centre. Dashed line, drawn with its interval band. */
  forecast?: number | null
  /** Lower bound of the forecast interval. */
  lower?: number | null
  /** Width of the interval, stacked on top of lower to shade the band. */
  band?: number | null
}

export function FrTrendChart({
  data,
  planValue,
  unitLabel,
  className,
  formatValue,
}: {
  data: FrTrendPoint[]
  /** Threshold drawn as a dashed reference line, e.g. the plan Fuel Ratio. */
  planValue?: number | null
  unitLabel?: string
  className?: string
  formatValue?: (value: number) => string
}) {
  const { t, locale } = useI18n()
  const fillId = React.useId()

  const config = React.useMemo(() => {
    const hasBaseline = data.some((point) => point.baseline != null)
    const hasForecast = data.some((point) => point.forecast != null)
    const conf: ChartConfig = {
      actual: { label: t("chart.actual"), color: "var(--chart-1)" },
    }
    if (hasBaseline) {
      conf.baseline = { label: t("chart.baseline"), color: "var(--chart-2)" }
    }
    if (hasForecast) {
      conf.forecast = { label: t("chart.forecast"), color: "var(--chart-4)" }
    }
    return conf
  }, [data, t])

  const defaultFormat = React.useCallback(
    (value: number) => {
      const abs = Math.abs(value)
      if (abs >= 10000) {
        return formatCompact(value, locale)
      }
      return value.toLocaleString(locale, {
        minimumFractionDigits: value % 1 === 0 ? 0 : 2,
        maximumFractionDigits: 2,
      })
    },
    [locale]
  )

  const tickFormat = React.useCallback(
    (value: number) => {
      if (Math.abs(value) >= 10000) {
        return formatCompact(value, locale)
      }
      return formatValue ? formatValue(value) : defaultFormat(value)
    },
    [formatValue, defaultFormat, locale]
  )

  const tooltipFormat = formatValue ?? defaultFormat

  return (
    <ChartContainer config={config} className={cn("aspect-auto h-[260px] w-full", className)}>
      <ComposedChart data={data} margin={{ left: 8, right: 12, top: 8, bottom: 0 }}>
        <defs>
          <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-actual)" stopOpacity={0.24} />
            <stop offset="100%" stopColor="var(--color-actual)" stopOpacity={0} />
          </linearGradient>
        </defs>

        <CartesianGrid vertical={false} />
        <XAxis dataKey="t" tickLine={false} axisLine={false} tickMargin={8} minTickGap={28} />
        <YAxis tickLine={false} axisLine={false} width={64} tickFormatter={tickFormat} />
        <ChartTooltip
          content={<ChartTooltipContent formatter={(value) => tooltipFormat(Number(value))} />}
        />
        <ChartLegend content={<ChartLegendContent />} />

        {planValue != null ? (
          <ReferenceLine
            y={planValue}
            stroke="var(--muted-foreground)"
            strokeDasharray="6 4"
            strokeWidth={1.5}
            label={{
              value: unitLabel
                ? `${t("chart.plan")} ${defaultFormat(planValue)} ${unitLabel}`
                : t("chart.plan"),
              position: "insideTopRight",
              fill: "var(--muted-foreground)",
              fontSize: 11,
            }}
          />
        ) : null}

        <Area
          dataKey="lower"
          stackId="band"
          stroke="none"
          fill="transparent"
          isAnimationActive={false}
          legendType="none"
          tooltipType="none"
        />
        <Area
          dataKey="band"
          stackId="band"
          stroke="none"
          fill="var(--color-forecast)"
          fillOpacity={0.16}
          isAnimationActive={false}
          legendType="none"
          tooltipType="none"
        />

        <Area
          dataKey="actual"
          type="monotone"
          stroke="var(--color-actual)"
          strokeWidth={2}
          fill={`url(#${fillId})`}
          dot={false}
          connectNulls={false}
          isAnimationActive={false}
        />
        <Line
          dataKey="baseline"
          type="monotone"
          stroke="var(--color-baseline)"
          strokeDasharray="2 3"
          strokeWidth={1.5}
          dot={false}
          isAnimationActive={false}
        />
        <Line
          dataKey="forecast"
          type="monotone"
          stroke="var(--color-forecast)"
          strokeDasharray="5 3"
          strokeWidth={2}
          dot={false}
          connectNulls={false}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ChartContainer>
  )
}
