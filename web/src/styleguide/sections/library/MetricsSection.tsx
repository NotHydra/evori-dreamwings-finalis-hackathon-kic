import { MineMetricCard } from "@/components/mine/mine-metric-card"
import { MineStatusBadge } from "@/components/mine/mine-status-badge"
import { Droplets, Fuel, Route, Scale } from "@/lib/icons"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, type PropSpec } from "../../primitives"
import { DocSection } from "../doc-section"

const PROPS: PropSpec[] = [
  { name: "label", type: "string" },
  { name: "value", type: "ReactNode" },
  { name: "meta", type: "string" },
  { name: "trend", type: '"up" | "down" | "flat"', default: '"flat"' },
  { name: "delta", type: "{ value: string; direction: Trend }" },
  { name: "icon", type: "ReactNode" },
  {
    name: "iconTone",
    type: '"neutral" | "success" | "warning" | "danger" | "info"',
    default: '"neutral"',
  },
  { name: "spark", type: "ReactNode" },
]

export function MetricsSection() {
  const { entries } = useCopy().sections["data-metrics"]
  const labels = useEntryLabels()

  return (
    <DocSection id="data-metrics" group="data">
      <ComponentEntry
        name="MineMetricCard"
        purpose={entries.MineMetricCard}
        importPath="@/components/mine/mine-metric-card"
        props={PROPS}
        labels={labels}
      >
        <div className="grid w-full gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MineMetricCard
            label="Total fuel ratio"
            value="1.638"
            meta="L/BCM, per aktivitas"
            trend="down"
            icon={<Fuel />}
            iconTone="danger"
          >
            <MineStatusBadge status="critical">Di atas rencana</MineStatusBadge>
          </MineMetricCard>
          <MineMetricCard
            label="Loading"
            value="0.169"
            meta="L/BCM"
            icon={<Scale />}
            iconTone="info"
            delta={{ value: "+9%", direction: "up" }}
          />
          <MineMetricCard
            label="Hauling"
            value="0.703"
            meta="Komponen terbesar"
            icon={<Route />}
            iconTone="warning"
          >
            <MineStatusBadge status="watch">Pantau</MineStatusBadge>
          </MineMetricCard>
          <MineMetricCard
            label="Dewatering"
            value="0.402"
            meta="L/BCM"
            icon={<Droplets />}
            iconTone="neutral"
          >
            <MineStatusBadge status="normal">Acuan</MineStatusBadge>
          </MineMetricCard>
        </div>
      </ComponentEntry>
    </DocSection>
  )
}
