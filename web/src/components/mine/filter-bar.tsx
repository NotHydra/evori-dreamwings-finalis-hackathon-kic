import * as React from "react"

import { MineSegmentedControl } from "@/components/mine/segmented-control"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useI18n } from "@/i18n/i18n"
import { Search } from "@/lib/icons"
import type { Period } from "@/lib/period"
import { cn } from "@/lib/utils"

export interface FilterTab {
  key: string
  label: string
  count?: number
}

export function MineFilterBar({
  tabs,
  activeTab,
  onTabChange,
  query,
  onQueryChange,
  searchPlaceholder,
  period,
  onPeriodChange,
  sort,
  sortOptions,
  onSortChange,
  right,
  className,
}: {
  tabs?: FilterTab[]
  activeTab?: string
  onTabChange?: (key: string) => void
  query: string
  onQueryChange: (q: string) => void
  searchPlaceholder?: string
  period?: Period
  onPeriodChange?: (p: Period) => void
  sort?: string
  sortOptions?: { value: string; label: string }[]
  onSortChange?: (s: string) => void
  right?: React.ReactNode
  className?: string
}) {
  const { t } = useI18n()

  const periodItems = React.useMemo(
    () => [
      { value: "all", label: t("filter.allTime") },
      { value: "shift", label: t("filter.thisShift") },
      { value: "today", label: t("filter.today") },
      { value: "7d", label: t("filter.last7d") },
    ],
    [t]
  )

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {tabs && tabs.length > 0 ? (
        <MineSegmentedControl
          value={activeTab ?? tabs[0].key}
          onValueChange={(value) => onTabChange?.(value)}
          options={tabs.map((tab) => ({ value: tab.key, label: tab.label, count: tab.count }))}
        />
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <InputGroup className="min-w-0 flex-1 sm:max-w-xs">
          <InputGroupAddon>
            <Search className="size-4" />
          </InputGroupAddon>
          <InputGroupInput
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={searchPlaceholder ?? t("filter.search")}
          />
        </InputGroup>

        {onPeriodChange ? (
          <Select
            items={periodItems}
            value={period ?? "all"}
            onValueChange={(v) => onPeriodChange(v as Period)}
          >
            <SelectTrigger size="sm" aria-label={t("filter.period")} className="min-w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {periodItems.map((p) => (
                  <SelectItem key={p.value} value={p.value}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        ) : null}

        {onSortChange && sortOptions ? (
          <Select items={sortOptions} value={sort} onValueChange={(v) => onSortChange(v as string)}>
            <SelectTrigger size="sm" aria-label={t("filter.sort")} className="min-w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {sortOptions.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        ) : null}

        {right ? <div className="ml-auto flex items-center gap-2">{right}</div> : null}
      </div>
    </div>
  )
}
