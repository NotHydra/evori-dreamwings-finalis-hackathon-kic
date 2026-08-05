import { Layers, Palette, Settings } from "@/lib/icons"

import { useCopy } from "../../copy"
import { SubCard } from "../../primitives"
import { DocSection } from "../doc-section"

const FILES = [
  { key: "tokens", icon: Palette, path: "design-system/styles/tokens.css" },
  { key: "bridge", icon: Layers, path: "web/src/index.css" },
  { key: "primitives", icon: Settings, path: "web/src/components/ui" },
] as const

export function OverviewSection() {
  const { entries } = useCopy().sections.overview

  return (
    <DocSection id="overview" group="start">
      <div className="grid gap-4 sm:grid-cols-3">
        {FILES.map(({ key, icon: Icon, path }) => (
          <SubCard key={key} title={path}>
            <Icon className="size-5 text-signal" />
            <p className="text-xs leading-relaxed text-muted-foreground">{entries[key]}</p>
          </SubCard>
        ))}
      </div>
    </DocSection>
  )
}
