import type { MineStatus } from "@/components/mine/mine-status-badge"
import type { TranslationKey } from "@/i18n/translations"
import type { BatchStatus, ReviewStatus, Severity } from "@/lib/domain"

// The badge collapses distinct domain states onto five visuals, so the label must
// carry the precise term. Colour is a summary, never the whole message.
export interface StatusBadge {
  status: MineStatus
  labelKey: TranslationKey
}

const BATCH: Record<BatchStatus, StatusBadge> = {
  uploaded: { status: "draft", labelKey: "batch.uploaded" },
  parsing: { status: "draft", labelKey: "batch.parsing" },
  validating: { status: "draft", labelKey: "batch.validating" },
  needs_review: { status: "watch", labelKey: "batch.needsReview" },
  accepted: { status: "normal", labelKey: "batch.accepted" },
  rejected: { status: "critical", labelKey: "batch.rejected" },
  superseded: { status: "draft", labelKey: "batch.superseded" },
}

const REVIEW: Record<ReviewStatus, StatusBadge> = {
  pending: { status: "watch", labelKey: "review.pending" },
  resolved: { status: "normal", labelKey: "review.resolved" },
  dismissed: { status: "draft", labelKey: "review.dismissed" },
}

const SEVERITY: Record<Severity, StatusBadge> = {
  info: { status: "normal", labelKey: "severity.info" },
  warning: { status: "watch", labelKey: "severity.warning" },
  critical: { status: "critical", labelKey: "severity.critical" },
}

export function batchStatusBadge(status: BatchStatus): StatusBadge {
  return BATCH[status]
}

export function reviewStatusBadge(status: ReviewStatus): StatusBadge {
  return REVIEW[status]
}

export function severityBadge(severity: Severity): StatusBadge {
  return SEVERITY[severity]
}

export interface DeviationThresholds {
  /** Relative deviation above baseline still counted as on-target. */
  tolerance: number
  /** Relative deviation above baseline that raises an alert. */
  alert: number
}

export const DEFAULT_DEVIATION_THRESHOLDS: DeviationThresholds = { tolerance: 0.05, alert: 0.15 }

/**
 * Fuel Ratio against its baseline. Returns null when either side is missing, so callers
 * render the empty marker instead of implying a healthy state they cannot prove.
 */
export function frDeviationBadge(
  actual: number | null | undefined,
  baseline: number | null | undefined,
  thresholds: DeviationThresholds = DEFAULT_DEVIATION_THRESHOLDS
): StatusBadge | null {
  if (typeof actual !== "number" || !Number.isFinite(actual)) return null
  if (typeof baseline !== "number" || !Number.isFinite(baseline) || baseline <= 0) return null

  const deviation = (actual - baseline) / baseline
  if (deviation <= thresholds.tolerance) return { status: "normal", labelKey: "fr.withinBaseline" }
  if (deviation <= thresholds.alert) return { status: "watch", labelKey: "fr.aboveBaseline" }
  return { status: "critical", labelKey: "fr.aboveAlert" }
}
