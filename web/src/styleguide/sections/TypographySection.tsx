import { Block, Section, SubCard } from "../primitives"

export function TypographySection() {
  return (
    <Section
      id="type"
      kicker="02. Typography"
      title="Plus Jakarta Sans for UI, Fragment Mono for technical data"
      lead="Headings and body use Plus Jakarta Sans. Monospace is reserved for equipment IDs, timestamps, sensor values, and code."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <SubCard title="Type scale">
          <div className="flex flex-col gap-3">
            <div className="text-5xl leading-none font-bold tracking-tighter">
              Display
            </div>
            <div className="text-4xl font-bold tracking-tight">Heading 1</div>
            <div className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
              Page title: MinePageHeader
            </div>
            <div className="text-3xl font-bold tracking-tight">Heading 2</div>
            <div className="text-2xl font-semibold tracking-tight">Heading 3</div>
            <div className="text-xl font-semibold">Heading 4</div>
            <p className="text-sm text-muted-foreground">
              Body text stays calm and compact for dashboards, long tables, and
              engineering notes.
            </p>
            <div className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
              Label / caption
            </div>
          </div>
        </SubCard>

        <div className="flex flex-col gap-6">
          <SubCard title="Plus Jakarta Sans" description="UI, headings, tables, forms">
            <div className="flex flex-col gap-1">
              <span className="text-2xl font-semibold">Fuel ratio & produktivitas</span>
              <span className="text-sm text-muted-foreground">
                regular · medium · semibold · bold
              </span>
            </div>
          </SubCard>
          <SubCard title="Fragment Mono" description="IDs, timestamps, sensor values">
            <Block title="">
              <div className="flex flex-col gap-2 font-mono text-sm">
                <span className="tabular-nums">pit_north.latency_ms = 184</span>
                <span className="tabular-nums">HD-04 · 2026-06-15 07:42:11</span>
                <span className="text-signal tabular-nums">risk_score = 0.91</span>
              </div>
            </Block>
          </SubCard>
        </div>
      </div>
    </Section>
  )
}
