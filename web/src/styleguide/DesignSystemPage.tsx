import * as React from "react"
import { Fuel, Moon, Sun } from "@/lib/icons"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useTheme } from "@/lib/use-theme"

import { ColorsSection } from "./sections/ColorsSection"
import { TypographySection } from "./sections/TypographySection"
import { TokensSection } from "./sections/TokensSection"
import { IconsSection } from "./sections/IconsSection"
import { ButtonsSection } from "./sections/ButtonsSection"
import { BadgesSection } from "./sections/BadgesSection"
import { FormsSection } from "./sections/FormsSection"
import { ControlsSection } from "./sections/ControlsSection"
import { DisclosureSection } from "./sections/DisclosureSection"
import { NavigationSection } from "./sections/NavigationSection"
import { FeedbackSection } from "./sections/FeedbackSection"
import { DataSection } from "./sections/DataSection"
import { SurfacesSection } from "./sections/SurfacesSection"
import { OverlaysSection } from "./sections/OverlaysSection"
import { ChartsSection } from "./sections/ChartsSection"
import { ShellSection } from "./sections/ShellSection"
import { DomainStatusSection } from "./sections/DomainStatusSection"
import { DomainScoresSection } from "./sections/DomainScoresSection"
import { DomainProgressSection } from "./sections/DomainProgressSection"
import { DomainContentSection } from "./sections/DomainContentSection"
import { DomainDataSection } from "./sections/DomainDataSection"

const NAV_GROUPS = [
  { group: "Overview", links: [["overview", "Introduction"]] },
  {
    group: "Foundations",
    links: [
      ["colors", "Colors"],
      ["type", "Typography"],
      ["tokens", "Tokens"],
      ["icons", "Icons"],
    ],
  },
  {
    group: "Components",
    links: [
      ["buttons", "Buttons"],
      ["badges", "Badges"],
      ["forms", "Forms"],
      ["controls", "Controls"],
      ["disclosure", "Disclosure"],
      ["navigation", "Navigation"],
      ["feedback", "Feedback"],
      ["data", "Data"],
      ["surfaces", "Surfaces"],
      ["overlays", "Overlays"],
      ["charts", "Charts"],
    ],
  },
  {
    group: "Patterns",
    links: [
      ["shell", "App Shell"],
      ["domain-status", "Status & Labels"],
      ["domain-scores", "Metrics"],
      ["domain-progress", "Progress & Bars"],
      ["domain-content", "Content & Layout"],
      ["domain-data", "Tables"],
    ],
  },
] as const

const ALL_IDS = NAV_GROUPS.flatMap((g) => g.links.map((l) => l[0]))

/** Highlights the section currently in view as the user scrolls. */
function useScrollSpy(ids: readonly string[]) {
  const [active, setActive] = React.useState<string>(ids[0])
  React.useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id)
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
  return active
}

function ThemeToggle() {
  const { resolvedTheme, toggle } = useTheme()
  const isDark = resolvedTheme === "dark"
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={toggle}
      className="w-full justify-start gap-2"
      aria-label="Toggle theme"
    >
      {isDark ? <Sun /> : <Moon />}
      {isDark ? "Light mode" : "Dark mode"}
    </Button>
  )
}

export function DesignSystemPage() {
  const active = useScrollSpy(ALL_IDS)

  return (
    <TooltipProvider>
      <div className="min-h-svh bg-background text-foreground">
        {/* Mobile top bar */}
        <div className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-border bg-background/90 px-4 backdrop-blur-md lg:hidden">
          <a href="#overview" className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Fuel className="size-4" />
            </span>
            <span className="text-sm font-bold">
              Fuel Ratio <span className="font-medium text-muted-foreground">Design System</span>
            </span>
          </a>
          <ThemeToggle />
        </div>

        <div className="mx-auto flex w-full max-w-[1400px] gap-8 px-4 lg:px-8">
          {/* Floating sidebar (desktop) */}
          <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col gap-4 overflow-y-auto py-6 lg:flex">
            <a href="#overview" className="flex items-center gap-2 px-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Fuel className="size-4" />
              </span>
              <span className="flex flex-col leading-tight">
                <span className="text-sm font-bold">Fuel Ratio Monitoring</span>
                <span className="font-mono text-2xs tracking-wider text-muted-foreground uppercase">
                  Design System
                </span>
              </span>
            </a>

            <ThemeToggle />

            <nav className="flex flex-col gap-3">
              {NAV_GROUPS.map((g) => (
                <div key={g.group}>
                  <div className="px-2 pb-1.5 text-2xs font-bold tracking-wider text-muted-foreground uppercase">
                    {g.group}
                  </div>
                  <ul className="flex flex-col gap-0.5">
                    {g.links.map(([id, label]) => (
                      <li key={id}>
                        <a
                          href={`#${id}`}
                          aria-current={active === id ? "true" : undefined}
                          className={cn(
                            "block rounded-md px-2.5 py-1.5 text-sm transition-colors",
                            active === id
                              ? "bg-accent font-medium text-accent-foreground"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground"
                          )}
                        >
                          {label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </aside>

          {/* Content */}
          <main className="min-w-0 flex-1 pb-20">
            <header id="overview" className="scroll-mt-16 border-b border-border py-14">
              <div className="text-xs font-bold tracking-[0.12em] text-muted-foreground uppercase">
                Design System &amp; Component Library
              </div>
              <h1 className="mt-3 max-w-2xl font-heading text-3xl font-bold tracking-tight sm:text-5xl">
                Industrial intelligence UI with a precise red signal.
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                A living design system on shadcn/ui (Base UI primitives), driven by the tokens in{" "}
                <code className="font-mono text-foreground">design-system/styles/tokens.css</code>.
                Every component below is the real primitive styled by that token contract: edit the
                tokens and this page changes with the app.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button render={<a href="#colors" />}>Browse foundations</Button>
                <Button
                  variant="outline"
                  render={
                    <a
                      href="https://tweakcn.com/themes/cmqey7r21000204l709hdgsiy"
                      target="_blank"
                      rel="noreferrer"
                    />
                  }
                >
                  Open tweakcn theme
                </Button>
              </div>
            </header>

            <ColorsSection />
            <TypographySection />
            <TokensSection />
            <IconsSection />
            <ButtonsSection />
            <BadgesSection />
            <FormsSection />
            <ControlsSection />
            <DisclosureSection />
            <NavigationSection />
            <FeedbackSection />
            <DataSection />
            <SurfacesSection />
            <OverlaysSection />
            <ChartsSection />
            <ShellSection />
            <DomainStatusSection />
            <DomainScoresSection />
            <DomainProgressSection />
            <DomainContentSection />
            <DomainDataSection />

            <footer className="pt-10 text-xs text-muted-foreground">
              Fuel Ratio Monitoring Design System. Tokens sourced from{" "}
              <code className="font-mono">design-system/styles/tokens.css</code>
            </footer>
          </main>
        </div>
      </div>
    </TooltipProvider>
  )
}
