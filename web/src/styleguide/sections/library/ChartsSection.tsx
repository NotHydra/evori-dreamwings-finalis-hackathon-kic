import { MiniSparkline, type SparkPoint } from "@/components/mine/charts/mini-sparkline"
import {
  type ProductionPoint,
  ProductionTrendChart,
} from "@/components/mine/charts/production-trend-chart"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, type PropSpec } from "../../primitives"
import { DocSection } from "../doc-section"

const SPARK_PROPS: PropSpec[] = [
  { name: "data", type: "SparkPoint[]" },
  { name: "color", type: "string", default: '"var(--chart-2)"' },
  { name: "label", type: "string", default: '"Value"' },
]

const TREND_PROPS: PropSpec[] = [{ name: "data", type: "ProductionPoint[]" }]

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

export function ChartsSection() {
  const { entries } = useCopy().sections["data-charts"]
  const labels = useEntryLabels()

  return (
    <DocSection id="data-charts" group="data">
      <div className="flex flex-col gap-6">
        <ComponentEntry
          name="MiniSparkline"
          purpose={entries.MiniSparkline}
          importPath="@/components/mine/charts/mini-sparkline"
          props={SPARK_PROPS}
          labels={labels}
        >
          <div className="grid w-full gap-4 sm:grid-cols-2">
            <MiniSparkline data={SPARK_A} label="Hauling" color="var(--chart-2)" />
            <MiniSparkline data={SPARK_B} label="Loading" color="var(--chart-1)" />
          </div>
        </ComponentEntry>

        <ComponentEntry
          name="ProductionTrendChart"
          purpose={entries.ProductionTrendChart}
          importPath="@/components/mine/charts/production-trend-chart"
          props={TREND_PROPS}
          labels={labels}
        >
          <div className="w-full">
            <ProductionTrendChart data={TREND} />
          </div>
        </ComponentEntry>
      </div>
    </DocSection>
  )
}
