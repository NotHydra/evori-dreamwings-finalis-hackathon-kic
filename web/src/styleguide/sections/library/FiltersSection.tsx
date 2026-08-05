import * as React from "react"

import { type FilterTab, MineFilterBar } from "@/components/mine/filter-bar"
import type { Period } from "@/lib/period"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, type PropSpec } from "../../primitives"
import { DocSection } from "../doc-section"

const PROPS: PropSpec[] = [
  { name: "tabs", type: "FilterTab[]" },
  { name: "activeTab", type: "string" },
  { name: "onTabChange", type: "(key: string) => void" },
  { name: "query", type: "string" },
  { name: "onQueryChange", type: "(q: string) => void" },
  { name: "period", type: '"all" | "shift" | "today" | "7d"' },
  { name: "sortOptions", type: "{ value: string; label: string }[]" },
  { name: "right", type: "ReactNode" },
]

const TABS: FilterTab[] = [
  { key: "all", label: "Semua", count: 4 },
  { key: "loading", label: "Loading", count: 1 },
  { key: "hauling", label: "Hauling", count: 1 },
  { key: "dewatering", label: "Dewatering", count: 1 },
]

const SORT_OPTIONS = [
  { value: "ratio", label: "Fuel ratio" },
  { value: "unit", label: "Jumlah unit" },
]

export function FiltersSection() {
  const { entries } = useCopy().sections["content-filters"]
  const labels = useEntryLabels()
  const [tab, setTab] = React.useState("all")
  const [query, setQuery] = React.useState("")
  const [period, setPeriod] = React.useState<Period>("all")
  const [sort, setSort] = React.useState("ratio")

  return (
    <DocSection id="content-filters" group="content">
      <ComponentEntry
        name="MineFilterBar"
        purpose={entries.FilterBar}
        importPath="@/components/mine/filter-bar"
        props={PROPS}
        labels={labels}
      >
        <MineFilterBar
          className="w-full"
          tabs={TABS}
          activeTab={tab}
          onTabChange={setTab}
          query={query}
          onQueryChange={setQuery}
          searchPlaceholder="Cari unit type"
          period={period}
          onPeriodChange={setPeriod}
          sort={sort}
          sortOptions={SORT_OPTIONS}
          onSortChange={setSort}
        />
      </ComponentEntry>
    </DocSection>
  )
}
