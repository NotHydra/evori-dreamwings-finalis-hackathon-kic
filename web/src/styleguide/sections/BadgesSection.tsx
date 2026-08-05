import { MineStatusBadge } from "@/components/mine/mine-status-badge"
import { Badge } from "@/components/ui/badge"

import { Section, Specimen, SubCard } from "../primitives"

export function BadgesSection() {
  return (
    <Section
      id="badges"
      kicker="06. Badges"
      title="shadcn badges and operational status"
      lead="Use the primitive Badge for neutral labels; use MineStatusBadge to communicate operational state with a token-driven color and dot."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <SubCard title="Badge variants" description="shadcn primitive">
          <Specimen>
            <Badge>Default</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="destructive">Destructive</Badge>
            <Badge variant="outline">Outline</Badge>
          </Specimen>
        </SubCard>

        <SubCard title="MineStatusBadge" description="domain wrapper · operational status">
          <Specimen>
            <MineStatusBadge status="active">Active</MineStatusBadge>
            <MineStatusBadge status="normal">Normal</MineStatusBadge>
            <MineStatusBadge status="watch">Watch</MineStatusBadge>
            <MineStatusBadge status="critical">Critical</MineStatusBadge>
            <MineStatusBadge status="draft" dot={false}>
              Draft
            </MineStatusBadge>
          </Specimen>
        </SubCard>
      </div>
    </Section>
  )
}
