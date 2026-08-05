import {
  LayoutDashboard,
  Truck,
  Map as MapIcon,
  ShieldAlert,
  Scale,
  CloudRain,
  Lightbulb,
  GitCompareArrows,
  Bot,
  Download,
  SlidersHorizontal,
  Palette,
  Mountain,
  Gauge,
  TriangleAlert,
  CircleCheck,
  Bell,
  Search,
  Settings,
  Clock,
  MapPin,
  Fuel,
  Activity,
  ChevronRight,
} from "@/lib/icons"

import { Section } from "../primitives"

const icons = [
  ["LayoutDashboard", LayoutDashboard],
  ["Gauge", Gauge],
  ["Truck", Truck],
  ["MapIcon", MapIcon],
  ["MapPin", MapPin],
  ["ShieldAlert", ShieldAlert],
  ["Scale", Scale],
  ["CloudRain", CloudRain],
  ["Fuel", Fuel],
  ["Lightbulb", Lightbulb],
  ["GitCompareArrows", GitCompareArrows],
  ["Bot", Bot],
  ["Activity", Activity],
  ["TriangleAlert", TriangleAlert],
  ["CircleCheck", CircleCheck],
  ["Clock", Clock],
  ["Download", Download],
  ["SlidersHorizontal", SlidersHorizontal],
  ["Settings", Settings],
  ["Search", Search],
  ["Bell", Bell],
  ["Palette", Palette],
  ["Mountain", Mountain],
  ["ChevronRight", ChevronRight],
] as const

export function IconsSection() {
  return (
    <Section
      id="icons"
      kicker="04. Icons"
      title="HugeIcons icon set"
      lead="Icons come from HugeIcons (free set), surfaced through the @/lib/icons shim so call sites stay lucide-shaped. They inherit currentColor and size from the surrounding text, so they stay aligned with token-driven foreground colors."
    >
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
        {icons.map(([name, Icon]) => (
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
    </Section>
  )
}
