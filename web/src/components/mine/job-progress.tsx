import { MineProgressBar } from "@/components/mine/mine-progress-bar"
import { MineStatusBadge } from "@/components/mine/mine-status-badge"
import { useI18n } from "@/i18n/i18n"
import type { BatchStatus } from "@/lib/domain"
import { batchStatusBadge } from "@/lib/domain-status"
import { cn } from "@/lib/utils"

/**
 * A batch in flight or finished: how much landed, how much was quarantined. Rejected rows are
 * always shown, because a row that was not counted must never be invisible.
 */
export function JobProgress({
  status,
  total,
  accepted,
  rejected,
  className,
}: {
  status: BatchStatus
  total: number
  accepted: number
  rejected: number
  className?: string
}) {
  const { t, formatNumber } = useI18n()
  const badge = batchStatusBadge(status)
  const processed = accepted + rejected
  const pct = total > 0 ? Math.round((processed / total) * 100) : 0

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-center justify-between gap-2">
        <MineStatusBadge status={badge.status}>{t(badge.labelKey)}</MineStatusBadge>
        <span className="font-mono text-2xs text-muted-foreground tabular-nums">
          {formatNumber(processed)} / {formatNumber(total)}
        </span>
      </div>

      <MineProgressBar value={pct} tone={rejected > 0 ? "warning" : "success"} />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-2xs">
        <span className="text-success-foreground">
          {t("ingest.accepted")}{" "}
          <span className="font-mono font-semibold tabular-nums">{formatNumber(accepted)}</span>
        </span>
        <span className={rejected > 0 ? "text-destructive" : "text-muted-foreground"}>
          {t("ingest.quarantined")}{" "}
          <span className="font-mono font-semibold tabular-nums">{formatNumber(rejected)}</span>
        </span>
      </div>
    </div>
  )
}
