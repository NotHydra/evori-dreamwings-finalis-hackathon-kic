import { MineCardHeader } from "@/components/mine/mine-card-header"
import { MinePageHeader } from "@/components/mine/mine-page-header"
import { EntityChips, FactGrid, InfoBlock, StatusSummary } from "@/components/mine/readable-content"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Fuel, ListFilter } from "@/lib/icons"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, type PropSpec, Specimen } from "../../primitives"
import { DocSection } from "../doc-section"

const PAGE_PROPS: PropSpec[] = [
  { name: "title", type: "string" },
  { name: "description", type: "string" },
  { name: "children", type: "ReactNode" },
]

const CARD_PROPS: PropSpec[] = [
  { name: "title", type: "ReactNode" },
  { name: "description", type: "ReactNode" },
  { name: "count", type: "number" },
  { name: "icon", type: "ReactNode" },
  { name: "action", type: "ReactNode" },
]

export function HeadersSection() {
  const { entries } = useCopy().sections["content-headers"]
  const labels = useEntryLabels()

  return (
    <DocSection id="content-headers" group="content">
      <div className="flex flex-col gap-6">
        <ComponentEntry
          name="MinePageHeader"
          purpose={entries.MinePageHeader}
          importPath="@/components/mine/mine-page-header"
          props={PAGE_PROPS}
          labels={labels}
        >
          <MinePageHeader
            title="Unit dan referensi"
            description="Populasi unit, acuan konsumsi bahan bakar, dan produktivitas per unit type."
          >
            <Button variant="outline" size="sm">
              <ListFilter data-icon="inline-start" /> Filter
            </Button>
            <Button size="sm">Sinkron</Button>
          </MinePageHeader>
        </ComponentEntry>

        <ComponentEntry
          name="MineCardHeader"
          purpose={entries.MineCardHeader}
          importPath="@/components/mine/mine-card-header"
          props={CARD_PROPS}
          labels={labels}
        >
          <Card className="w-full gap-0 overflow-hidden p-0">
            <MineCardHeader
              icon={<Fuel />}
              title="Hauler HD785"
              description="415 unit, jarak 3.9 km"
              count={17}
              action={
                <Button variant="outline" size="sm">
                  Ekspor
                </Button>
              }
            />
            <CardContent className="p-4 text-sm text-muted-foreground">
              Isi kartu berada di bawah header.
            </CardContent>
          </Card>
        </ComponentEntry>

        <ComponentEntry
          name="ReadableContent"
          purpose={entries.ReadableContent}
          importPath="@/components/mine/readable-content"
          labels={labels}
        >
          <Specimen label="InfoBlock">
            <InfoBlock title="Tindakan yang disarankan">
              Gabungkan penulisan RF85MW dan RF-85MW untuk memulihkan 5 unit yang belum terhitung.
            </InfoBlock>
          </Specimen>
          <Specimen label="FactGrid" className="items-stretch">
            <FactGrid
              className="w-full sm:grid-cols-3"
              items={[
                {
                  label: "Keyakinan",
                  value: <span className="font-mono tabular-nums">82%</span>,
                },
                {
                  label: "Unit terdampak",
                  value: <span className="font-mono tabular-nums">3</span>,
                },
                {
                  label: "Prioritas",
                  value: <span className="font-mono tabular-nums">7.4</span>,
                  subtle: true,
                },
              ]}
            />
          </Specimen>
          <Specimen label="EntityChips">
            <EntityChips items={["HD-04", "HD-09", "HD-11", "HD-14", "HD-22"]} limit={3} />
          </Specimen>
          <Specimen label="StatusSummary" className="items-stretch">
            <StatusSummary score={72} status="watch" statusLabel="Pantau" confidence={0.74} />
          </Specimen>
        </ComponentEntry>
      </div>
    </DocSection>
  )
}
