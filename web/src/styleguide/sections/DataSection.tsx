import { Button } from "@/components/ui/button"
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
} from "@/components/ui/avatar"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  MineStatusBadge,
  type MineStatus,
} from "@/components/mine/mine-status-badge"
import { Section, SubCard } from "../primitives"

const rows: {
  asset: string
  status: MineStatus
  label: string
  util: string
  risk: string
}[] = [
  { asset: "Hauler HD-04", status: "normal", label: "Normal", util: "87.2%", risk: "0.18" },
  { asset: "Crusher Line B", status: "watch", label: "Watch", util: "71.6%", risk: "0.62" },
  { asset: "Conveyor CV-12", status: "critical", label: "Critical", util: "44.9%", risk: "0.91" },
]

export function DataSection() {
  return (
    <Section
      id="data"
      kicker="12. Data"
      title="Tables, tabs, and avatars"
      lead="Dense but readable. Numeric columns are right-aligned with tabular figures; status uses the domain badge."
    >
      <div className="flex flex-col gap-6">
        <div className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
          <div className="flex items-center justify-between gap-3 border-b border-border p-4">
            <div>
              <div className="font-heading text-sm font-semibold">Asset utilization</div>
              <div className="text-xs text-muted-foreground">Periode 2026</div>
            </div>
            <Button variant="outline" size="sm">
              Export
            </Button>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Asset</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Utilization</TableHead>
                <TableHead className="text-right">Risk score</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.asset}>
                  <TableCell className="font-medium">{r.asset}</TableCell>
                  <TableCell>
                    <MineStatusBadge status={r.status}>{r.label}</MineStatusBadge>
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {r.util}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {r.risk}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <SubCard title="Tabs">
            <Tabs defaultValue="overview">
              <TabsList>
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="production">Production</TabsTrigger>
                <TabsTrigger value="risk">Risk</TabsTrigger>
              </TabsList>
              <TabsContent value="overview" className="pt-3 text-sm text-muted-foreground">
                Overall mine condition across safety, equipment, road, and production.
              </TabsContent>
              <TabsContent value="production" className="pt-3 text-sm text-muted-foreground">
                Fuel ratio is tracking 17% above the annual plan.
              </TabsContent>
              <TabsContent value="risk" className="pt-3 text-sm text-muted-foreground">
                One critical asset (CV-12) requires immediate attention.
              </TabsContent>
            </Tabs>
          </SubCard>

          <SubCard title="Avatars" description="contractor & crew">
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
          </SubCard>
        </div>
      </div>
    </Section>
  )
}
