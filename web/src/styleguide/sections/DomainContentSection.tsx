import { Fuel, Inbox, ListFilter } from "@/lib/icons"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { MinePageHeader } from "@/components/mine/mine-page-header"
import { MineCardHeader } from "@/components/mine/mine-card-header"
import { EmptyState } from "@/components/mine/empty-state"
import {
  EntityChips,
  FactGrid,
  InfoBlock,
  StatusSummary,
} from "@/components/mine/readable-content"
import { Section, SubCard } from "../primitives"

/** Headers, readable blocks, and empty states, the layout scaffolding that
 *  gives every feature page its consistent skeleton. */
export function DomainContentSection() {
  return (
    <Section
      id="domain-content"
      kicker="21. Domain · Content & layout"
      title="Headers, readable blocks, and empty states"
      lead="The page-level scaffolding. MinePageHeader and MineCardHeader give every view a consistent skeleton; readable-content (InfoBlock / FactGrid / EntityChips / StatusSummary) renders dense data legibly; EmptyState handles no-data."
    >
      <div className="flex flex-col gap-6">
        <SubCard title="MinePageHeader" description="feature page title + actions">
          <MinePageHeader
            title="Unit & referensi"
            description="Unit population, fuel consumption reference, and productivity per unit type."
          >
            <Button variant="outline" size="sm">
              <ListFilter data-icon="inline-start" /> Filter
            </Button>
            <Button size="sm">Sync</Button>
          </MinePageHeader>
        </SubCard>

        <SubCard title="MineCardHeader" description="drops into a p-0 Card above content">
          <Card className="gap-0 overflow-hidden p-0">
            <MineCardHeader
              icon={<Fuel />}
              title="Hauler HD785"
              description="415 unit . 3,9 km"
              count={17}
              action={
                <Button variant="outline" size="sm">
                  Export
                </Button>
              }
            />
            <CardContent className="p-4 text-sm text-muted-foreground">
              Card body content sits below the header.
            </CardContent>
          </Card>
        </SubCard>

        <div className="grid gap-6 lg:grid-cols-2">
          <SubCard title="InfoBlock & FactGrid" description="labelled prose + key/value grid">
            <InfoBlock title="Recommended action">
              Merge the RF85MW and RF-85MW spellings to recover 5 uncounted units
              lost to the queue at the primary crusher.
            </InfoBlock>
            <FactGrid
              className="sm:grid-cols-3"
              items={[
                { label: "Confidence", value: <span className="font-mono tabular-nums">82%</span> },
                { label: "Units affected", value: <span className="font-mono tabular-nums">3</span> },
                { label: "Model priority", value: <span className="font-mono tabular-nums">7.4</span>, subtle: true },
              ]}
            />
          </SubCard>

          <SubCard title="EntityChips & StatusSummary" description="entity lists + a compact summary tile">
            <EntityChips items={["HD-04", "HD-09", "HD-11", "HD-14", "HD-22"]} limit={3} />
            <StatusSummary
              score={72}
              status="watch"
              statusLabel="Watch"
              confidence={0.74}
            />
          </SubCard>
        </div>

        <SubCard title="EmptyState" description="no-data placeholder">
          <div className="rounded-lg border border-dashed border-border">
            <EmptyState
              icon={<Inbox />}
              title="No recommendations right now"
              hint="No data quality issues for this period. New findings appear here as data is uploaded."
            />
          </div>
        </SubCard>
      </div>
    </Section>
  )
}
