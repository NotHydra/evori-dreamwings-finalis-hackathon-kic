import * as React from "react"

import { OutlierScatterChart } from "@/components/mine/charts/outlier-scatter-chart"
import { DataTable } from "@/components/mine/data-table"
import { Figure } from "@/components/mine/figure"
import { MineCardHeader } from "@/components/mine/mine-card-header"
import { MineMetricCard } from "@/components/mine/mine-metric-card"
import { MinePageHeader } from "@/components/mine/mine-page-header"
import { MineStatusBadge } from "@/components/mine/mine-status-badge"
import { ProvenanceBadge } from "@/components/mine/provenance-badge"
import { ProvenanceFooter } from "@/components/mine/provenance-footer"
import { MetricSkeleton, QueryState } from "@/components/mine/query-state"
import { Card } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useI18n } from "@/i18n/i18n"
import { type UnitTypeBreakdownItem, useBreakdown } from "@/lib/api"
import { ACTIVITIES, type Activity } from "@/lib/domain"
import {
  formatBcm,
  formatCompact,
  formatFr,
  formatHours,
  formatInt,
  formatLiters,
  formatLPerHr,
  formatPct,
} from "@/lib/format"
import type { Period } from "@/lib/period"

import { PeriodFilter } from "./shared/period-filter"

type ActivityFilter = Activity | "all"

export function AktivitasPage() {
  const { t, locale } = useI18n()
  const [period, setPeriod] = React.useState<Period>("month")
  const [activity, setActivity] = React.useState<ActivityFilter>("all")

  const query = useBreakdown({
    scope: { activity: activity === "all" ? null : activity },
    selection: { period },
  })
  const data = query.data?.data

  const units = React.useMemo(() => data?.byUnitType ?? [], [data])
  const outliers = units.filter((unit) => unit.flag !== null)

  const scatter = React.useMemo(
    () =>
      units
        .filter((unit) => unit.impliedLPerHr !== null && unit.spoMidLPerHr !== null)
        .map((unit) => ({
          label: unit.code,
          x: unit.spoMidLPerHr ?? 0,
          y: unit.impliedLPerHr ?? 0,
          outlier: unit.flag !== null,
        })),
    [units]
  )

  const band = React.useMemo(() => {
    const lows = units.map((u) => u.spoLowLPerHr).filter((v): v is number => v !== null)
    const highs = units.map((u) => u.spoHighLPerHr).filter((v): v is number => v !== null)
    if (lows.length === 0 || highs.length === 0) return null
    return { low: Math.min(...lows), high: Math.max(...highs) }
  }, [units])

  return (
    <div className="flex flex-col gap-5">
      <MinePageHeader title={t("nav.aktivitas")} description={t("page.aktivitas.desc")}>
        <PeriodFilter value={period} onChange={setPeriod} />
      </MinePageHeader>

      <Tabs value={activity} onValueChange={(value) => setActivity(value as ActivityFilter)}>
        <TabsList variant="line">
          <TabsTrigger value="all">{t("filter.allActivities")}</TabsTrigger>
          {ACTIVITIES.map((key) => (
            <TabsTrigger key={key} value={key}>
              {t(`activity.${key}`)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <QueryState
        isPending={query.isPending}
        error={query.error}
        onRetry={() => void query.refetch()}
        skeleton={<MetricSkeleton />}
      >
        {data ? (
          <div className="flex flex-col gap-5">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {data.byActivity.map((item) => (
                <MineMetricCard
                  key={item.activity}
                  label={t(`activity.${item.activity}`)}
                  value={<Figure value={item.frActual} format={formatFr} emphasis="strong" />}
                  meta={`${t("fr.share")} ${formatPct(item.sharePct, locale)}`}
                  delta={
                    item.frBaseline != null && item.frActual != null
                      ? {
                          value: formatPct((item.frActual / item.frBaseline - 1) * 100, locale, {
                            signed: true,
                          }),
                          direction: item.frActual > item.frBaseline ? "up" : "down",
                        }
                      : undefined
                  }
                  iconTone={
                    item.activity === "supporting" || item.activity === "dewatering"
                      ? "warning"
                      : "neutral"
                  }
                >
                  <ProvenanceBadge kind="measured" />
                </MineMetricCard>
              ))}
            </div>

            {scatter.length > 0 ? (
              <Card className="gap-0 p-0">
                <MineCardHeader
                  title={t("unit.outliers")}
                  description={t("unit.outliersDesc")}
                  count={outliers.length}
                />
                <div className="p-4">
                  <OutlierScatterChart
                    data={scatter}
                    xLabel={t("unit.spoRange")}
                    yLabel={t("unit.impliedFc")}
                    band={band}
                    formatX={(value) => formatLPerHr(value, locale)}
                    formatY={(value) => formatLPerHr(value, locale)}
                  />
                </div>
              </Card>
            ) : null}

            <Card className="gap-0 p-0">
              <MineCardHeader title={t("unit.type")} count={units.length} />
              <div className="p-4">
                <UnitTable rows={units} />
              </div>
            </Card>

            <ProvenanceFooter provenance={query.data?.meta.provenance} />
          </div>
        ) : null}
      </QueryState>
    </div>
  )
}

function UnitTable({ rows }: { rows: UnitTypeBreakdownItem[] }) {
  const { t, locale } = useI18n()

  return (
    <DataTable
      rows={rows}
      getRowKey={(row) => row.unitTypeId}
      pageSize={20}
      defaultSort={{ key: "fuel", direction: "desc" }}
      columns={[
        {
          key: "code",
          header: t("unit.type"),
          sortValue: (row) => row.code,
          cell: (row) => <span className="font-mono text-xs font-medium">{row.code}</span>,
        },
        {
          key: "activity",
          header: t("unit.activity"),
          sortValue: (row) => row.activity,
          cell: (row) => (
            <span className="text-xs text-muted-foreground">{t(`activity.${row.activity}`)}</span>
          ),
        },
        {
          key: "qty",
          header: t("unit.qty"),
          align: "right",
          sortValue: (row) => row.qtyUnits,
          cell: (row) => <Figure value={row.qtyUnits} format={formatInt} emphasis="muted" />,
        },
        {
          key: "hours",
          header: t("unit.hours"),
          align: "right",
          sortValue: (row) => row.operatingHours,
          cell: (row) => (
            <Figure value={row.operatingHours} format={formatHours} emphasis="muted" />
          ),
        },
        {
          key: "fuel",
          header: t("fr.fuelConsumed"),
          align: "right",
          sortValue: (row) => row.fuelLiters,
          cell: (row) => <Figure value={row.fuelLiters} format={formatLiters} />,
        },
        {
          key: "production",
          header: t("fr.production"),
          align: "right",
          sortValue: (row) => row.productionBcm,
          cell: (row) =>
            row.productionBcm > 0 ? (
              <Figure value={row.productionBcm} format={formatBcm} emphasis="muted" />
            ) : (
              <span className="text-2xs text-muted-foreground">{t("fr.nonProducing")}</span>
            ),
        },
        {
          key: "implied",
          header: t("unit.impliedFc"),
          align: "right",
          sortValue: (row) => row.impliedLPerHr,
          cell: (row) => (
            <Figure value={row.impliedLPerHr} format={formatLPerHr} reason={t("unit.noSpo")} />
          ),
        },
        {
          key: "spo",
          header: t("unit.spoRange"),
          align: "right",
          sortValue: (row) => row.spoMidLPerHr,
          cell: (row) =>
            row.spoLowLPerHr === null || row.spoHighLPerHr === null ? (
              <span className="text-2xs text-muted-foreground">{t("unit.noSpo")}</span>
            ) : (
              <span className="font-mono text-2xs text-muted-foreground tabular-nums">
                {formatCompact(row.spoLowLPerHr, locale)}-{formatCompact(row.spoHighLPerHr, locale)}
              </span>
            ),
        },
        {
          key: "flag",
          header: t("common.status"),
          sortValue: (row) => row.flag ?? "",
          cell: (row) =>
            row.flag === "FC_ABOVE_HIGH" ? (
              <MineStatusBadge status="critical">{t("unit.aboveHigh")}</MineStatusBadge>
            ) : row.flag === "FC_BELOW_LOW" ? (
              <MineStatusBadge status="watch">{t("unit.belowLow")}</MineStatusBadge>
            ) : (
              <MineStatusBadge status="normal" dot={false}>
                {t("unit.withinRange")}
              </MineStatusBadge>
            ),
        },
      ]}
    />
  )
}
