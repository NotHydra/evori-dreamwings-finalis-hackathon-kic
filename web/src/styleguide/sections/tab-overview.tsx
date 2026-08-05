import { ArrowRight } from "@/lib/icons"

import { useCopy } from "../copy"
import { Inline } from "../primitives"
import { type TabKey, TABS } from "../registry"

/** Entry keys are component names in the library tab and prose keys in foundation. */
function componentNames(entries: Record<string, string>): string[] {
  return Object.keys(entries).filter((key) => /^[A-Z]/.test(key))
}

export function TabOverview({ tab }: { tab: TabKey }) {
  const copy = useCopy()

  return (
    <div className="flex flex-col gap-12 border-b border-border py-14">
      {TABS[tab].map((group) => (
        <section key={group.group} className="flex flex-col gap-5">
          <h2 className="font-heading text-xl font-bold tracking-tight">
            {copy.groups[group.group]}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {group.entries.map((entry) => {
              const section = copy.sections[entry.id]
              const names = componentNames(section.entries)

              return (
                <a
                  key={entry.id}
                  href={`#${entry.id}`}
                  className="group/card flex flex-col gap-3 rounded-xl bg-card p-5 ring-1 ring-foreground/10 transition-colors hover:bg-accent/40 hover:ring-signal/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-heading text-sm font-semibold">{section.label}</h3>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/card:opacity-100" />
                  </div>
                  <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    <Inline text={section.lead} />
                  </p>
                  {names.length ? (
                    <div className="mt-auto flex flex-wrap gap-1 pt-1">
                      {names.map((name) => (
                        <code
                          key={name}
                          className="rounded-sm bg-muted px-1.5 py-0.5 font-mono text-2xs text-muted-foreground"
                        >
                          {name}
                        </code>
                      ))}
                    </div>
                  ) : null}
                </a>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
