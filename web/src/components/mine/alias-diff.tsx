import { ConfidenceLabel } from "@/components/mine/confidence-label"
import { useI18n } from "@/i18n/i18n"
import { ArrowRight } from "@/lib/icons"
import { cn } from "@/lib/utils"

/**
 * Pairs the raw contractor spelling against a canonical candidate. Differing characters are
 * marked, because the whole point of the queue is that the eye misses a single hyphen.
 */
export function AliasDiff({
  raw,
  normalized,
  candidate,
  score,
  reason,
  className,
}: {
  raw: string
  normalized: string
  candidate: string | null
  score?: number
  reason?: string
  className?: string
}) {
  const { t } = useI18n()

  return (
    <div className={cn("flex flex-col gap-2 rounded-lg border border-border p-3", className)}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
            {t("review.rawName")}
          </span>
          <MarkedCode value={raw} against={candidate} />
        </div>

        <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />

        <div className="flex flex-col gap-0.5">
          <span className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
            {t("review.candidate")}
          </span>
          {candidate ? (
            <MarkedCode value={candidate} against={raw} />
          ) : (
            <span className="font-mono text-sm text-muted-foreground">
              {t("review.noCandidate")}
            </span>
          )}
        </div>

        {score !== undefined ? (
          <div className="ml-auto">
            <ConfidenceLabel confidence={score} />
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-0.5 text-2xs text-muted-foreground">
        <span>
          {t("review.normalizedTo")} <span className="font-mono">{normalized}</span>
        </span>
        {reason ? <span>{reason}</span> : null}
      </div>
    </div>
  )
}

/** Renders whitespace visibly: a trailing space is one of the real planted hazards. */
function MarkedCode({ value, against }: { value: string; against: string | null }) {
  const other = against ?? ""

  return (
    <span className="font-mono text-sm">
      {[...value].map((char, index) => {
        const matches = other[index] === char
        const isSpace = char === " "
        return (
          <span
            key={`${char}-${String(index)}`}
            className={cn(
              !matches && "rounded-sm bg-warning-subtle px-px text-warning-foreground",
              isSpace && "bg-warning-subtle"
            )}
          >
            {isSpace ? "·" : char}
          </span>
        )
      })}
    </span>
  )
}
