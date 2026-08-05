import * as React from "react"

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { cn } from "@/lib/utils"

/** The one row-to-detail convention. Screens pass content; the chrome stays identical. */
export function DetailSheet({
  open,
  onOpenChange,
  title,
  description,
  badges,
  footer,
  children,
  className,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: React.ReactNode
  description?: React.ReactNode
  badges?: React.ReactNode
  footer?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className={cn("w-full sm:max-w-xl", className)}>
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          {description ? <SheetDescription>{description}</SheetDescription> : null}
          {badges ? <div className="flex flex-wrap items-center gap-1.5 pt-1">{badges}</div> : null}
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-4 pb-4">
          <div className="flex flex-col gap-4">{children}</div>
        </div>
        {footer ? <SheetFooter>{footer}</SheetFooter> : null}
      </SheetContent>
    </Sheet>
  )
}
