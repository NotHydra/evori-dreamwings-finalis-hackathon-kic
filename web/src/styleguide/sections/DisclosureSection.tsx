import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Bell, Search } from "@/lib/icons"

import { Section, SubCard } from "../primitives"

export function DisclosureSection() {
  return (
    <Section
      id="disclosure"
      kicker="09. Disclosure"
      title="Accordion and tooltip"
      lead="Progressive disclosure for dense operational detail; tooltips for compact hints on icon controls."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <SubCard title="Accordion" description="Base UI: multiple sections">
          <Accordion defaultValue={["q1"]}>
            <AccordionItem value="q1">
              <AccordionTrigger>How is the activity-based Fuel Ratio built?</AccordionTrigger>
              <AccordionContent>
                It is the sum of four activity components: loading, hauling, supporting, and
                dewatering, each in litres per BCM.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="q2">
              <AccordionTrigger>
                Why do supporting and dewatering use a different formula?
              </AccordionTrigger>
              <AccordionContent>
                They produce no BCM of their own, so their annual fuel is spread over total annual
                production instead of their own output.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="q3">
              <AccordionTrigger>Is any of this real integration?</AccordionTrigger>
              <AccordionContent>
                Not yet. The reference workbook supplies the model and the sample unit population;
                no live plant systems are wired.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </SubCard>

        <SubCard title="Tooltip" description="hover / focus hints">
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button variant="outline" size="sm">
                    Hover me
                  </Button>
                }
              />
              <TooltipContent>Add a reference entry</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button variant="outline" size="icon-sm" aria-label="Notifications">
                    <Bell />
                  </Button>
                }
              />
              <TooltipContent>Notifications</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button variant="outline" size="icon-sm" aria-label="Search">
                    <Search />
                  </Button>
                }
              />
              <TooltipContent>Search unit types</TooltipContent>
            </Tooltip>
          </div>
        </SubCard>
      </div>
    </Section>
  )
}
