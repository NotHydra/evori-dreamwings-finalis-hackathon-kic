import * as React from "react"

import { cn } from "@/lib/utils"

export type IconTone = "neutral" | "success" | "warning" | "danger" | "info"
export type IconTileSize = "xs" | "sm" | "md"

const TONE: Record<IconTone, string> = {
  neutral:
    "border-border bg-linear-to-b from-accent to-accent/40 text-accent-foreground shadow-foreground/10 inset-shadow-white/70 dark:to-accent/70 dark:inset-shadow-white/10",
  success:
    "border-success-border bg-linear-to-b from-success-subtle to-success/20 text-success-foreground shadow-success/30 inset-shadow-white/70 dark:inset-shadow-white/10",
  warning:
    "border-warning-border bg-linear-to-b from-warning-subtle to-warning/20 text-warning-foreground shadow-warning/30 inset-shadow-white/70 dark:inset-shadow-white/10",
  danger:
    "border-destructive-border bg-linear-to-b from-destructive-subtle to-destructive/20 text-destructive-text shadow-destructive/30 inset-shadow-white/70 dark:inset-shadow-white/10",
  info: "border-info-border bg-linear-to-b from-info-subtle to-info/20 text-info-foreground shadow-info/30 inset-shadow-white/70 dark:inset-shadow-white/10",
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
        "flex shrink-0 items-center justify-center border shadow-sm inset-shadow-2xs transition-[background-color,border-color,color,box-shadow]",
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
