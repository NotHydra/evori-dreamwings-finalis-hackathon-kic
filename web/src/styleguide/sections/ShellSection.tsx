import { MineMetricCard } from "@/components/mine/mine-metric-card"
import { Button } from "@/components/ui/button"
import { Bell, Fuel, Gauge, LayoutDashboard, Scale } from "@/lib/icons"

import { Section } from "../primitives"

const nav = [
  { label: "Dashboard", icon: LayoutDashboard, active: true },
  { label: "Kontraktor", icon: Scale, active: false },
  { label: "Aktivitas", icon: Fuel, active: false },
  { label: "Penyelarasan SPO", icon: Gauge, active: false },
]

export function ShellSection() {
  return (
    <Section
      id="shell"
      kicker="16. App shell"
      title="Sidebar and topbar convention"
      lead="280px sidebar + 64px topbar. Page headers keep route context, status, and quick actions visible. The live app shell is built on the ui/sidebar primitive (SidebarProvider + collapsible rail); the static mock below shows the resulting layout and tokens."
    >
      <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
        <div className="grid min-h-[460px] grid-cols-1 md:grid-cols-[240px_1fr]">
          {/* Sidebar */}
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
                Main
              </div>
              {nav.map(({ label, icon: Icon, active }) => (
                <span
                  key={label}
                  data-active={active}
                  className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium text-sidebar-foreground data-[active=false]:hover:bg-muted data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground"
                >
                  <Icon className="size-4" />
                  {label}
                </span>
              ))}
            </div>
          </aside>

          {/* Main */}
          <div className="flex min-w-0 flex-col bg-background">
            <header className="flex h-16 items-center justify-between gap-4 border-b border-border px-6">
              <div>
                <div className="text-sm font-bold">Dashboard</div>
                <div className="text-xs text-muted-foreground">Periode 2026 / Semua kontraktor</div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="icon" aria-label="Notifications">
                  <Bell />
                </Button>
                <Button size="sm">Create report</Button>
              </div>
            </header>
            <div className="flex flex-col gap-5 p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="font-heading text-xl font-bold tracking-tight">
                    Operational overview
                  </h3>
                  <p className="mt-1 max-w-prose text-sm text-muted-foreground">
                    Activity-based fuel ratio against the annual plan.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm">
                    Filter
                  </Button>
                  <Button size="sm">Sync</Button>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <MineMetricCard label="Total FR" value="1.638" meta="L/BCM" trend="down" />
                <MineMetricCard label="Hauling" value="0.703" meta="43% of total" />
                <MineMetricCard
                  label="Over plan"
                  value="17%"
                  meta="vs annual target"
                  trend="down"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </Section>
  )
}
