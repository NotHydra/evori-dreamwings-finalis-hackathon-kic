import { Button } from "@/components/ui/button"
import { Download, LoaderCircle, Plus, RefreshCw } from "@/lib/icons"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, type PropSpec, Specimen } from "../../primitives"
import { DocSection } from "../doc-section"

const PROPS: PropSpec[] = [
  {
    name: "variant",
    type: '"default" | "outline" | "secondary" | "ghost" | "destructive" | "link"',
    default: '"default"',
  },
  {
    name: "size",
    type: '"default" | "xs" | "sm" | "lg" | "icon" | "icon-xs" | "icon-sm" | "icon-lg"',
    default: '"default"',
  },
  { name: "render", type: "ReactElement" },
  { name: "disabled", type: "boolean", default: "false" },
]

export function ButtonsSection() {
  const { entries } = useCopy().sections["action-buttons"]
  const labels = useEntryLabels()

  return (
    <DocSection id="action-buttons" group="action">
      <ComponentEntry
        name="Button"
        purpose={entries.Button}
        importPath="@/components/ui/button"
        props={PROPS}
        labels={labels}
      >
        <Specimen label="variant">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Destructive</Button>
          <Button variant="link">Link</Button>
        </Specimen>
        <Specimen label="size">
          <Button size="xs">Extra small</Button>
          <Button size="sm">Small</Button>
          <Button>Default</Button>
          <Button size="lg">Large</Button>
          <Button size="icon" aria-label="Refresh">
            <RefreshCw />
          </Button>
        </Specimen>
        <Specimen label="with icon">
          <Button>
            <Plus data-icon="inline-start" />
            Laporan baru
          </Button>
          <Button variant="outline">
            <Download data-icon="inline-start" />
            Ekspor
          </Button>
        </Specimen>
        <Specimen label="state">
          <Button disabled>Disabled</Button>
          <Button disabled>
            <LoaderCircle data-icon="inline-start" className="animate-spin" />
            Menyinkronkan
          </Button>
        </Specimen>
      </ComponentEntry>
    </DocSection>
  )
}
