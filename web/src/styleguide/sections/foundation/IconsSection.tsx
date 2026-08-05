import {
  Activity,
  Bell,
  ChevronRight,
  CircleCheck,
  Clock,
  Database,
  Download,
  Droplets,
  Fuel,
  Gauge,
  LayoutDashboard,
  ListFilter,
  Map as MapIcon,
  Mountain,
  Palette,
  Route,
  Scale,
  Search,
  Settings,
  SlidersHorizontal,
  Timer,
  TrendingDown,
  TriangleAlert,
  Truck,
} from "@/lib/icons"

import { useCodeLabels, useCopy } from "../../copy"
import { Block, CodeBlock } from "../../primitives"
import { DocSection } from "../doc-section"

const USAGE = `import { FuelIcon } from "@hugeicons/core-free-icons"

export const Fuel = make(FuelIcon)`

const ICONS = [
  ["LayoutDashboard", LayoutDashboard],
  ["Gauge", Gauge],
  ["Fuel", Fuel],
  ["Truck", Truck],
  ["Route", Route],
  ["Droplets", Droplets],
  ["Mountain", Mountain],
  ["Scale", Scale],
  ["Activity", Activity],
  ["TrendingDown", TrendingDown],
  ["Timer", Timer],
  ["Clock", Clock],
  ["Database", Database],
  ["MapIcon", MapIcon],
  ["TriangleAlert", TriangleAlert],
  ["CircleCheck", CircleCheck],
  ["Download", Download],
  ["ListFilter", ListFilter],
  ["SlidersHorizontal", SlidersHorizontal],
  ["Settings", Settings],
  ["Search", Search],
  ["Bell", Bell],
  ["Palette", Palette],
  ["ChevronRight", ChevronRight],
] as const

export function IconsSection() {
  const { entries } = useCopy().sections.icons
  const labels = useCodeLabels()

  return (
    <DocSection id="icons" group="foundations">
      <div className="flex flex-col gap-8">
        <Block title="lib/icons.tsx" description={entries.usage}>
          <CodeBlock code={USAGE} labels={labels} />
        </Block>
        <Block title="Available" description={entries.grid}>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
            {ICONS.map(([name, Icon]) => (
              <div
                key={name}
                className="flex flex-col items-center gap-2 rounded-lg bg-card p-3 text-center ring-1 ring-foreground/10"
              >
                <Icon className="size-5 text-foreground" />
                <span className="font-mono text-2xs leading-tight text-muted-foreground">
                  {name}
                </span>
              </div>
            ))}
          </div>
        </Block>
      </div>
    </DocSection>
  )
}
