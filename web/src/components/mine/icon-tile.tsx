import * as React from "react"

import { cn } from "@/lib/utils"

export type IconTone = "neutral" | "success" | "warning" | "danger" | "info"
export type IconTileSize = "xs" | "sm" | "md"

/**
 * Global card icon tile. The shared chrome for every tinted icon chip across the
 * cards: a tone-colored border, a vertical light→dark gradient of the tone shape
 * color, a soft white inner highlight (the "inner shadow" detailing), and a thin
 * state-colored drop shadow. Kept subtle to stay within the industrial / calm
 * surface palette: swap a call site's hand-rolled `<span>` for `<IconTile>`.
 *
 * Tweak the look in one place via the `TONE` / `SIZE` maps below.
 */
const TONE: Record<IconTone, string> = {
  neutral:
    "border-border bg-linear-to-b from-accent to-accent/40 text-accent-foreground shadow-foreground/10 inset-shadow-white/70 dark:to-accent/70 dark:inset-shadow-white/10",
  success:
    "border-success/25 bg-linear-to-b from-success-subtle to-success/20 text-success-foreground shadow-success/30 inset-shadow-white/70 dark:inset-shadow-white/10",
  warning:
    "border-warning/30 bg-linear-to-b from-warning-subtle to-warning/25 text-warning-foreground shadow-warning/30 inset-shadow-white/70 dark:inset-shadow-white/10",
  danger:
    "border-destructive/25 bg-linear-to-b from-destructive-subtle to-destructive/20 text-destructive-text shadow-destructive/30 inset-shadow-white/70 dark:inset-shadow-white/10",
  info:
    "border-info/25 bg-linear-to-b from-info-subtle to-info/20 text-info-foreground shadow-info/30 inset-shadow-white/70 dark:inset-shadow-white/10",
}

const SIZE: Record<IconTileSize, string> = {
  xs: "size-6 rounded-md [&>svg]:size-3.5",
  sm: "size-8 rounded-lg [&>svg]:size-4",
  md: "size-9 rounded-xl [&>svg]:size-4.5",
}

export function IconTile({
  tone = "neutral",
  size = "md",
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & {
  tone?: IconTone
  size?: IconTileSize
}) {
  return (
    <span
      data-slot="icon-tile"
      className={cn(
        "flex shrink-0 items-center justify-center border shadow-sm inset-shadow-2xs",
        SIZE[size],
        TONE[tone],
        className
      )}
      {...props}
    >
      {children}
    </span>
  )
}
