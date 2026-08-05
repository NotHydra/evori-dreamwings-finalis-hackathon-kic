import { Fuel, Gauge, Scale, TrendingDown } from "@/lib/icons"

import { MineMetricCard } from "@/components/mine/mine-metric-card"
import { MineStatusBadge } from "@/components/mine/mine-status-badge"
import { Section, SubCard } from "../primitives"

/** Metric tiles: the headline numbers a dashboard leads with. */
export function DomainScoresSection() {
  return (
    <Section
      id="domain-scores"
      kicker="17. Patterns, metrics"
      title="KPI tiles"
      lead="MineMetricCard is the one KPI convention: uppercase label, tabular-numeric value, optional trend meta, a delta chip, a tinted icon tile, and a badge slot underneath."
    >
      <SubCard
        title="MineMetricCard"
        description="KPI tile with trend, delta, icon tone, and badge slot"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MineMetricCard
            label="Total fuel ratio"
            value="1.638"
            meta="L/BCM, activity-based"
            trend="down"
            icon={<Fuel />}
            iconTone="danger"
          >
            <MineStatusBadge status="critical">Over plan</MineStatusBadge>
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
            meta="Largest component"
            icon={<Gauge />}
            iconTone="warning"
          >
            <MineStatusBadge status="watch">Watch</MineStatusBadge>
          </MineMetricCard>
          <MineMetricCard
            label="Productivity"
            value="109.6"
            meta="BCM/hr at 3.9 km"
            trend="down"
            icon={<TrendingDown />}
            iconTone="neutral"
          >
            <MineStatusBadge status="normal">Reference</MineStatusBadge>
          </MineMetricCard>
        </div>
      </SubCard>
    </Section>
  )
}
