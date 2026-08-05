import type { ReactNode } from "react"

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"

export interface SegmentedOption<T extends string> {
  value: T
  label: ReactNode
  icon?: ReactNode
  count?: number
  disabled?: boolean
}

export function MineSegmentedControl<T extends string>({
  value,
  onValueChange,
  options,
  ariaLabel,
  size = "sm",
  className,
}: {
  value: T
  onValueChange: (value: T) => void
  options: SegmentedOption<T>[]
  ariaLabel?: string
  size?: "sm" | "default" | "lg"
  className?: string
}) {
  return (
    <div className={cn("max-w-full overflow-x-auto", className)}>
      <ToggleGroup
        value={[value]}
        onValueChange={(values) => {
          const next = values[0]
          if (next) onValueChange(next as T)
        }}
        multiple={false}
        variant="outline"
        size={size}
        spacing={0}
        aria-label={ariaLabel}
        className="min-w-max bg-muted p-[3px]"
      >
        {options.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            className="gap-1.5 rounded-md border border-transparent text-muted-foreground shadow-none transition-all hover:text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 aria-pressed:border-border aria-pressed:bg-background aria-pressed:font-semibold aria-pressed:text-foreground aria-pressed:shadow-sm data-[pressed]:border-border data-[pressed]:bg-background data-[pressed]:font-semibold data-[pressed]:text-foreground data-[pressed]:shadow-sm data-[state=on]:border-border data-[state=on]:bg-background data-[state=on]:font-semibold data-[state=on]:text-foreground data-[state=on]:shadow-sm"
          >
            {option.icon}
            {option.label}
            {option.count != null ? (
              <span className="rounded bg-muted px-1.5 font-mono text-2xs font-semibold text-muted-foreground tabular-nums">
                {option.count}
              </span>
            ) : null}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}
