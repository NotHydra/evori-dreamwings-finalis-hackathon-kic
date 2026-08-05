import { MineStatusBadge, type MineStatus } from "@/components/mine/mine-status-badge"
import { useI18n } from "@/i18n/i18n"
import { cn } from "@/lib/utils"

/** Bucket a 0..1 confidence into the shared status vocabulary. Kept next to the
 *  component so the thresholds live in exactly one place. */
function confidenceTier(confidence: number): { key: "high" | "medium" | "low"; mine: MineStatus } {
  if (confidence >= 0.8) return { key: "high", mine: "normal" }
  if (confidence >= 0.5) return { key: "medium", mine: "watch" }
  return { key: "low", mine: "critical" }
}

const TIER_LABEL = {
  high: "confidence.high",
  medium: "confidence.medium",
  low: "confidence.low",
} as const

/** Confidence as a tier badge plus a percentage. */
export function ConfidenceLabel({
  confidence,
  className,
}: {
  confidence: number
  className?: string
}) {
  const { t } = useI18n()
  const tier = confidenceTier(confidence)
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <MineStatusBadge status={tier.mine} dot={false}>
        {t(TIER_LABEL[tier.key])}
      </MineStatusBadge>
      <span className="font-mono text-xs text-muted-foreground tabular-nums">
        {Math.round(confidence * 100)}%
      </span>
    </span>
  )
}
