import { ChevronDown, LogOut, Settings, User } from "@/lib/icons"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Section, SubCard } from "../primitives"

/** Overlay primitives: Base UI triggers use `render={<Button/>}`, not `asChild`. */
export function OverlaysSection() {
  return (
    <Section
      id="overlays"
      kicker="14. Overlays"
      title="Sheets and dropdown menus"
      lead="Side panels and contextual menus. Both are Base UI primitives, triggers compose via the render prop. Sheet powers filter/detail panels; DropdownMenu powers the account and row-action menus."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <SubCard title="Sheet" description="slide-over panel">
          <Sheet>
            <SheetTrigger render={<Button variant="outline">Open filters</Button>} />
            <SheetContent side="right">
              <SheetHeader>
                <SheetTitle>Filter unit</SheetTitle>
                <SheetDescription>
                  Narrow the unit list by activity, contractor, and period.
                </SheetDescription>
              </SheetHeader>
              <div className="px-4 text-sm text-muted-foreground">
                Panel body content goes here.
              </div>
              <SheetFooter>
                <Button>Apply</Button>
                <SheetClose render={<Button variant="outline">Cancel</Button>} />
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </SubCard>

        <SubCard title="DropdownMenu" description="contextual menu">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="outline">
                  Account <ChevronDown />
                </Button>
              }
            />
            <DropdownMenuContent align="start" className="min-w-48">
              <DropdownMenuLabel>Rina Supardi</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem>
                <User className="mr-2 size-4" /> Profile
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Settings className="mr-2 size-4" /> Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem>
                <LogOut className="mr-2 size-4" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SubCard>
      </div>
    </Section>
  )
}
