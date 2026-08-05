import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Bell, Search } from "@/lib/icons"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, type PropSpec, Specimen } from "../../primitives"
import { DocSection } from "../doc-section"

const ACCORDION_PROPS: PropSpec[] = [
  { name: "defaultValue", type: "string[]" },
  { name: "value", type: "string[]" },
  { name: "onValueChange", type: "(value: string[]) => void" },
]

const TOOLTIP_PROPS: PropSpec[] = [
  { name: "side", type: '"top" | "right" | "bottom" | "left"', default: '"top"' },
  { name: "delay", type: "number" },
]

export function DisclosureSection() {
  const { entries } = useCopy().sections["container-disclosure"]
  const labels = useEntryLabels()

  return (
    <DocSection id="container-disclosure" group="container">
      <div className="grid gap-6 lg:grid-cols-2">
        <ComponentEntry
          name="Accordion"
          purpose={entries.Accordion}
          importPath="@/components/ui/accordion"
          props={ACCORDION_PROPS}
          labels={labels}
        >
          <Accordion defaultValue={["q1"]} className="w-full">
            <AccordionItem value="q1">
              <AccordionTrigger>Bagaimana fuel ratio per aktivitas disusun?</AccordionTrigger>
              <AccordionContent>
                Penjumlahan empat komponen aktivitas: loading, hauling, supporting, dan dewatering,
                masing-masing dalam liter per BCM.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="q2">
              <AccordionTrigger>
                Kenapa supporting dan dewatering memakai rumus berbeda?
              </AccordionTrigger>
              <AccordionContent>
                Keduanya tidak menghasilkan BCM sendiri, jadi konsumsi tahunannya dibagi ke total
                produksi tahunan, bukan ke keluarannya sendiri.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </ComponentEntry>

        <ComponentEntry
          name="Tooltip"
          purpose={entries.Tooltip}
          importPath="@/components/ui/tooltip"
          props={TOOLTIP_PROPS}
          labels={labels}
        >
          <Specimen>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button variant="outline" size="sm">
                    Arahkan kursor
                  </Button>
                }
              />
              <TooltipContent>Tambah entri referensi</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button variant="outline" size="icon-sm" aria-label="Notifikasi">
                    <Bell />
                  </Button>
                }
              />
              <TooltipContent>Notifikasi</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button variant="outline" size="icon-sm" aria-label="Cari">
                    <Search />
                  </Button>
                }
              />
              <TooltipContent>Cari unit type</TooltipContent>
            </Tooltip>
          </Specimen>
        </ComponentEntry>
      </div>
    </DocSection>
  )
}
