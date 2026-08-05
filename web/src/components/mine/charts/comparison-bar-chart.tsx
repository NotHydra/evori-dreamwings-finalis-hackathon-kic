import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"

import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { useI18n } from "@/i18n/i18n"
import { cn } from "@/lib/utils"

export interface ComparisonRow {
  label: string
  value: number
  /** Drives the bar colour. Ranking is a judgement, so it is stated, not implied. */
  tone?: "neutral" | "warning" | "danger"
}

const TONE_COLOR: Record<NonNullable<ComparisonRow["tone"]>, string> = {
  neutral: "var(--success)",
  warning: "var(--warning)",
  danger: "var(--destructive)",
}

/** Horizontal bars for ranking, with the baseline drawn in so the comparison has a yardstick. */
export function ComparisonBarChart({
  data,
  baseline,
  baselineLabel,
  valueLabel,
  formatValue,
  className,
}: {
  data: ComparisonRow[]
  baseline?: number | null
  baselineLabel?: string
  valueLabel: string
  formatValue: (value: number) => string
  className?: string
}) {
  const { t } = useI18n()
  const config = { value: { label: valueLabel, color: "var(--chart-3)" } } satisfies ChartConfig
  const height = Math.max(160, data.length * 60)

  return (
    <ChartContainer
      config={config}
      className={cn("aspect-auto w-full", className)}
      style={{ height }}
    >
      <BarChart
        data={data}
        layout="vertical"
        margin={{ left: 4, right: 56, top: 4, bottom: 4 }}
        barCategoryGap="25%"
      >
        <CartesianGrid horizontal={false} stroke="var(--border)" strokeOpacity={0.8} />
        <XAxis
          type="number"
          tickLine={false}
          axisLine={false}
          tick={{ fill: "var(--muted-foreground)", fontSize: 12, fontWeight: 600 }}
          tickFormatter={formatValue}
        />
        <YAxis
          type="category"
          dataKey="label"
          tickLine={false}
          axisLine={false}
          width={150}
          tick={{ fill: "var(--foreground)", fontSize: 12, fontWeight: 500 }}
        />
        <ChartTooltip
          content={<ChartTooltipContent formatter={(value) => formatValue(Number(value))} />}
        />

        {baseline != null ? (
          <ReferenceLine
            x={baseline}
            stroke="var(--foreground)"
            strokeDasharray="6 4"
            strokeWidth={1.5}
            label={{
              value: baselineLabel ?? t("chart.baseline"),
              position: "top",
              fill: "var(--foreground)",
              fontSize: 11,
            }}
          />
        ) : null}

        <Bar dataKey="value" barSize={22} radius={[0, 4, 4, 0]} isAnimationActive={false}>
          {data.map((row) => (
            <Cell key={row.label} fill={TONE_COLOR[row.tone ?? "neutral"]} />
          ))}
          <LabelList
            dataKey="value"
            position="right"
            className="fill-foreground font-mono"
            fontSize={11}
            formatter={(value) => (value == null ? "" : formatValue(Number(value)))}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}
