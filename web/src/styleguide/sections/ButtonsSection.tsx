import { Download, LoaderCircle, Plus, RefreshCw } from "@/lib/icons"

import { Button } from "@/components/ui/button"
import { Section, Specimen, SubCard } from "../primitives"

export function ButtonsSection() {
  return (
    <Section
      id="buttons"
      kicker="05. Buttons"
      title="Variants, sizes, and states"
      lead="Primary red is the call to action. Reach for secondary, outline, and ghost for everything supporting it."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <SubCard title="Variants">
          <Specimen>
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Destructive</Button>
            <Button variant="link">Link</Button>
          </Specimen>
        </SubCard>

        <SubCard title="Sizes">
          <Specimen>
            <Button size="sm">Small</Button>
            <Button>Default</Button>
            <Button size="lg">Large</Button>
            <Button size="icon" aria-label="Refresh">
              <RefreshCw />
            </Button>
          </Specimen>
        </SubCard>

        <SubCard title="With icons">
          <Specimen>
            <Button>
              <Plus data-icon="inline-start" />
              New report
            </Button>
            <Button variant="outline">
              <Download data-icon="inline-start" />
              Export
            </Button>
          </Specimen>
        </SubCard>

        <SubCard title="States">
          <Specimen>
            <Button disabled>Disabled</Button>
            <Button disabled>
              <LoaderCircle data-icon="inline-start" className="animate-spin" />
              Syncing
            </Button>
          </Specimen>
        </SubCard>
      </div>
    </Section>
  )
}
