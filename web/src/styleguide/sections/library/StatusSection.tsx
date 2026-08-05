import { ConfidenceLabel } from "@/components/mine/confidence-label"
import { MineStatusBadge } from "@/components/mine/mine-status-badge"
import { Badge } from "@/components/ui/badge"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, type PropSpec, Specimen } from "../../primitives"
import { DocSection } from "../doc-section"

const BADGE_PROPS: PropSpec[] = [
  {
    name: "variant",
    type: '"default" | "secondary" | "destructive" | "outline" | "ghost" | "link"',
    default: '"default"',
  },
  { name: "render", type: "ReactElement" },
]

const STATUS_PROPS: PropSpec[] = [
  { name: "status", type: '"active" | "normal" | "watch" | "critical" | "draft"' },
  { name: "dot", type: "boolean", default: "true" },
]

const CONFIDENCE_PROPS: PropSpec[] = [{ name: "confidence", type: "number" }]

export function StatusSection() {
  const { entries } = useCopy().sections["status-badges"]
  const labels = useEntryLabels()

  return (
    <DocSection id="status-badges" group="status">
      <div className="grid gap-6 lg:grid-cols-2">
        <ComponentEntry
          name="Badge"
          purpose={entries.Badge}
          importPath="@/components/ui/badge"
          props={BADGE_PROPS}
          labels={labels}
        >
          <Specimen>
            <Badge>Default</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="destructive">Destructive</Badge>
            <Badge variant="outline">Outline</Badge>
            <Badge variant="ghost">Ghost</Badge>
          </Specimen>
        </ComponentEntry>

        <ComponentEntry
          name="MineStatusBadge"
          purpose={entries.MineStatusBadge}
          importPath="@/components/mine/mine-status-badge"
          props={STATUS_PROPS}
          labels={labels}
        >
          <Specimen>
            <MineStatusBadge status="active">Aktif</MineStatusBadge>
            <MineStatusBadge status="normal">Normal</MineStatusBadge>
            <MineStatusBadge status="watch">Pantau</MineStatusBadge>
            <MineStatusBadge status="critical">Kritis</MineStatusBadge>
            <MineStatusBadge status="draft" dot={false}>
              Draf
            </MineStatusBadge>
          </Specimen>
        </ComponentEntry>

        <ComponentEntry
          name="ConfidenceLabel"
          purpose={entries.ConfidenceLabel}
          importPath="@/components/mine/confidence-label"
          props={CONFIDENCE_PROPS}
          labels={labels}
        >
          <Specimen>
            <ConfidenceLabel confidence={0.94} />
            <ConfidenceLabel confidence={0.71} />
            <ConfidenceLabel confidence={0.42} />
          </Specimen>
        </ComponentEntry>
      </div>
    </DocSection>
  )
}
