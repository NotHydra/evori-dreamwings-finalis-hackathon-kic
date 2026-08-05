import { MemoryRouter } from "react-router-dom"

import { CommandPalette } from "@/components/mine/command-palette"
import { Kbd } from "@/components/ui/kbd"
import { SessionProvider } from "@/state/session-store"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry } from "../../primitives"
import { DocSection } from "../doc-section"

export function CommandPaletteSection() {
  const { entries } = useCopy().sections["nav-command"]
  const labels = useEntryLabels()

  return (
    <DocSection id="nav-command" group="navigation">
      <ComponentEntry
        name="CommandPalette"
        purpose={entries.CommandPalette}
        importPath="@/components/mine/command-palette"
        labels={labels}
      >
        <div className="flex w-full items-center gap-3">
          {/* Needs a router and a session; the styleguide renders outside both. */}
          <MemoryRouter>
            <SessionProvider>
              <CommandPalette />
            </SessionProvider>
          </MemoryRouter>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Kbd>Ctrl</Kbd>
            <Kbd>K</Kbd>
          </span>
        </div>
      </ComponentEntry>
    </DocSection>
  )
}
