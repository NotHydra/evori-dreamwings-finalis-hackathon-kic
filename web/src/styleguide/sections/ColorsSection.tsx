import { Block, Section, SwatchGrid } from "../primitives"

const core = [
  ["background", "var(--background)"],
  ["foreground", "var(--foreground)"],
  ["card", "var(--card)"],
  ["popover", "var(--popover)"],
  ["primary", "var(--primary)"],
  ["primary-foreground", "var(--primary-foreground)"],
  ["signal", "var(--signal)"],
  ["secondary", "var(--secondary)"],
  ["muted", "var(--muted)"],
  ["accent", "var(--accent)"],
  ["destructive", "var(--destructive)"],
  ["border", "var(--border)"],
  ["ring", "var(--ring)"],
] as const

const states = [
  ["success", "var(--success)"],
  ["success-subtle", "var(--success-subtle)"],
  ["warning", "var(--warning)"],
  ["warning-subtle", "var(--warning-subtle)"],
  ["info", "var(--info)"],
  ["info-subtle", "var(--info-subtle)"],
] as const

const charts = [1, 2, 3, 4, 5].map(
  (n) => [`chart-${n}`, `var(--chart-${n})`] as const
)

const redRamp = [
  ["red-25", "hsl(356,84%,98%)"],
  ["red-50", "hsl(356,84%,96%)"],
  ["red-100", "hsl(356,84%,92%)"],
  ["red-200", "hsl(356,84%,84%)"],
  ["red-300", "hsl(356,84%,72%)"],
  ["red-400", "hsl(356,84%,60%)"],
  ["red-500", "hsl(356,84%,48%)"],
  ["red-600", "#eb1529"],
  ["red-700", "hsl(356,84%,36%)"],
  ["red-800", "hsl(356,84%,30%)"],
  ["red-900", "hsl(356,84%,22%)"],
  ["red-950", "hsl(356,84%,15%)"],
] as const

const coalRamp = [
  ["coal-25", "hsl(210,10%,99%)"],
  ["coal-50", "hsl(210,10%,98%)"],
  ["coal-100", "hsl(210,10%,96%)"],
  ["coal-200", "hsl(210,10%,90%)"],
  ["coal-300", "hsl(210,10%,82%)"],
  ["coal-400", "hsl(210,10%,65%)"],
  ["coal-500", "hsl(210,10%,40%)"],
  ["coal-600", "hsl(210,10%,30%)"],
  ["coal-700", "hsl(210,10%,20%)"],
  ["coal-800", "hsl(210,10%,15%)"],
  ["coal-900", "hsl(210,10%,8%)"],
  ["coal-950", "hsl(210,10%,4%)"],
] as const

export function ColorsSection() {
  return (
    <Section
      id="colors"
      kicker="01. Colors"
      title="Core tokens, state colors, and ramps"
      lead="Primary is graphite: neutral surfaces and actions dominate, matching Kideco's corporate feel. Kideco red lives in `signal` (plus `ring` and `destructive`) and is used sparingly for key data, focus, and alerts, never as a full-page wash."
    >
      <div className="flex flex-col gap-10">
        <Block title="Core shadcn tokens">
          <SwatchGrid items={core} />
        </Block>
        <Block title="Operational state colors">
          <SwatchGrid items={states} />
        </Block>
        <Block title="Chart palette">
          <SwatchGrid items={charts} />
        </Block>
        <Block title="Red ramp">
          <SwatchGrid items={redRamp} />
        </Block>
        <Block title="Coal ramp">
          <SwatchGrid items={coalRamp} />
        </Block>
      </div>
    </Section>
  )
}
