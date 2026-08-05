import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useI18n } from "@/i18n/i18n"
import { EMPTY_VALUE, type Locale } from "@/lib/format"
import { cn } from "@/lib/utils"

type Formatter = (value: number | null | undefined, locale: Locale) => string

/**
 * Renders one engine-computed figure. A value that could not be computed shows the empty
 * marker with its reason on hover, and never a zero that would read as a measurement.
 */
export function Figure({
  value,
  format,
  reason,
  className,
  emphasis = "normal",
}: {
  value: number | null | undefined
  format: Formatter
  /** Why the figure is absent. Shown on hover when value is null. */
  reason?: string
  className?: string
  emphasis?: "normal" | "strong" | "muted"
}) {
  const { locale } = useI18n()
  const text = format(value, locale)
  const isEmpty = text === EMPTY_VALUE

  const body = (
    <span
      className={cn(
        "font-mono tabular-nums",
        emphasis === "strong" && "font-bold",
        emphasis === "muted" && "text-muted-foreground",
        isEmpty && "text-muted-foreground",
        className
      )}
    >
      {text}
    </span>
  )

  if (!isEmpty || !reason) return body

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span className={cn("cursor-help underline decoration-dotted underline-offset-4")} />
        }
      >
        {body}
      </TooltipTrigger>
      <TooltipContent>{reason}</TooltipContent>
    </Tooltip>
  )
}
