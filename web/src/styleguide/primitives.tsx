import * as React from "react"

import { cn } from "@/lib/utils"

/** A top-level styleguide section with a numbered kicker, title, and lead. */
export function Section({
  id,
  kicker,
  title,
  lead,
  children,
}: {
  id: string
  kicker: string
  title: string
  lead?: string
  children: React.ReactNode
}) {
  return (
    <section id={id} className="scroll-mt-16 border-b border-border py-12">
      <div className="mx-auto w-full max-w-6xl px-6">
        <div className="mb-8 max-w-3xl">
          <div className="text-xs font-bold tracking-[0.12em] text-muted-foreground uppercase">
            {kicker}
          </div>
          <h2 className="mt-2 font-heading text-2xl font-bold tracking-tight sm:text-3xl">
            {title}
          </h2>
          {lead ? (
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              {lead}
            </p>
          ) : null}
        </div>
        {children}
      </div>
    </section>
  )
}

/** A labeled sub-group inside a section. */
export function Block({
  title,
  children,
  className,
}: {
  title: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <h3 className="font-heading text-sm font-semibold text-foreground">{title}</h3>
      {children}
    </div>
  )
}

/** A bordered card used to frame component examples. */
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
          <div className="text-xs text-muted-foreground">{description}</div>
        ) : null}
      </div>
      {children}
    </div>
  )
}

/** A labeled row of example instances. */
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

/** A single color swatch with name + value. */
export function Swatch({
  name,
  value,
  sub,
}: {
  name: string
  value: string
  sub?: string
}) {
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

/** A responsive grid of swatches from [name, value] pairs. */
export function SwatchGrid({
  items,
}: {
  items: readonly (readonly [string, string])[]
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {items.map(([name, value]) => (
        <Swatch key={name} name={name} value={value} />
      ))}
    </div>
  )
}
