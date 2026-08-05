import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { useI18n } from "@/i18n/i18n"
import { cn } from "@/lib/utils"

export interface ActivityStackRow {
  label: string
  loading: number
  hauling: number
  supporting: number
  dewatering: number
}

/** Stacked contribution of the four activities. Their sum is the total by construction. */
export function ActivityStackChart({
  data,
  formatValue,
  className,
}: {
  data: ActivityStackRow[]
  formatValue: (value: number) => string
  className?: string
}) {
  const { t } = useI18n()

  const config = {
    loading: { label: t("activity.loading"), color: "var(--chart-2)" },
    hauling: { label: t("activity.hauling"), color: "var(--chart-1)" },
    supporting: { label: t("activity.supporting"), color: "var(--chart-4)" },
    dewatering: { label: t("activity.dewatering"), color: "var(--chart-5)" },
  } satisfies ChartConfig

  return (
    <ChartContainer config={config} className={cn("aspect-auto h-[240px] w-full", className)}>
      <BarChart data={data} margin={{ left: 4, right: 8, top: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={formatValue} />
        <ChartTooltip
          content={<ChartTooltipContent formatter={(value) => formatValue(Number(value))} />}
        />
        <ChartLegend content={<ChartLegendContent />} />
        {(["loading", "hauling", "supporting", "dewatering"] as const).map((key, index, all) => (
          <Bar
            key={key}
            dataKey={key}
            stackId="activity"
            fill={`var(--color-${key})`}
            radius={index === all.length - 1 ? [4, 4, 0, 0] : undefined}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ChartContainer>
  )
}
