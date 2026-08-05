import { IconTile } from "@/components/mine/icon-tile"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Droplets, Fuel, Route, Truck } from "@/lib/icons"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, type PropSpec, Specimen } from "../../primitives"
import { DocSection } from "../doc-section"

const SEPARATOR_PROPS: PropSpec[] = [
  { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"' },
]

const TILE_PROPS: PropSpec[] = [
  {
    name: "tone",
    type: '"neutral" | "success" | "warning" | "danger" | "info"',
    default: '"neutral"',
  },
  { name: "size", type: '"xs" | "sm" | "md"', default: '"sm"' },
]

export function SurfacesSection() {
  const { entries } = useCopy().sections["container-surfaces"]
  const labels = useEntryLabels()

  return (
    <DocSection id="container-surfaces" group="container">
      <div className="grid gap-6 lg:grid-cols-2">
        <ComponentEntry
          name="Card"
          purpose={entries.Card}
          importPath="@/components/ui/card"
          labels={labels}
        >
          <Card className="w-full">
            <CardHeader>
              <CardTitle>Rekap periode</CardTitle>
              <CardDescription>2026, empat aktivitas</CardDescription>
              <CardAction>
                <Button variant="ghost" size="sm">
                  Ubah
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Header, konten, dan footer tersusun vertikal.
            </CardContent>
            <CardFooter className="gap-2">
              <Button size="sm">Simpan</Button>
              <Button variant="outline" size="sm">
                Batal
              </Button>
            </CardFooter>
          </Card>
        </ComponentEntry>

        <ComponentEntry
          name="Separator"
          purpose={entries.Separator}
          importPath="@/components/ui/separator"
          props={SEPARATOR_PROPS}
          labels={labels}
        >
          <div className="flex w-full flex-col gap-2 text-sm">
            <span>Ringkasan produksi</span>
            <Separator />
            <span>Status unit</span>
            <Separator />
            <div className="flex h-8 items-center gap-3">
              <span>2026</span>
              <Separator orientation="vertical" />
              <span>Loading</span>
              <Separator orientation="vertical" />
              <span>70 unit</span>
            </div>
          </div>
        </ComponentEntry>

        <ComponentEntry
          name="IconTile"
          purpose={entries.IconTile}
          importPath="@/components/mine/icon-tile"
          props={TILE_PROPS}
          labels={labels}
        >
          <Specimen label="tone">
            <IconTile>
              <Fuel />
            </IconTile>
            <IconTile tone="success">
              <Truck />
            </IconTile>
            <IconTile tone="warning">
              <Route />
            </IconTile>
            <IconTile tone="danger">
              <Droplets />
            </IconTile>
            <IconTile tone="info">
              <Fuel />
            </IconTile>
          </Specimen>
          <Specimen label="size">
            <IconTile size="xs">
              <Fuel />
            </IconTile>
            <IconTile size="sm">
              <Fuel />
            </IconTile>
            <IconTile size="md">
              <Fuel />
            </IconTile>
          </Specimen>
        </ComponentEntry>
      </div>
    </DocSection>
  )
}
