import * as React from "react"

import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { cn } from "@/lib/utils"

export function EmptyState({
  icon,
  title,
  hint,
  action,
  className,
}: {
  icon?: React.ReactNode
  title: string
  hint?: string
  action?: React.ReactNode
  className?: string
}) {
  return (
    <Empty className={cn("gap-1.5 px-6 py-10", className)}>
      <EmptyHeader>
        {icon ? (
          <EmptyMedia className="text-muted-foreground/50 [&>svg]:size-7" aria-hidden>
            {icon}
          </EmptyMedia>
        ) : null}
        <EmptyTitle className="text-foreground">{title}</EmptyTitle>
        {hint ? <EmptyDescription className="max-w-sm text-xs">{hint}</EmptyDescription> : null}
      </EmptyHeader>
      {action ? <EmptyContent className="pt-2">{action}</EmptyContent> : null}
    </Empty>
  )
}
