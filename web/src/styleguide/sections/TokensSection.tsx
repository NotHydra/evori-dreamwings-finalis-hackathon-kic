import { Block, Section } from "../primitives"

const radii = [
  ["sm", "rounded-sm"],
  ["md", "rounded-md"],
  ["lg", "rounded-lg"],
  ["xl", "rounded-xl"],
  ["2xl", "rounded-2xl"],
  ["full", "rounded-full"],
] as const

const shadows = [
  ["shadow-xs", "shadow-xs"],
  ["shadow-sm", "shadow-sm"],
  ["shadow-md", "shadow-md"],
  ["shadow-lg", "shadow-lg"],
] as const

const spacing = [1, 2, 3, 4, 6, 8, 12, 16] as const

export function TokensSection() {
  return (
    <Section
      id="tokens"
      kicker="03. Tokens"
      title="Radius, elevation, and spacing"
      lead="Radius base is 0.5rem. Spacing follows a 4px scale. Use elevation sparingly, most surfaces rely on a hairline ring and muted background."
    >
      <div className="flex flex-col gap-10">
        <Block title="Radius">
          <div className="flex flex-wrap gap-4">
            {radii.map(([name, cls]) => (
              <div key={name} className="flex flex-col items-center gap-2">
                <div className={`size-16 bg-primary/10 ring-1 ring-primary/30 ${cls}`} />
                <span className="font-mono text-2xs text-muted-foreground">{name}</span>
              </div>
            ))}
          </div>
        </Block>

        <Block title="Elevation">
          <div className="flex flex-wrap gap-4">
            {shadows.map(([name, cls]) => (
              <div key={name} className="flex flex-col items-center gap-2">
                <div className={`size-16 rounded-lg bg-card ring-1 ring-foreground/10 ${cls}`} />
                <span className="font-mono text-2xs text-muted-foreground">{name}</span>
              </div>
            ))}
          </div>
        </Block>

        <Block title="Spacing (4px scale)">
          <div className="flex flex-col gap-2">
            {spacing.map((n) => (
              <div key={n} className="flex items-center gap-3">
                <span className="w-10 font-mono text-2xs text-muted-foreground">
                  {n}
                </span>
                <div className="h-3 rounded-sm bg-primary/30" style={{ width: `${n * 4}px` }} />
                <span className="font-mono text-2xs text-muted-foreground">
                  {n * 4}px
                </span>
              </div>
            ))}
          </div>
        </Block>
      </div>
    </Section>
  )
}
