import * as React from "react"

import { ConfidenceLabel } from "@/components/mine/confidence-label"
import { type MineStatus, MineStatusBadge } from "@/components/mine/mine-status-badge"
import { useI18n } from "@/i18n/i18n"
import { cn } from "@/lib/utils"

export function InfoBlock({
  title,
  children,
  className,
}: {
  title: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn("rounded-lg border border-border bg-muted/30 px-3 py-2.5", className)}>
      <h3 className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">{title}</h3>
      <div className="mt-1 text-sm leading-relaxed text-pretty text-foreground">{children}</div>
    </section>
  )
}

export function FactGrid({
  items,
  className,
}: {
  items: { label: React.ReactNode; value: React.ReactNode; subtle?: boolean }[]
  className?: string
}) {
  return (
    <dl className={cn("grid grid-cols-2 gap-2", className)}>
      {items.map((item, index) => (
        <div key={index} className="rounded-lg border border-border bg-card px-3 py-2">
          <dt className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
            {item.label}
          </dt>
          <dd
            className={cn(
              "mt-1 text-sm font-medium text-foreground",
              item.subtle && "font-normal text-muted-foreground"
            )}
          >
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function EntityChips({
  items,
  limit = 4,
  emptyLabel = "None",
  className,
}: {
  items: string[]
  limit?: number
  emptyLabel?: string
  className?: string
}) {
  const { t } = useI18n()
  const visible = items.slice(0, limit)
  const hidden = Math.max(0, items.length - visible.length)

  if (items.length === 0) {
    return <span className={cn("text-sm text-muted-foreground", className)}>{emptyLabel}</span>
  }

  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {visible.map((item) => (
        <span
          key={item}
          className="rounded-md border border-border bg-background px-2 py-1 font-mono text-2xs font-medium text-foreground"
        >
          {item}
        </span>
      ))}
      {hidden > 0 ? (
        <span className="rounded-md bg-muted px-2 py-1 text-2xs font-semibold text-muted-foreground">
          {t("common.more", { count: hidden })}
        </span>
      ) : null}
    </div>
  )
}

export function StatusSummary({
  label,
  score,
  status,
  statusLabel,
  confidence,
  className,
}: {
  label?: React.ReactNode
  score: React.ReactNode
  status: MineStatus
  statusLabel: React.ReactNode
  confidence?: number
  className?: string
}) {
  const { t } = useI18n()
  const displayLabel = label ?? t("common.score")
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-2 rounded-lg border border-border bg-card p-2 sm:grid-cols-3",
        className
      )}
    >
      <div className="rounded-md bg-muted/40 px-2.5 py-2">
        <div className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
          {displayLabel}
        </div>
        <div className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
          {score}
        </div>
      </div>
      <div className="rounded-md bg-muted/40 px-2.5 py-2">
        <div className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
          {t("common.status")}
        </div>
        <div className="mt-1">
          <MineStatusBadge status={status}>{statusLabel}</MineStatusBadge>
        </div>
      </div>
      {confidence != null ? (
        <div className="col-span-2 rounded-md bg-muted/40 px-2.5 py-2 sm:col-span-1">
          <div className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
            {t("common.confidence")}
          </div>
          <div className="mt-1">
            <ConfidenceLabel confidence={confidence} />
          </div>
        </div>
      ) : null}
    </div>
  )
}
