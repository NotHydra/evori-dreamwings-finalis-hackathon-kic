import { Kbd } from "@/components/ui/kbd"
import { Slider } from "@/components/ui/slider"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, type PropSpec, Specimen } from "../../primitives"
import { DocSection } from "../doc-section"

const SLIDER_PROPS: PropSpec[] = [
  { name: "defaultValue", type: "number[]" },
  { name: "value", type: "number[]" },
  { name: "onValueChange", type: "(value: number[]) => void" },
  { name: "min", type: "number", default: "0" },
  { name: "max", type: "number", default: "100" },
  { name: "disabled", type: "boolean", default: "false" },
]

export function ControlsSection() {
  const { entries } = useCopy().sections["input-controls"]
  const labels = useEntryLabels()

  return (
    <DocSection id="input-controls" group="input">
      <div className="grid gap-6 lg:grid-cols-2">
        <ComponentEntry
          name="Slider"
          purpose={entries.Slider}
          importPath="@/components/ui/slider"
          props={SLIDER_PROPS}
          labels={labels}
        >
          <div className="flex w-full flex-col gap-7 pt-2">
            <Slider defaultValue={[64]} />
            <Slider defaultValue={[30]} />
            <Slider defaultValue={[80]} disabled />
          </div>
        </ComponentEntry>

        <ComponentEntry
          name="Kbd"
          purpose={entries.Kbd}
          importPath="@/components/ui/kbd"
          labels={labels}
        >
          <Specimen>
            <span className="flex items-center gap-1">
              <Kbd>Ctrl</Kbd>
              <Kbd>K</Kbd>
              <span className="ml-1 text-xs text-muted-foreground">Command palette</span>
            </span>
            <span className="flex items-center gap-1">
              <Kbd>Ctrl</Kbd>
              <Kbd>B</Kbd>
              <span className="ml-1 text-xs text-muted-foreground">Sidebar</span>
            </span>
            <span className="flex items-center gap-1">
              <Kbd>Esc</Kbd>
              <span className="ml-1 text-xs text-muted-foreground">Tutup</span>
            </span>
          </Specimen>
        </ComponentEntry>
      </div>
    </DocSection>
  )
}
