import { FlowLines } from "@/components/mine/flow-lines"
import { MineMetricCard } from "@/components/mine/mine-metric-card"
import { LanguageSwitcher, LiveClock, ThemeToggle } from "@/components/mine/topbar-controls"
import { Button } from "@/components/ui/button"
import { Bell, Droplets, Fuel, Gauge, LayoutDashboard, Truck } from "@/lib/icons"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, Specimen } from "../../primitives"
import { DocSection } from "../doc-section"

const NAV = [
  { label: "Dashboard", icon: LayoutDashboard, active: true },
  { label: "Kontraktor", icon: Truck, active: false },
  { label: "Aktivitas", icon: Fuel, active: false },
  { label: "Dewatering", icon: Droplets, active: false },
  { label: "Penyelarasan SPO", icon: Gauge, active: false },
]

export function ShellSection() {
  const { entries } = useCopy().sections["nav-shell"]
  const labels = useEntryLabels()

  return (
    <DocSection id="nav-shell" group="navigation">
      <div className="flex flex-col gap-6">
        <ComponentEntry name="Shell" purpose={entries.Shell} labels={labels}>
          <div className="w-full overflow-hidden rounded-xl ring-1 ring-foreground/10">
            <div className="grid min-h-[420px] grid-cols-1 md:grid-cols-[240px_1fr]">
              <aside className="hidden flex-col gap-4 border-r border-sidebar-border bg-sidebar p-4 md:flex">
                <div className="flex items-center gap-2 px-1">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
                    FR
                  </span>
                  <span className="flex flex-col leading-tight">
                    <span className="text-sm font-bold">Fuel Ratio</span>
                    <span className="text-2xs text-muted-foreground">Monitoring</span>
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <div className="px-2 py-1 text-2xs font-bold tracking-wide text-muted-foreground uppercase">
                    Utama
                  </div>
                  {NAV.map(({ label, icon: Icon, active }) => (
                    <span
                      key={label}
                      data-active={active}
                      className="relative flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-sidebar-foreground/75 data-[active=false]:hover:bg-sidebar-accent data-[active=true]:bg-signal/10 data-[active=true]:text-signal data-[active=true]:before:absolute data-[active=true]:before:top-1/2 data-[active=true]:before:left-0 data-[active=true]:before:h-5 data-[active=true]:before:w-0.5 data-[active=true]:before:-translate-y-1/2 data-[active=true]:before:rounded-r-full data-[active=true]:before:bg-signal"
                    >
                      <Icon className="size-4" />
                      {label}
                    </span>
                  ))}
                </div>
              </aside>

              <div className="flex min-w-0 flex-col bg-background">
                <header className="flex h-16 items-center justify-between gap-4 border-b border-border px-6">
                  <div>
                    <div className="text-sm font-bold">Dashboard</div>
                    <div className="text-xs text-muted-foreground">2026, semua kontraktor</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="icon" aria-label="Notifikasi">
                      <Bell />
                    </Button>
                    <Button size="sm">Buat laporan</Button>
                  </div>
                </header>
                <div className="flex flex-col gap-5 p-6">
                  <div>
                    <h3 className="font-heading text-xl font-bold tracking-tight">
                      Ringkasan operasional
                    </h3>
                    <p className="mt-1 max-w-prose text-sm text-muted-foreground">
                      Fuel ratio per aktivitas terhadap rencana tahunan.
                    </p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <MineMetricCard label="Total FR" value="1.638" meta="L/BCM" trend="down" />
                    <MineMetricCard label="Hauling" value="0.703" meta="43 persen total" />
                    <MineMetricCard label="Loading" value="0.169" meta="10 persen total" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </ComponentEntry>

        <div className="grid gap-6 lg:grid-cols-2">
          <ComponentEntry
            name="TopbarControls"
            purpose={entries.TopbarControls}
            importPath="@/components/mine/topbar-controls"
            labels={labels}
          >
            <Specimen>
              <LiveClock />
              <LanguageSwitcher />
              <ThemeToggle />
            </Specimen>
          </ComponentEntry>

          <ComponentEntry
            name="FlowLines"
            purpose={entries.FlowLines}
            importPath="@/components/mine/flow-lines"
            labels={labels}
          >
            <div className="relative h-40 w-full overflow-hidden rounded-lg bg-primary">
              <FlowLines />
            </div>
          </ComponentEntry>
        </div>
      </div>
    </DocSection>
  )
}
