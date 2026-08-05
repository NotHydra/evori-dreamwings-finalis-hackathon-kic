import { Avatar, AvatarFallback, AvatarGroup, AvatarGroupCount } from "@/components/ui/avatar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, type PropSpec, Specimen } from "../../primitives"
import { DocSection } from "../doc-section"

const TABS_PROPS: PropSpec[] = [
  { name: "value", type: "string" },
  { name: "defaultValue", type: "string" },
  { name: "onValueChange", type: "(value: string) => void" },
  { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"' },
  { name: "variant", type: '"default" | "line"', default: '"default"' },
]

export function TabsSection() {
  const { entries } = useCopy().sections["data-tabs"]
  const labels = useEntryLabels()

  return (
    <DocSection id="data-tabs" group="data">
      <div className="grid gap-6 lg:grid-cols-2">
        <ComponentEntry
          name="Tabs"
          purpose={entries.Tabs}
          importPath="@/components/ui/tabs"
          props={TABS_PROPS}
          labels={labels}
        >
          <Tabs defaultValue="ringkasan" className="w-full">
            <TabsList>
              <TabsTrigger value="ringkasan">Ringkasan</TabsTrigger>
              <TabsTrigger value="produksi">Produksi</TabsTrigger>
              <TabsTrigger value="konsumsi">Konsumsi</TabsTrigger>
            </TabsList>
            <TabsContent value="ringkasan" className="pt-3 text-sm text-muted-foreground">
              Total fuel ratio 1.6384 L/BCM dari empat aktivitas.
            </TabsContent>
            <TabsContent value="produksi" className="pt-3 text-sm text-muted-foreground">
              Target produksi tahunan 91,276,500 BCM.
            </TabsContent>
            <TabsContent value="konsumsi" className="pt-3 text-sm text-muted-foreground">
              Hauling menyumbang porsi terbesar, 42.9 persen.
            </TabsContent>
          </Tabs>
          <Tabs defaultValue="line-a" className="w-full">
            <TabsList variant="line">
              <TabsTrigger value="line-a">Varian line</TabsTrigger>
              <TabsTrigger value="line-b">Untuk tingkat halaman</TabsTrigger>
            </TabsList>
          </Tabs>
        </ComponentEntry>

        <ComponentEntry
          name="Avatar"
          purpose={entries.Avatar}
          importPath="@/components/ui/avatar"
          labels={labels}
        >
          <Specimen>
            <Avatar>
              <AvatarFallback>SP</AvatarFallback>
            </Avatar>
            <Avatar>
              <AvatarFallback>RA</AvatarFallback>
            </Avatar>
          </Specimen>
        </ComponentEntry>

        <ComponentEntry
          name="AvatarGroup"
          purpose={entries.AvatarGroup}
          importPath="@/components/ui/avatar"
          labels={labels}
        >
          <AvatarGroup>
            <Avatar>
              <AvatarFallback>SP</AvatarFallback>
            </Avatar>
            <Avatar>
              <AvatarFallback>RA</AvatarFallback>
            </Avatar>
            <Avatar>
              <AvatarFallback>BU</AvatarFallback>
            </Avatar>
            <AvatarGroupCount>+5</AvatarGroupCount>
          </AvatarGroup>
        </ComponentEntry>
      </div>
    </DocSection>
  )
}
