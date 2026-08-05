import { cn } from "@/lib/utils"

export interface BarSegment {
  label: string
  value: number
  /** Tailwind bg utility, e.g. "bg-success". */
  color: string
}

/** Compact stacked proportion bar + inline legend (counts). Fills KPI cards that
 *  would otherwise have an empty lower half, while staying informative. */
export function SegmentBar({ segments, className }: { segments: BarSegment[]; className?: string }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1
  return (
    <div className={cn("flex w-full flex-col gap-1.5", className)}>
      <div className="flex h-2 w-full gap-px overflow-hidden rounded-full bg-muted">
        {segments.map((s) =>
          s.value > 0 ? (
            <div
              key={s.label}
              className={cn("h-full first:rounded-l-full last:rounded-r-full", s.color)}
              style={{ width: `${(s.value / total) * 100}%` }}
            />
          ) : null
        )}
      </div>
      <div className="flex flex-wrap gap-x-2.5 gap-y-0.5">
        {segments.map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1 text-2xs text-muted-foreground">
            <span className={cn("size-1.5 rounded-full", s.color)} aria-hidden />
            {s.label}
            <span className="font-mono font-medium text-foreground">{s.value}</span>
          </span>
        ))}
      </div>
    </div>
  )
}
