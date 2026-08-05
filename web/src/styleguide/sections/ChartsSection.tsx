import { MiniSparkline, type SparkPoint } from "@/components/mine/charts/mini-sparkline"
import {
  ProductionTrendChart,
  type ProductionPoint,
} from "@/components/mine/charts/production-trend-chart"
import { Section, SubCard } from "../primitives"

// Small inline specimens. The styleguide demonstrates the chart shells, so the
// numbers only need to be plausible, not real. Feature pages supply real data.
const SPARK_A: SparkPoint[] = [62, 64, 61, 66, 70, 68, 72, 75, 74, 78].map((value, i) => ({
  i,
  t: `${8 + i}:00`,
  value,
}))

const SPARK_B: SparkPoint[] = [40, 44, 43, 48, 46, 52, 58, 55, 60, 64].map((value, i) => ({
  i,
  t: `${8 + i}:00`,
  value,
}))

const TREND: ProductionPoint[] = Array.from({ length: 10 }, (_, i) => ({
  t: `${8 + i}:00`,
  actual: 1200 * (i + 1),
  target: 1300 * (i + 1),
  forecast: 1250 * (i + 1),
}))

/** Charts: Recharts wrapped by the shadcn `ChartContainer` so every chart reads
 *  its colours from the `--chart-*` tokens. */
export function ChartsSection() {
  return (
    <Section
      id="charts"
      kicker="15. Charts"
      title="Token-driven data visualization"
      lead="All charts build on the shadcn ChartContainer (ui/chart) and Recharts, with series colours bound to the --chart-* tokens. Edit the tokens and every chart re-themes."
    >
      <div className="flex flex-col gap-6">
        <SubCard title="MiniSparkline" description="compact trend, used inside KPI tiles">
          <div className="grid gap-4 sm:grid-cols-2">
            <MiniSparkline data={SPARK_A} label="Series A" color="var(--chart-2)" />
            <MiniSparkline data={SPARK_B} label="Series B" color="var(--chart-1)" />
          </div>
        </SubCard>

        <SubCard title="ProductionTrendChart" description="actual vs forecast vs target">
          <ProductionTrendChart data={TREND} />
        </SubCard>
      </div>
    </Section>
  )
}
