import * as React from "react"

import { cn } from "@/lib/utils"

/** Keyboard hint. Renders a styled <kbd> for shortcuts (⌘K, Shift A, Esc). */
function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-border bg-muted px-1.5 font-mono text-2xs font-medium text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

export { Kbd }
