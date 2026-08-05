import { MineProgressBar } from "@/components/mine/mine-progress-bar"
import { SegmentBar } from "@/components/mine/segment-bar"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, type PropSpec } from "../../primitives"
import { DocSection } from "../doc-section"

const BAR_PROPS: PropSpec[] = [
  { name: "value", type: "number" },
  { name: "tone", type: '"success" | "warning" | "danger" | "neutral" | "info"' },
]

const SEGMENT_PROPS: PropSpec[] = [
  { name: "segments", type: "{ label: string; value: number; color: string }[]" },
]

const TONES = ["success", "info", "warning", "danger", "neutral"] as const

export function ProgressSection() {
  const { entries } = useCopy().sections["data-progress"]
  const labels = useEntryLabels()

  return (
    <DocSection id="data-progress" group="data">
      <div className="grid gap-6 lg:grid-cols-2">
        <ComponentEntry
          name="MineProgressBar"
          purpose={entries.MineProgressBar}
          importPath="@/components/mine/mine-progress-bar"
          props={BAR_PROPS}
          labels={labels}
        >
          <div className="flex w-full flex-col gap-3">
            {TONES.map((tone, index) => (
              <div key={tone} className="flex items-center gap-3">
                <span className="w-16 font-mono text-2xs text-muted-foreground">{tone}</span>
                <MineProgressBar value={88 - index * 14} tone={tone} />
              </div>
            ))}
          </div>
        </ComponentEntry>

        <ComponentEntry
          name="SegmentBar"
          purpose={entries.SegmentBar}
          importPath="@/components/mine/segment-bar"
          props={SEGMENT_PROPS}
          labels={labels}
        >
          <div className="w-full">
            <SegmentBar
              segments={[
                { label: "Hauling", value: 43, color: "bg-warning" },
                { label: "Dewatering", value: 25, color: "bg-info" },
                { label: "Supporting", value: 22, color: "bg-success" },
                { label: "Loading", value: 10, color: "bg-muted-foreground" },
              ]}
            />
          </div>
        </ComponentEntry>
      </div>
    </DocSection>
  )
}
