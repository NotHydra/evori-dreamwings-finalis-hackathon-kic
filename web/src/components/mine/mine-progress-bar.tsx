import { useId } from "react"

import { cn } from "@/lib/utils"

export type MineProgressTone = "success" | "warning" | "danger" | "neutral" | "info"

const FILL_VAR: Record<MineProgressTone, string> = {
  success: "var(--success)",
  warning: "var(--warning)",
  danger: "var(--destructive)",
  neutral: "var(--muted-foreground)",
  info: "var(--info)",
}

// Tick geometry, in CSS px. An SVG <pattern> tiles one rounded tick at this
// fixed pitch from x=0, so every tick lands on integer pixels and renders
// identically (uniform width, full-radius caps), while still filling any width.
const BAR = 3
const STEP = 8 // BAR + 5px gap
const RADIUS = BAR / 2 // full pill caps

export function MineProgressBar({
  value,
  tone,
  className,
}: {
  value: number
  tone: MineProgressTone
  className?: string
}) {
  const pct = Math.max(0, Math.min(100, value))
  const fill = FILL_VAR[tone]
  const uid = useId()
  const trackPattern = `mpb-track-${uid}`
  const fillPattern = `mpb-fill-${uid}`

  return (
    <svg
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("block h-5 w-full overflow-visible", className)}
    >
      <defs>
        <pattern
          id={trackPattern}
          patternUnits="userSpaceOnUse"
          width={STEP}
          height="100%"
        >
          <rect width={BAR} height="100%" rx={RADIUS} fill="var(--muted)" />
        </pattern>
        <pattern
          id={fillPattern}
          patternUnits="userSpaceOnUse"
          width={STEP}
          height="100%"
        >
          <rect width={BAR} height="100%" rx={RADIUS} fill={fill} />
        </pattern>
      </defs>

      {/* unlit track */}
      <rect width="100%" height="100%" fill={`url(#${trackPattern})`} />
      {/* lit portion */}
      <rect
        width={`${pct}%`}
        height="100%"
        fill={`url(#${fillPattern})`}
        style={{ filter: `drop-shadow(0 0 1.5px ${fill})` }}
      />
    </svg>
  )
}
