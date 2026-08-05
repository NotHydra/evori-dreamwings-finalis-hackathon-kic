import { MineStatusBadge } from "@/components/mine/mine-status-badge"
import { ConfidenceLabel } from "@/components/mine/confidence-label"
import { Section, SubCard, Specimen } from "../primitives"

/** Status and confidence labels: the smallest atoms, used across every table,
 *  card, and header. */
export function DomainStatusSection() {
  return (
    <Section
      id="domain-status"
      kicker="16. Patterns, status and labels"
      title="Status and confidence"
      lead="The smallest atoms. MineStatusBadge is the single status vocabulary; ConfidenceLabel reads a confidence value as a tier plus a percentage."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <SubCard title="MineStatusBadge" description="the one status vocabulary">
          <Specimen>
            <MineStatusBadge status="active">Realtime</MineStatusBadge>
            <MineStatusBadge status="normal">Normal</MineStatusBadge>
            <MineStatusBadge status="watch">Watch</MineStatusBadge>
            <MineStatusBadge status="critical">Critical</MineStatusBadge>
            <MineStatusBadge status="draft">Draft</MineStatusBadge>
          </Specimen>
          <Specimen label="without dot">
            <MineStatusBadge status="normal" dot={false}>
              Accepted
            </MineStatusBadge>
            <MineStatusBadge status="watch" dot={false}>
              Reviewed
            </MineStatusBadge>
          </Specimen>
        </SubCard>

        <SubCard title="ConfidenceLabel" description="tier and percentage">
          <Specimen className="flex-col items-start gap-2">
            <ConfidenceLabel confidence={0.92} />
            <ConfidenceLabel confidence={0.74} />
            <ConfidenceLabel confidence={0.41} />
          </Specimen>
        </SubCard>
      </div>
    </Section>
  )
}
