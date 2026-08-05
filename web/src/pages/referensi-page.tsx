import * as React from "react"

import { AliasDiff } from "@/components/mine/alias-diff"
import { DataTable } from "@/components/mine/data-table"
import { EmptyState } from "@/components/mine/empty-state"
import { Figure } from "@/components/mine/figure"
import { MineCardHeader } from "@/components/mine/mine-card-header"
import { MinePageHeader } from "@/components/mine/mine-page-header"
import { MineStatusBadge } from "@/components/mine/mine-status-badge"
import { CardSkeleton, QueryState } from "@/components/mine/query-state"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card } from "@/components/ui/card"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useI18n } from "@/i18n/i18n"
import {
  useAliases,
  useAvailability,
  useFuelPrices,
  useFuelRanges,
  useMonthlyPlans,
  useUnitProfiles,
  useUnitTypes,
} from "@/lib/api"
import { formatBcm, formatIdr, formatKm, formatLPerHr } from "@/lib/format"
import { Search, TriangleAlert } from "@/lib/icons"

type Section = "units" | "aliases" | "spo" | "plans" | "prices"

export function ReferensiPage() {
  const { t } = useI18n()
  const [section, setSection] = React.useState<Section>("units")

  return (
    <div className="flex flex-col gap-5">
      <MinePageHeader title={t("nav.referensi")} description={t("page.referensi.desc")} />

      <Tabs value={section} onValueChange={(value) => setSection(value as Section)}>
        <TabsList variant="line">
          <TabsTrigger value="units">{t("ref.units")}</TabsTrigger>
          <TabsTrigger value="aliases">{t("ref.aliases")}</TabsTrigger>
          <TabsTrigger value="spo">{t("ref.spo")}</TabsTrigger>
          <TabsTrigger value="plans">{t("ref.plans")}</TabsTrigger>
          <TabsTrigger value="prices">{t("ref.prices")}</TabsTrigger>
        </TabsList>
      </Tabs>

      {section === "units" ? <UnitTypes /> : null}
      {section === "aliases" ? <Aliases /> : null}
      {section === "spo" ? <SpoTables /> : null}
      {section === "plans" ? <Plans /> : null}
      {section === "prices" ? <Prices /> : null}
    </div>
  )
}

function SearchBox({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useI18n()
  return (
    <InputGroup className="max-w-xs">
      <InputGroupAddon>
        <Search className="size-4" />
      </InputGroupAddon>
      <InputGroupInput
        value={value}
        onChange={(event) => {
          onChange(event.target.value)
        }}
        placeholder={t("filter.search")}
      />
    </InputGroup>
  )
}

function UnitTypes() {
  const { t } = useI18n()
  const [query, setQuery] = React.useState("")
  const units = useUnitTypes()

  const rows = (units.data?.data ?? []).filter(
    (unit) =>
      unit.code.toLowerCase().includes(query.toLowerCase()) ||
      unit.displayName.toLowerCase().includes(query.toLowerCase())
  )

  return (
    <Card className="gap-0 p-0">
      <MineCardHeader title={t("ref.units")} description={t("ref.unitsDesc")} count={rows.length} />
      <div className="flex flex-col gap-3 p-4">
        <SearchBox value={query} onChange={setQuery} />
        <QueryState
          isPending={units.isPending}
          error={units.error}
          onRetry={() => void units.refetch()}
          skeleton={<CardSkeleton rows={5} />}
        >
          <DataTable
            rows={rows}
            getRowKey={(row) => row.id}
            pageSize={20}
            defaultSort={{ key: "code", direction: "asc" }}
            empty={<EmptyState title={t("table.noData")} />}
            columns={[
              {
                key: "code",
                header: t("ref.code"),
                sortValue: (row) => row.code,
                cell: (row) => <span className="font-mono text-xs font-medium">{row.code}</span>,
              },
              {
                key: "name",
                header: t("ref.displayName"),
                sortValue: (row) => row.displayName,
                cell: (row) => <span className="text-xs">{row.displayName}</span>,
              },
              {
                key: "activity",
                header: t("unit.activity"),
                sortValue: (row) => row.activity,
                cell: (row) => (
                  <span className="text-xs text-muted-foreground">
                    {t(`activity.${row.activity}`)}
                  </span>
                ),
              },
              {
                key: "class",
                header: t("ref.itemClass"),
                sortValue: (row) => row.itemClass,
                cell: (row) => (
                  <span className="text-xs text-muted-foreground">{row.itemClass}</span>
                ),
              },
              {
                key: "payload",
                header: t("ref.payload"),
                align: "right",
                sortValue: (row) => row.payloadBcm,
                cell: (row) =>
                  row.payloadBcm !== null ? (
                    <span className="font-mono text-xs tabular-nums">{row.payloadBcm} BCM</span>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  ),
              },
              {
                key: "flow",
                header: t("ref.flow"),
                align: "right",
                sortValue: (row) => row.flowM3PerHr,
                cell: (row) =>
                  row.flowM3PerHr !== null ? (
                    <span className="font-mono text-xs tabular-nums">{row.flowM3PerHr} m³/hr</span>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  ),
              },
            ]}
          />
        </QueryState>
      </div>
    </Card>
  )
}

function Aliases() {
  const { t } = useI18n()
  const aliases = useAliases()
  const profiles = useUnitProfiles()
  const units = useUnitTypes()

  const codeOf = new Map((units.data?.data ?? []).map((unit) => [unit.id, unit.code]))

  return (
    <div className="flex flex-col gap-4">
      <Card className="gap-0 p-0">
        <MineCardHeader
          title={t("ref.aliases")}
          description={t("ref.aliasesDesc")}
          count={aliases.data?.data.length}
        />
        <div className="flex flex-col gap-2 p-4">
          <QueryState
            isPending={aliases.isPending}
            error={aliases.error}
            onRetry={() => void aliases.refetch()}
            skeleton={<CardSkeleton rows={4} />}
          >
            {(aliases.data?.data ?? []).map((alias) => (
              <AliasDiff
                key={alias.id}
                raw={alias.rawName}
                normalized={alias.normalizedName}
                candidate={codeOf.get(alias.unitTypeId) ?? null}
                reason={alias.createdBy === null ? t("ref.aliasAuto") : t("ref.aliasManual")}
              />
            ))}
          </QueryState>
        </div>
      </Card>

      <Card className="gap-0 p-0">
        <MineCardHeader
          title={t("ref.profiles")}
          description={t("ref.profilesDesc")}
          count={profiles.data?.data.length}
        />
        <div className="p-4">
          <QueryState isPending={profiles.isPending} error={profiles.error}>
            <DataTable
              rows={profiles.data?.data ?? []}
              getRowKey={(row) => row.id}
              empty={<EmptyState title={t("table.noData")} />}
              columns={[
                {
                  key: "code",
                  header: t("ref.profileCode"),
                  sortValue: (row) => row.code,
                  cell: (row) => <span className="font-mono text-xs font-medium">{row.code}</span>,
                },
                {
                  key: "parent",
                  header: t("ref.parentType"),
                  cell: (row) => (
                    <span className="font-mono text-xs text-muted-foreground">
                      {codeOf.get(row.unitTypeId) ?? "-"}
                    </span>
                  ),
                },
                {
                  key: "pa",
                  header: "PA",
                  align: "right",
                  sortValue: (row) => row.pa,
                  cell: (row) => (
                    <span className="font-mono text-xs tabular-nums">{row.pa ?? "-"}</span>
                  ),
                },
                {
                  key: "ua",
                  header: "UA",
                  align: "right",
                  sortValue: (row) => row.ua,
                  cell: (row) => (
                    <span className="font-mono text-xs tabular-nums">{row.ua ?? "-"}</span>
                  ),
                },
                {
                  key: "flow",
                  header: t("ref.flow"),
                  align: "right",
                  sortValue: (row) => row.flowM3PerHr,
                  cell: (row) => (
                    <span className="font-mono text-xs tabular-nums">{row.flowM3PerHr ?? "-"}</span>
                  ),
                },
                {
                  key: "notes",
                  header: t("ref.notes"),
                  cell: (row) => (
                    <span className="text-2xs text-muted-foreground">{row.notes ?? "-"}</span>
                  ),
                },
              ]}
            />
          </QueryState>
        </div>
      </Card>
    </div>
  )
}

function SpoTables() {
  const { t, locale } = useI18n()
  const [query, setQuery] = React.useState("")
  const ranges = useFuelRanges()
  const availability = useAvailability()

  const rows = (ranges.data?.data ?? []).filter((range) =>
    range.unitTypeCode.toLowerCase().includes(query.toLowerCase())
  )
  const conflicted = rows.filter((range) => range.hasConflict)

  return (
    <div className="flex flex-col gap-4">
      {conflicted.length > 0 ? (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertTitle>{t("ref.conflictTitle")}</AlertTitle>
          <AlertDescription>{t("ref.conflictBody", { count: conflicted.length })}</AlertDescription>
        </Alert>
      ) : null}

      <Card className="gap-0 p-0">
        <MineCardHeader
          title={t("ref.fuelRanges")}
          description={t("ref.fuelRangesDesc")}
          count={rows.length}
        />
        <div className="flex flex-col gap-3 p-4">
          <SearchBox value={query} onChange={setQuery} />
          <QueryState
            isPending={ranges.isPending}
            error={ranges.error}
            onRetry={() => void ranges.refetch()}
            skeleton={<CardSkeleton rows={5} />}
          >
            <DataTable
              rows={rows}
              getRowKey={(row) => row.id}
              pageSize={20}
              defaultSort={{ key: "code", direction: "asc" }}
              empty={<EmptyState title={t("table.noData")} />}
              columns={[
                {
                  key: "code",
                  header: t("unit.type"),
                  sortValue: (row) => row.unitTypeCode,
                  cell: (row) => (
                    <span className="font-mono text-xs font-medium">{row.unitTypeCode}</span>
                  ),
                },
                {
                  key: "low",
                  header: "Low",
                  align: "right",
                  sortValue: (row) => row.lowLPerHr,
                  cell: (row) => (
                    <Figure value={row.lowLPerHr} format={formatLPerHr} emphasis="muted" />
                  ),
                },
                {
                  key: "mid",
                  header: t("ref.mid"),
                  align: "right",
                  sortValue: (row) => row.midLPerHr,
                  cell: (row) => <Figure value={row.midLPerHr} format={formatLPerHr} />,
                },
                {
                  key: "high",
                  header: "High",
                  align: "right",
                  sortValue: (row) => row.highLPerHr,
                  cell: (row) => (
                    <Figure value={row.highLPerHr} format={formatLPerHr} emphasis="muted" />
                  ),
                },
                {
                  key: "conflict",
                  header: t("common.status"),
                  sortValue: (row) => (row.hasConflict ? 1 : 0),
                  cell: (row) =>
                    row.hasConflict ? (
                      <MineStatusBadge status="watch">{t("ref.conflicted")}</MineStatusBadge>
                    ) : (
                      <MineStatusBadge status="normal" dot={false}>
                        {t("ref.settled")}
                      </MineStatusBadge>
                    ),
                },
                {
                  key: "note",
                  header: t("ref.sourceNote"),
                  cell: (row) => (
                    <span className="text-2xs text-muted-foreground">{row.sourceNote ?? "-"}</span>
                  ),
                },
              ]}
            />
          </QueryState>
        </div>
      </Card>

      <Card className="gap-0 p-0">
        <MineCardHeader title={t("ref.availability")} description={t("ref.availabilityDesc")} />
        <div className="p-4">
          <QueryState isPending={availability.isPending} error={availability.error}>
            <DataTable
              rows={availability.data?.data ?? []}
              getRowKey={(row) => row.id}
              columns={[
                {
                  key: "activity",
                  header: t("unit.activity"),
                  cell: (row) => (
                    <span className="text-xs font-medium">{t(`activity.${row.activity}`)}</span>
                  ),
                },
                {
                  key: "pa",
                  header: "PA",
                  align: "right",
                  cell: (row) => <span className="font-mono text-xs tabular-nums">{row.pa}</span>,
                },
                {
                  key: "ua",
                  header: "UA",
                  align: "right",
                  cell: (row) => <span className="font-mono text-xs tabular-nums">{row.ua}</span>,
                },
                {
                  key: "ewh",
                  header: t("ref.ewh"),
                  align: "right",
                  cell: (row) => (
                    <span className="font-mono text-xs tabular-nums">
                      {(row.pa * row.ua * 24 * 360).toLocaleString(locale, {
                        maximumFractionDigits: 2,
                      })}{" "}
                      hr/yr
                    </span>
                  ),
                },
                {
                  key: "from",
                  header: t("ref.effectiveFrom"),
                  cell: (row) => <span className="font-mono text-2xs">{row.effectiveFrom}</span>,
                },
              ]}
            />
          </QueryState>
        </div>
      </Card>
    </div>
  )
}

function Plans() {
  const { t } = useI18n()
  const plans = useMonthlyPlans()

  return (
    <Card className="gap-0 p-0">
      <MineCardHeader
        title={t("ref.plans")}
        description={t("ref.plansDesc")}
        count={plans.data?.data.length}
      />
      <div className="p-4">
        <QueryState
          isPending={plans.isPending}
          error={plans.error}
          onRetry={() => void plans.refetch()}
          skeleton={<CardSkeleton rows={4} />}
        >
          <DataTable
            rows={plans.data?.data ?? []}
            getRowKey={(row) => row.id}
            defaultSort={{ key: "period", direction: "desc" }}
            empty={<EmptyState title={t("table.noData")} />}
            columns={[
              {
                key: "contractor",
                header: t("fr.contractor"),
                sortValue: (row) => row.contractorName,
                cell: (row) => <span className="text-xs font-medium">{row.contractorName}</span>,
              },
              {
                key: "period",
                header: t("ref.period"),
                sortValue: (row) => row.year * 100 + row.month,
                cell: (row) => (
                  <span className="font-mono text-xs">
                    {row.year}-{String(row.month).padStart(2, "0")}
                  </span>
                ),
              },
              {
                key: "target",
                header: t("ref.obTarget"),
                align: "right",
                sortValue: (row) => row.obTargetBcm,
                cell: (row) => <Figure value={row.obTargetBcm} format={formatBcm} />,
              },
              {
                key: "distance",
                header: t("ref.haulDistance"),
                align: "right",
                sortValue: (row) => row.haulDistanceKm,
                cell: (row) => <Figure value={row.haulDistanceKm} format={formatKm} />,
              },
              {
                key: "units",
                header: t("ref.plannedUnits"),
                align: "right",
                sortValue: (row) => row.units.length,
                cell: (row) => (
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {row.units.reduce((sum, unit) => sum + unit.plannedQty, 0)}
                  </span>
                ),
              },
            ]}
          />
        </QueryState>
      </div>
    </Card>
  )
}

function Prices() {
  const { t } = useI18n()
  const prices = useFuelPrices()

  return (
    <Card className="gap-0 p-0">
      <MineCardHeader
        title={t("ref.prices")}
        description={t("ref.pricesDesc")}
        count={prices.data?.data.length}
      />
      <div className="p-4">
        <QueryState
          isPending={prices.isPending}
          error={prices.error}
          onRetry={() => void prices.refetch()}
          skeleton={<CardSkeleton rows={3} />}
        >
          <DataTable
            rows={prices.data?.data ?? []}
            getRowKey={(row) => row.id}
            empty={<EmptyState title={t("table.noData")} />}
            columns={[
              {
                key: "scope",
                header: t("ref.priceScope"),
                cell: (row) => (
                  <span className="text-xs">
                    {row.contractorId === null ? t("ref.allContractors") : row.contractorId}
                  </span>
                ),
              },
              {
                key: "price",
                header: t("ref.price"),
                align: "right",
                sortValue: (row) => row.priceIdrPerLiter,
                cell: (row) => (
                  <span className="font-mono text-xs tabular-nums">
                    <Figure value={row.priceIdrPerLiter} format={formatIdr} /> / L
                  </span>
                ),
              },
              {
                key: "from",
                header: t("ref.effectiveFrom"),
                sortValue: (row) => row.effectiveFrom,
                cell: (row) => <span className="font-mono text-2xs">{row.effectiveFrom}</span>,
              },
              {
                key: "note",
                header: t("ref.sourceNote"),
                cell: (row) => (
                  <span className="text-2xs text-muted-foreground">{row.sourceNote ?? "-"}</span>
                ),
              },
            ]}
          />
        </QueryState>
      </div>
    </Card>
  )
}
