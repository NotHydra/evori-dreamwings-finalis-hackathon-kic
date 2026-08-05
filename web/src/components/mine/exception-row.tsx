import { MineStatusBadge } from "@/components/mine/mine-status-badge"
import { useI18n } from "@/i18n/i18n"
import type { IngestException } from "@/lib/api"
import { severityBadge } from "@/lib/domain-status"

/** One finding, showing its code, the offending field, and the raw value verbatim. */
export function ExceptionRow({ exception }: { exception: IngestException }) {
  const { t } = useI18n()
  const badge = severityBadge(exception.severity)

  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-border p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <MineStatusBadge status={badge.status}>{t(badge.labelKey)}</MineStatusBadge>
        <span className="font-mono text-2xs font-semibold">{exception.code}</span>
        {exception.rowNumber !== null ? (
          <span className="font-mono text-2xs text-muted-foreground">
            {t("exception.row")} {exception.rowNumber}
          </span>
        ) : null}
      </div>
      <p className="text-xs">{exception.message}</p>
      {exception.field !== null || exception.rawValue !== null ? (
        <p className="font-mono text-2xs text-muted-foreground">
          {exception.field}
          {exception.rawValue !== null ? `: ${exception.rawValue}` : ""}
        </p>
      ) : null}
    </div>
  )
}
