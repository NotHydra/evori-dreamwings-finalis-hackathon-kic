import * as React from "react"

import { ActivityStackChart } from "@/components/mine/charts/activity-stack-chart"
import { ComparisonBarChart } from "@/components/mine/charts/comparison-bar-chart"
import { FrTrendChart, type FrTrendPoint } from "@/components/mine/charts/fr-trend-chart"
import { DataTable } from "@/components/mine/data-table"
import { Figure } from "@/components/mine/figure"
import { MineCardHeader } from "@/components/mine/mine-card-header"
import { MineMetricCard } from "@/components/mine/mine-metric-card"
import { MinePageHeader } from "@/components/mine/mine-page-header"
import { MineStatusBadge } from "@/components/mine/mine-status-badge"
import { ProvenanceBadge } from "@/components/mine/provenance-badge"
import { ProvenanceFooter } from "@/components/mine/provenance-footer"
import { MetricSkeleton, QueryState } from "@/components/mine/query-state"
import { SegmentBar } from "@/components/mine/segment-bar"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card } from "@/components/ui/card"
import { useI18n } from "@/i18n/i18n"
import { type ContractorRank, useDashboardSummary } from "@/lib/api"
import { frDeviationBadge } from "@/lib/domain-status"
import {
  formatCompact,
  formatCompactBcm,
  formatCompactCo2e,
  formatCompactIdr,
  formatCompactLiters,
  formatFr,
  formatLiters,
  formatPct,
} from "@/lib/format"
import { CircleAlert, Droplets, Fuel, Mountain, TriangleAlert } from "@/lib/icons"
import type { Period } from "@/lib/period"

import { PeriodFilter } from "./shared/period-filter"

const ACTIVITY_COLOR = {
  loading: "bg-chart-2",
  hauling: "bg-chart-1",
  supporting: "bg-chart-4",
  dewatering: "bg-chart-5",
} as const

export function DashboardPage() {
  const { t, locale } = useI18n()
  const [period, setPeriod] = React.useState<Period>("month")
  const query = useDashboardSummary({ scope: {}, selection: { period } })
  const summary = query.data?.data

  const trend = React.useMemo<FrTrendPoint[]>(
    () =>
      (summary?.trend ?? []).map((point) => ({
        t: point.t.slice(5),
        actual: point.frActual,
        baseline: point.frBaseline,
      })),
    [summary]
  )

  const segments = (summary?.byActivity ?? []).map((item) => ({
    label: t(`activity.${item.activity}`),
    value: Number((item.frActual ?? 0).toFixed(3)),
    color: ACTIVITY_COLOR[item.activity],
  }))

  const nonProducingShare = (summary?.byActivity ?? [])
    .filter((item) => item.activity === "supporting" || item.activity === "dewatering")
    .reduce((sum, item) => sum + item.sharePct, 0)

  return (
    <div className="flex flex-col gap-5">
      <MinePageHeader title={t("nav.dashboard")} description={t("page.dashboard.desc")}>
        <PeriodFilter value={period} onChange={setPeriod} />
      </MinePageHeader>

      <QueryState
        isPending={query.isPending}
        error={query.error}
        onRetry={() => void query.refetch()}
        skeleton={<MetricSkeleton />}
      >
        {summary ? (
          <div className="flex flex-col gap-5">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <MineMetricCard
                label={t("fr.total")}
                value={
                  <Figure value={summary.total.frActual} format={formatFr} emphasis="strong" />
                }
                meta={`${t("fr.baseline")} ${formatFr(summary.total.frBaseline, locale)}`}
                delta={
                  summary.total.deviationPct != null
                    ? {
                        value: formatPct(summary.total.deviationPct, locale, {
                          signed: true,
                        }),
                        direction: summary.total.deviationPct > 0 ? "up" : "down",
                      }
                    : undefined
                }
                icon={<Fuel />}
                iconTone={
                  summary.total.deviationPct != null && summary.total.deviationPct > 10
                    ? "danger"
                    : "warning"
                }
              >
                <ProvenanceBadge kind="measured" />
              </MineMetricCard>

              <MineMetricCard
                label={t("fr.production")}
                value={<Figure value={summary.total.productionBcm} format={formatCompactBcm} />}
                meta={`${t("fr.productionSource")}: ${summary.total.productionSource}`}
                icon={<Mountain />}
                iconTone="neutral"
              >
                <ProvenanceBadge kind="measured" />
              </MineMetricCard>

              <MineMetricCard
                label={t("fr.emission")}
                value={
                  <Figure
                    value={summary.emissionKgCo2e}
                    format={formatCompactCo2e}
                    className="text-lg sm:text-xl"
                  />
                }
                meta={
                  t("fr.fuelConsumed") + " " + formatCompactLiters(summary.total.fuelLiters, locale)
                }
                icon={<Droplets />}
                iconTone="neutral"
              >
                <ProvenanceBadge kind="derived" hint={t("prov.derived")} />
              </MineMetricCard>

              <MineMetricCard
                label={t("fr.cost")}
                value={
                  <Figure
                    value={summary.costIdr}
                    format={formatCompactIdr}
                    reason={t("fr.noPrice")}
                  />
                }
                meta={`${t("fr.openExceptions")}: ${String(summary.openExceptions)}`}
                icon={<TriangleAlert />}
                iconTone={(summary.openExceptions ?? 0) > 0 ? "warning" : "success"}
              >
                <ProvenanceBadge kind="derived" />
              </MineMetricCard>
            </div>

            {summary.missingBatches.length > 0 ? (
              <Alert variant="warning">
                <CircleAlert />
                <AlertTitle>{t("fr.missingBatch")}</AlertTitle>
                <AlertDescription>
                  {t("fr.missingBatchDesc")}
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {summary.missingBatches.map((batch) => (
                      <span
                        key={`${batch.contractorId}-${batch.businessDate}-${batch.shift}`}
                        className="rounded border border-current/25 px-1.5 py-px font-mono text-2xs"
                      >
                        {batch.contractorName} · {batch.businessDate} · shift {batch.shift}
                      </span>
                    ))}
                  </div>
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="gap-0 p-0 lg:col-span-2">
                <MineCardHeader title={t("fr.trend")} description={t("fr.trendDesc")} />
                <div className="p-4">
                  <FrTrendChart
                    data={trend}
                    planValue={summary.total.frBaseline}
                    unitLabel="L/BCM"
                  />
                </div>
              </Card>

              <Card className="gap-0 p-0">
                <MineCardHeader title={t("fr.byActivity")} description={t("fr.byActivityDesc")} />
                <div className="flex flex-col gap-4 p-4">
                  <SegmentBar segments={segments} />
                  <div className="flex flex-col gap-2">
                    {summary.byActivity.map((item) => (
                      <div key={item.activity} className="flex items-center justify-between gap-2">
                        <span className="text-xs">{t(`activity.${item.activity}`)}</span>
                        <span className="flex items-center gap-2">
                          <span className="font-mono text-2xs text-muted-foreground tabular-nums">
                            {formatPct(item.sharePct, locale)}
                          </span>
                          <Figure value={item.frActual} format={formatFr} className="text-xs" />
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-lg border border-border bg-muted/40 p-2.5">
                    <div className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
                      {t("fr.nonProducing")}
                    </div>
                    <div className="font-mono text-lg font-bold tabular-nums">
                      {formatPct(nonProducingShare, locale)}
                    </div>
                    <p className="text-2xs text-muted-foreground">{t("fr.nonProducingDesc")}</p>
                  </div>
                </div>
              </Card>
            </div>

            <Card className="gap-0 p-0">
              <MineCardHeader
                title={t("fr.contractorRanking")}
                description={t("fr.contractorRankingDesc")}
                count={summary.contractors.length}
              />
              <div className="p-4">
                <ComparisonBarChart
                  data={summary.contractors.map((row) => ({
                    label: row.contractorName,
                    value: row.frActual ?? 0,
                    tone:
                      row.deviationPct == null
                        ? "neutral"
                        : row.deviationPct > 15
                          ? "danger"
                          : row.deviationPct > 5
                            ? "warning"
                            : "neutral",
                  }))}
                  baseline={summary.total.frBaseline}
                  baselineLabel={t("fr.baseline")}
                  valueLabel={t("fr.actual")}
                  formatValue={(value) => formatFr(value, locale)}
                />
              </div>
            </Card>

            <Card className="gap-0 p-0">
              <MineCardHeader title={t("fr.contractor")} count={summary.contractors.length} />
              <div className="p-4">
                <ContractorTable rows={summary.contractors} />
              </div>
            </Card>

            <Card className="gap-0 p-0">
              <MineCardHeader title={t("fr.byActivity")} />
              <div className="p-4">
                <ActivityStackChart
                  data={summary.contractors.map((row) => {
                    const share =
                      row.productionBcm === null || summary.total.productionBcm === null
                        ? 0
                        : row.productionBcm / (summary.total.productionBcm || 1)
                    const of = (activity: string) =>
                      (summary.byActivity.find((item) => item.activity === activity)?.fuelLiters ??
                        0) * share
                    return {
                      label: row.contractorName,
                      loading: of("loading"),
                      hauling: of("hauling"),
                      supporting: of("supporting"),
                      dewatering: of("dewatering"),
                    }
                  })}
                  formatValue={(value) => formatCompact(value, locale)}
                />
              </div>
            </Card>

            <ProvenanceFooter provenance={query.data?.meta.provenance} />
          </div>
        ) : null}
      </QueryState>
    </div>
  )
}

function ContractorTable({ rows }: { rows: ContractorRank[] }) {
  const { t, locale } = useI18n()

  return (
    <DataTable
      rows={rows}
      getRowKey={(row) => row.contractorId}
      defaultSort={{ key: "fr", direction: "desc" }}
      columns={[
        {
          key: "name",
          header: t("fr.contractor"),
          sortValue: (row) => row.contractorName,
          cell: (row) => <span className="font-medium">{row.contractorName}</span>,
        },
        {
          key: "fr",
          header: t("fr.actual"),
          align: "right",
          sortValue: (row) => row.frActual,
          cell: (row) => <Figure value={row.frActual} format={formatFr} />,
        },
        {
          key: "baseline",
          header: t("fr.baseline"),
          align: "right",
          sortValue: (row) => row.frBaseline,
          cell: (row) => (
            <Figure
              value={row.frBaseline}
              format={formatFr}
              emphasis="muted"
              reason={t("fr.noBaseline")}
            />
          ),
        },
        {
          key: "deviation",
          header: t("fr.deviation"),
          align: "right",
          sortValue: (row) => row.deviationPct,
          cell: (row) => {
            const badge = frDeviationBadge(row.frActual, row.frBaseline)
            return (
              <span className="inline-flex items-center justify-end gap-2">
                <span className="font-mono text-xs tabular-nums">
                  {formatPct(row.deviationPct, locale, { signed: true })}
                </span>
                {badge ? (
                  <MineStatusBadge status={badge.status}>{t(badge.labelKey)}</MineStatusBadge>
                ) : null}
              </span>
            )
          },
        },
        {
          key: "fuel",
          header: t("fr.fuelConsumed"),
          align: "right",
          sortValue: (row) => row.fuelLiters,
          cell: (row) => <Figure value={row.fuelLiters} format={formatLiters} emphasis="muted" />,
        },
        {
          key: "exceptions",
          header: t("fr.openExceptions"),
          align: "right",
          sortValue: (row) => row.openExceptions,
          cell: (row) => (
            <span
              className={
                (row.openExceptions ?? 0) > 0
                  ? "font-mono text-xs text-destructive tabular-nums"
                  : "font-mono text-xs text-muted-foreground tabular-nums"
              }
            >
              {row.openExceptions ?? "—"}
            </span>
          ),
        },
      ]}
    />
  )
}
