import * as React from "react"

import { LanguageSwitcher, ThemeToggle } from "@/components/mine/topbar-controls"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Fuel } from "@/lib/icons"
import { cn } from "@/lib/utils"

import { useCopy } from "./copy"
import { type TabKey, TABS, tabSectionIds } from "./registry"
import { TabOverview } from "./sections/tab-overview"

function isTabKey(value: string | null): value is TabKey {
  return value === "foundation" || value === "components"
}

function initialTab(): TabKey {
  const value = new URLSearchParams(window.location.search).get("tab")
  return isTabKey(value) ? value : "foundation"
}

function useScrollSpy(ids: readonly string[]) {
  const [seen, setSeen] = React.useState<string | null>(null)

  React.useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setSeen(entry.target.id)
        }
      },
      { rootMargin: "0px 0px -78% 0px", threshold: 0 }
    )
    ids.forEach((id) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [ids])

  // Falls back to the first id so switching tabs cannot leave a stale highlight.
  return seen && ids.includes(seen) ? seen : ids[0]
}

function Hero({ tab }: { tab: TabKey }) {
  const copy = useCopy()
  const hero = tab === "foundation" ? copy.hero.foundation : copy.hero.components
  const target = tabSectionIds(tab)[0]

  return (
    <header className="flex flex-col items-center border-b border-border py-16 text-center">
      <div className="text-2xs font-bold tracking-[0.12em] text-muted-foreground uppercase">
        {hero.kicker}
      </div>
      <h1 className="mt-3 max-w-3xl font-heading text-3xl font-bold tracking-tight sm:text-5xl">
        {hero.title}
      </h1>
      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
        {hero.lead}
      </p>
      <div className="mt-7">
        <Button size="lg" render={<a href={`#${target}`} />}>
          {hero.cta}
        </Button>
      </div>
    </header>
  )
}

function Wordmark() {
  const copy = useCopy()
  return (
    <a href="#top" className="flex items-center gap-2">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Fuel className="size-4" />
      </span>
      <span className="hidden flex-col leading-tight lg:flex">
        <span className="text-sm font-bold">{copy.brand.product}</span>
        <span className="font-mono text-2xs tracking-wider text-muted-foreground uppercase">
          {copy.brand.kind}
        </span>
      </span>
    </a>
  )
}

function SectionNav({ tab, active }: { tab: TabKey; active: string }) {
  const copy = useCopy()

  return (
    <nav className="flex flex-col gap-3">
      {TABS[tab].map((group) => (
        <div key={group.group}>
          <div className="px-2 pb-1.5 text-2xs font-bold tracking-wider text-muted-foreground uppercase">
            {copy.groups[group.group]}
          </div>
          <ul className="flex flex-col gap-0.5">
            {group.entries.map((entry) => (
              <li key={entry.id}>
                <a
                  href={`#${entry.id}`}
                  aria-current={active === entry.id ? "true" : undefined}
                  className={cn(
                    "block rounded-md px-2.5 py-1.5 text-sm transition-colors",
                    active === entry.id
                      ? "bg-accent font-medium text-accent-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {copy.sections[entry.id].label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function TabPanel({ tab }: { tab: TabKey }) {
  return (
    <>
      <Hero tab={tab} />
      <TabOverview tab={tab} />
      {TABS[tab].flatMap((group) => group.entries.map((entry) => entry.render()))}
    </>
  )
}

export function DesignSystemPage() {
  const copy = useCopy()
  const [tab, setTab] = React.useState<TabKey>(initialTab)
  const ids = React.useMemo(() => tabSectionIds(tab), [tab])
  const active = useScrollSpy(ids)

  const changeTab = React.useCallback((next: TabKey) => {
    setTab(next)
    const params = new URLSearchParams(window.location.search)
    params.set("tab", next)
    window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`)
    window.scrollTo({ top: 0 })
  }, [])

  return (
    <TooltipProvider>
      <div id="top" className="min-h-svh bg-background text-foreground">
        <Tabs
          value={tab}
          onValueChange={(value) => changeTab(value as TabKey)}
          className="gap-0 data-horizontal:flex-col"
        >
          <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-md">
            <div className="flex h-14 items-center gap-3 px-4 lg:px-6">
              <div className="flex flex-1 items-center">
                <Wordmark />
              </div>

              <TabsList variant="line" className="h-12 shrink-0 gap-5 p-0 lg:gap-8">
                <TabsTrigger value="foundation" className="flex-none px-1 text-xs lg:text-sm">
                  {copy.tabs.foundation}
                </TabsTrigger>
                <TabsTrigger value="components" className="flex-none px-1 text-xs lg:text-sm">
                  {copy.tabs.components}
                </TabsTrigger>
              </TabsList>

              <div className="flex flex-1 items-center justify-end gap-2">
                <LanguageSwitcher />
                <ThemeToggle />
              </div>
            </div>
          </header>

          <div className="flex">
            <aside className="sticky top-14 hidden scrollbar-slim h-[calc(100svh-3.92rem)] w-60 shrink-0 overflow-y-auto border-r border-border px-4 py-6 lg:block">
              <SectionNav tab={tab} active={active} />
            </aside>

            <main className="min-w-0 flex-1">
              <div className="mx-auto w-full max-w-[1180px] px-5 pb-20 sm:px-8">
                <TabsContent value="foundation">
                  <TabPanel tab="foundation" />
                </TabsContent>
                <TabsContent value="components">
                  <TabPanel tab="components" />
                </TabsContent>

                <footer className="pt-10 text-xs text-muted-foreground">{copy.footer}</footer>
              </div>
            </main>
          </div>
        </Tabs>
      </div>
    </TooltipProvider>
  )
}
