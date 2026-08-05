import { MineProgressBar } from "@/components/mine/mine-progress-bar"
import { SegmentBar } from "@/components/mine/segment-bar"
import { Section, SubCard, Specimen } from "../primitives"

/** Progress and proportion visuals: token-driven bars and breakdowns. */
export function DomainProgressSection() {
  return (
    <Section
      id="domain-progress"
      kicker="18. Patterns, progress and bars"
      title="Bars, segments, and breakdowns"
      lead="Token-coloured progress and proportion visuals. MineProgressBar is the ratio and utilization bar; SegmentBar is a stacked proportion with a legend."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <SubCard title="MineProgressBar" description="all tones">
          <div className="flex flex-col gap-3">
            {(["success", "info", "warning", "danger", "neutral"] as const).map((tone, i) => (
              <div key={tone} className="flex items-center gap-3">
                <span className="w-16 font-mono text-2xs text-muted-foreground">{tone}</span>
                <MineProgressBar value={88 - i * 14} tone={tone} />
              </div>
            ))}
          </div>
        </SubCard>

        <SubCard title="SegmentBar" description="stacked proportion and legend">
          <Specimen className="flex-col items-stretch">
            <SegmentBar
              segments={[
                { label: "Loading", value: 14, color: "bg-success" },
                { label: "Hauling", value: 5, color: "bg-warning" },
                { label: "Supporting", value: 3, color: "bg-info" },
                { label: "Dewatering", value: 2, color: "bg-muted-foreground" },
              ]}
            />
          </Specimen>
        </SubCard>
      </div>
    </Section>
  )
}
