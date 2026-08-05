import * as React from "react"

import { cn } from "@/lib/utils"

export type IconTone = "neutral" | "success" | "warning" | "danger" | "info"
export type IconTileSize = "xs" | "sm" | "md"

const TONE: Record<IconTone, string> = {
  neutral: "border-border bg-card text-muted-foreground",
  success: "border-success/25 bg-success-subtle text-success-foreground",
  warning: "border-warning/30 bg-warning-subtle text-warning-foreground",
  danger: "border-destructive/25 bg-destructive-subtle text-destructive-text",
  info: "border-info/25 bg-info-subtle text-info-foreground",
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
        "flex shrink-0 items-center justify-center border shadow-xs transition-[background-color,border-color,color,box-shadow]",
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
