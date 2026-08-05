import { Kbd } from "@/components/ui/kbd"
import { Slider } from "@/components/ui/slider"

import { Section, SubCard } from "../primitives"

export function ControlsSection() {
  return (
    <Section
      id="controls"
      kicker="08. Controls"
      title="Slider and keyboard hints"
      lead="Range inputs for thresholds and weights; keyboard hints for shortcuts surfaced across the app shell."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <SubCard title="Slider" description="Base UI range, used for scoring thresholds">
          <div className="flex flex-col gap-7 pt-2">
            <Slider defaultValue={[64]} />
            <Slider defaultValue={[30]} />
            <Slider defaultValue={[80]} disabled />
          </div>
        </SubCard>

        <SubCard title="Keyboard" description="shortcut hints">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1">
              <Kbd>⌘</Kbd>
              <Kbd>K</Kbd>
              <span className="ml-1 text-xs text-muted-foreground">Command menu</span>
            </span>
            <span className="flex items-center gap-1">
              <Kbd>Shift</Kbd>
              <Kbd>A</Kbd>
              <span className="ml-1 text-xs text-muted-foreground">Admin</span>
            </span>
            <span className="flex items-center gap-1">
              <Kbd>Esc</Kbd>
              <span className="ml-1 text-xs text-muted-foreground">Close</span>
            </span>
          </div>
        </SubCard>
      </div>
    </Section>
  )
}
