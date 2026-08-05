import * as React from "react"
import { Search } from "@/lib/icons"

import { Input } from "@/components/ui/input"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useI18n } from "@/i18n/i18n"
import { cn } from "@/lib/utils"
import type { Period } from "@/lib/period"

export interface FilterTab {
  key: string
  label: string
  count?: number
}

/**
 * Shared filter bar for list views: status tabs (with counts), free-text search,
 * an optional date/period select, an optional sort select, and a right slot.
 * Generalises the pattern that previously lived inline in `trucks-view`.
 */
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
        <Tabs value={activeTab} onValueChange={(v) => onTabChange?.(v as string)}>
          <TabsList variant="line">
            {tabs.map((tab) => (
              <TabsTrigger
                key={tab.key}
                value={tab.key}
                className="data-active:text-signal after:bg-signal after:shadow-[0_0_7px_color-mix(in_oklch,var(--signal),transparent_25%)]"
              >
                {tab.label}
                {tab.count != null ? (
                  <span className="ml-1.5 rounded bg-muted px-1.5 font-mono text-2xs font-semibold text-muted-foreground tabular-nums">
                    {tab.count}
                  </span>
                ) : null}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={searchPlaceholder ?? t("filter.search")}
            className="pl-8"
          />
        </div>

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
