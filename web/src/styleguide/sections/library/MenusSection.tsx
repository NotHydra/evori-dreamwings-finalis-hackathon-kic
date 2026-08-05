import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ChevronDown, LogOut, Settings, User } from "@/lib/icons"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, type PropSpec } from "../../primitives"
import { DocSection } from "../doc-section"

const PROPS: PropSpec[] = [
  { name: "align", type: '"start" | "center" | "end"', default: '"center"' },
  { name: "side", type: '"top" | "right" | "bottom" | "left"', default: '"bottom"' },
  { name: "render", type: "ReactElement" },
]

export function MenusSection() {
  const { entries } = useCopy().sections["overlay-menus"]
  const labels = useEntryLabels()

  return (
    <DocSection id="overlay-menus" group="overlay">
      <ComponentEntry
        name="DropdownMenu"
        purpose={entries.DropdownMenu}
        importPath="@/components/ui/dropdown-menu"
        props={PROPS}
        labels={labels}
      >
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button variant="outline">
                Akun <ChevronDown />
              </Button>
            }
          />
          <DropdownMenuContent align="start" className="min-w-48">
            <DropdownMenuLabel>Rina Supardi</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <User className="mr-2 size-4" /> Profil
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Settings className="mr-2 size-4" /> Pengaturan
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <LogOut className="mr-2 size-4" /> Keluar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </ComponentEntry>
    </DocSection>
  )
}
