import * as React from "react"

import { Button } from "@/components/ui/button"
import { Check, Copy, Link } from "@/lib/icons"
import { cn } from "@/lib/utils"

/** Renders `backticked` spans as inline code so copy stays plain strings. */
export function Inline({ text }: { text: string }) {
  const parts = text.split("`")
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <code
            key={i}
            className="rounded-sm bg-muted px-1 py-0.5 font-mono text-[0.9em] text-foreground"
          >
            {part}
          </code>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </>
  )
}

function useCopyToClipboard(): [boolean, (text: string) => void] {
  const [copied, setCopied] = React.useState(false)
  React.useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1600)
    return () => window.clearTimeout(timer)
  }, [copied])

  const copy = React.useCallback((text: string) => {
    void navigator.clipboard.writeText(text).then(() => setCopied(true))
  }, [])

  return [copied, copy]
}

export function CopyLink({ id, label }: { id: string; label: string }) {
  const [copied, copy] = useCopyToClipboard()
  const { origin, pathname, search } = window.location

  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={() => copy(`${origin}${pathname}${search}#${id}`)}
      className="rounded-md p-1 text-muted-foreground opacity-0 transition group-hover/heading:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100"
    >
      {copied ? <Check className="size-4 text-success" /> : <Link className="size-4" />}
    </button>
  )
}

export function Section({
  id,
  kicker,
  title,
  lead,
  copyLabel,
  children,
}: {
  id: string
  kicker: string
  title: string
  lead?: string
  copyLabel: string
  children: React.ReactNode
}) {
  return (
    <section
      id={id}
      className="scroll-mt-[136px] border-b border-border py-14 lg:scroll-mt-[104px]"
    >
      <div className="w-full px-1 lg:px-2">
        <div className="mb-8 max-w-3xl">
          <div className="text-2xs font-bold tracking-[0.12em] text-muted-foreground uppercase">
            {kicker}
          </div>
          <div className="group/heading mt-2 flex items-center gap-1">
            <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
            <CopyLink id={id} label={copyLabel} />
          </div>
          {lead ? (
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              <Inline text={lead} />
            </p>
          ) : null}
        </div>
        {children}
      </div>
    </section>
  )
}

export function Block({
  title,
  description,
  children,
  className,
}: {
  title: string
  description?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div>
        <h3 className="font-heading text-sm font-semibold text-foreground">{title}</h3>
        {description ? (
          <p className="mt-1 text-xs text-muted-foreground">
            <Inline text={description} />
          </p>
        ) : null}
      </div>
      {children}
    </div>
  )
}

export function SubCard({
  title,
  description,
  children,
  className,
}: {
  title: string
  description?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 rounded-xl bg-card p-5 ring-1 ring-foreground/10",
        className
      )}
    >
      <div>
        <div className="font-heading text-sm font-semibold">{title}</div>
        {description ? (
          <div className="text-xs text-muted-foreground">
            <Inline text={description} />
          </div>
        ) : null}
      </div>
      {children}
    </div>
  )
}

export function Specimen({
  label,
  children,
  className,
}: {
  label?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className="flex flex-col gap-3">
      {label ? (
        <div className="font-mono text-2xs tracking-wide text-muted-foreground uppercase">
          {label}
        </div>
      ) : null}
      <div className={cn("flex flex-wrap items-center gap-3", className)}>{children}</div>
    </div>
  )
}

export function Swatch({ name, value, sub }: { name: string; value: string; sub?: string }) {
  return (
    <div className="overflow-hidden rounded-lg ring-1 ring-foreground/10">
      <div className="h-16" style={{ background: value }} />
      <div className="bg-card px-3 py-2">
        <div className="text-xs font-semibold">{name}</div>
        <div className="font-mono text-2xs text-muted-foreground">{sub ?? value}</div>
      </div>
    </div>
  )
}

export function SwatchGrid({ items }: { items: readonly (readonly [string, string])[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {items.map(([name, value]) => (
        <Swatch key={name} name={name} value={value} />
      ))}
    </div>
  )
}

interface TokenReading {
  name: string
  value: string
  computed: string
}

/** Reads the live values off <html>; measuring needs a throwaway probe since calc() is not resolved. */
function readTokens(tokens: readonly string[], measure: boolean): TokenReading[] {
  const styles = getComputedStyle(document.documentElement)
  let probe: HTMLDivElement | null = null
  if (measure) {
    probe = document.createElement("div")
    probe.style.cssText = "position:absolute;visibility:hidden;height:0;pointer-events:none"
    document.body.appendChild(probe)
  }

  const readings = tokens.map((name) => {
    let computed = ""
    if (probe) {
      probe.style.width = `var(${name})`
      const width = probe.getBoundingClientRect().width
      if (width > 0) computed = `${Math.round(width * 100) / 100}px`
    }
    return { name, value: styles.getPropertyValue(name).trim(), computed }
  })

  probe?.remove()
  return readings
}

/** useTheme is per-caller state, so the theme class on <html> is the only reliable signal. */
function useTokenReadings(tokens: readonly string[], measure: boolean): TokenReading[] {
  const [readings, setReadings] = React.useState(() => readTokens(tokens, measure))

  React.useEffect(() => {
    const observer = new MutationObserver(() => setReadings(readTokens(tokens, measure)))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
    return () => observer.disconnect()
  }, [tokens, measure])

  return readings
}

type TokenPreview = "color" | "radius" | "space" | "shadow" | "font" | "none"

function PreviewCell({ name, kind }: { name: string; kind: TokenPreview }) {
  const token = `var(${name})`
  switch (kind) {
    case "color":
      return (
        <span
          className="block size-7 rounded-md ring-1 ring-foreground/15"
          style={{ background: token }}
        />
      )
    case "radius":
      return (
        <span
          className="block size-7 bg-primary/10 ring-1 ring-primary/30"
          style={{ borderRadius: token }}
        />
      )
    case "space":
      return <span className="block h-3 rounded-sm bg-primary/30" style={{ width: token }} />
    case "shadow":
      return (
        <span
          className="block size-7 rounded-md bg-card ring-1 ring-foreground/10"
          style={{ boxShadow: token }}
        />
      )
    case "font":
      return (
        <span className="block text-sm whitespace-nowrap" style={{ fontFamily: token }}>
          Fuel ratio 1.638
        </span>
      )
    default:
      return null
  }
}

export function TokenTable({
  tokens,
  preview = "none",
  measure = false,
  labels,
}: {
  tokens: readonly string[]
  preview?: TokenPreview
  measure?: boolean
  labels: { token: string; value: string; computed: string; preview: string }
}) {
  const readings = useTokenReadings(tokens, measure)
  const showPreview = preview !== "none"

  return (
    <div className="overflow-x-auto rounded-lg ring-1 ring-foreground/10">
      <table className="w-full min-w-[34rem] border-collapse text-left">
        <thead>
          <tr className="border-b border-border bg-muted/50">
            <th className="px-3 py-2 text-2xs font-bold tracking-wider text-muted-foreground uppercase">
              {labels.token}
            </th>
            <th className="px-3 py-2 text-2xs font-bold tracking-wider text-muted-foreground uppercase">
              {labels.value}
            </th>
            {measure ? (
              <th className="w-24 px-3 py-2 text-2xs font-bold tracking-wider text-muted-foreground uppercase">
                {labels.computed}
              </th>
            ) : null}
            {showPreview ? (
              <th className="w-40 px-3 py-2 text-2xs font-bold tracking-wider text-muted-foreground uppercase">
                {labels.preview}
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {readings.map((reading) => (
            <tr key={reading.name} className="border-b border-border/60 last:border-0">
              <td className="px-3 py-2 font-mono text-2xs whitespace-nowrap text-foreground">
                {reading.name}
              </td>
              <td className="px-3 py-2 font-mono text-2xs text-muted-foreground">
                {reading.value || "-"}
              </td>
              {measure ? (
                <td className="px-3 py-2 font-mono text-2xs text-muted-foreground tabular-nums">
                  {reading.computed || "-"}
                </td>
              ) : null}
              {showPreview ? (
                <td className="px-3 py-2">
                  <PreviewCell name={reading.name} kind={preview} />
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export interface PropSpec {
  name: string
  type: string
  default?: string
}

export function PropTable({
  props,
  labels,
}: {
  props: readonly PropSpec[]
  labels: { prop: string; type: string; default: string }
}) {
  return (
    <div className="overflow-x-auto rounded-lg ring-1 ring-foreground/10">
      <table className="w-full min-w-[30rem] border-collapse text-left">
        <thead>
          <tr className="border-b border-border bg-muted/50">
            <th className="px-3 py-2 text-2xs font-bold tracking-wider text-muted-foreground uppercase">
              {labels.prop}
            </th>
            <th className="px-3 py-2 text-2xs font-bold tracking-wider text-muted-foreground uppercase">
              {labels.type}
            </th>
            <th className="w-28 px-3 py-2 text-2xs font-bold tracking-wider text-muted-foreground uppercase">
              {labels.default}
            </th>
          </tr>
        </thead>
        <tbody>
          {props.map((prop) => (
            <tr key={prop.name} className="border-b border-border/60 last:border-0">
              <td className="px-3 py-2 font-mono text-2xs whitespace-nowrap text-foreground">
                {prop.name}
              </td>
              <td className="px-3 py-2 font-mono text-2xs text-muted-foreground">{prop.type}</td>
              <td className="px-3 py-2 font-mono text-2xs text-muted-foreground">
                {prop.default ?? "-"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function CodeBlock({
  code,
  lang = "tsx",
  labels,
}: {
  code: string
  lang?: string
  labels: { copy: string; copied: string }
}) {
  const [copied, copy] = useCopyToClipboard()

  return (
    <div className="overflow-hidden rounded-lg bg-muted/40 ring-1 ring-foreground/10">
      <div className="flex items-center justify-between border-b border-border/60 px-3 py-1.5">
        <span className="font-mono text-2xs tracking-wider text-muted-foreground uppercase">
          {lang}
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => copy(code)}
          className="h-6 gap-1.5 px-2 text-2xs"
        >
          {copied ? <Check className="size-3 text-success" /> : <Copy className="size-3" />}
          {copied ? labels.copied : labels.copy}
        </Button>
      </div>
      <pre className="overflow-x-auto px-3 py-3">
        <code className="font-mono text-xs leading-relaxed text-foreground">{code}</code>
      </pre>
    </div>
  )
}

export function ComponentEntry({
  name,
  purpose,
  importPath,
  props,
  labels,
  children,
}: {
  name: string
  purpose: string
  importPath?: string
  props?: readonly PropSpec[]
  labels: { prop: string; type: string; default: string; import: string }
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 rounded-xl bg-card p-5 ring-1 ring-foreground/10">
      <div>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 className="font-heading text-base font-semibold">{name}</h3>
          {importPath ? (
            <code className="font-mono text-2xs text-muted-foreground">{importPath}</code>
          ) : null}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          <Inline text={purpose} />
        </p>
      </div>

      <div className="flex flex-col gap-5 rounded-lg border border-dashed border-border p-4">
        {children}
      </div>

      {props?.length ? <PropTable props={props} labels={labels} /> : null}
    </div>
  )
}
