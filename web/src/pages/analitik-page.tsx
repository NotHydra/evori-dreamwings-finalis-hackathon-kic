import * as React from "react"

import { FrTrendChart, type FrTrendPoint } from "@/components/mine/charts/fr-trend-chart"
import { EmptyState } from "@/components/mine/empty-state"
import { Figure } from "@/components/mine/figure"
import { MineCardHeader } from "@/components/mine/mine-card-header"
import { MineMetricCard } from "@/components/mine/mine-metric-card"
import { MinePageHeader } from "@/components/mine/mine-page-header"
import { ProvenanceBadge } from "@/components/mine/provenance-badge"
import { CardSkeleton, QueryState } from "@/components/mine/query-state"
import { FactGrid } from "@/components/mine/readable-content"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useI18n } from "@/i18n/i18n"
import { ApiError, useContractors, useCost, useEmission, useForecast } from "@/lib/api"
import type { Metric } from "@/lib/domain"
import {
  formatCo2e,
  formatCompact,
  formatIdr,
  formatLiters,
  formatPct,
  type Locale,
} from "@/lib/format"
import { CircleAlert, Info } from "@/lib/icons"

type ForecastMetric = Extract<Metric, "fuel_liters" | "emission_kg" | "cost_idr">

const FORMATTER: Record<ForecastMetric, (v: number | null | undefined, l: Locale) => string> = {
  fuel_liters: formatLiters,
  emission_kg: formatCo2e,
  cost_idr: formatIdr,
}

export function AnalitikPage() {
  const { t } = useI18n()
  const [metric, setMetric] = React.useState<ForecastMetric>("fuel_liters")
  const [contractorId, setContractorId] = React.useState("all")

  const contractors = useContractors()
  const scope = { contractorId: contractorId === "all" ? null : contractorId }

  return (
    <div className="flex flex-col gap-5">
      <MinePageHeader title={t("nav.analitik")} description={t("page.analitik.desc")} />

      <div className="max-w-full overflow-x-auto">
        <Tabs value={contractorId} onValueChange={(v) => setContractorId(v as string)}>
          <TabsList variant="line" aria-label={t("filter.allContractors")}>
            <TabsTrigger value="all">{t("filter.allContractors")}</TabsTrigger>
            {(contractors.data?.data ?? []).map((contractor) => (
              <TabsTrigger key={contractor.id} value={contractor.id}>
                {contractor.code}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <HeadlineFigures scope={scope} />

      <Tabs value={metric} onValueChange={(v) => setMetric(v as ForecastMetric)}>
        <TabsList variant="line">
          <TabsTrigger value="fuel_liters">{t("forecast.fuel")}</TabsTrigger>
          <TabsTrigger value="emission_kg">{t("forecast.emission")}</TabsTrigger>
          <TabsTrigger value="cost_idr">{t("forecast.cost")}</TabsTrigger>
        </TabsList>
      </Tabs>

      <ForecastCard scope={scope} metric={metric} />
    </div>
  )
}

function HeadlineFigures({ scope }: { scope: { contractorId: string | null } }) {
  const { t } = useI18n()
  const selection = { period: "month" as const }
  const emission = useEmission({ scope, selection })
  const cost = useCost({ scope, selection })

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <MineMetricCard
          label={t("fr.emission")}
          value={
            <Figure
              value={emission.data?.data.emissionKgCo2e}
              format={formatCo2e}
              emphasis="strong"
            />
          }
          meta={emission.data ? t("forecast.factorNote") : undefined}
        >
          <ProvenanceBadge
            kind="derived"
            hint={emission.data?.data.factorSourceNote ?? undefined}
          />
        </MineMetricCard>

        <MineMetricCard
          label={t("forecast.intensity")}
          value={
            <Figure
              value={emission.data?.data.intensityKgPerBcm}
              format={(v, l) =>
                v == null ? "-" : `${v.toLocaleString(l, { maximumFractionDigits: 2 })} kg/BCM`
              }
              emphasis="strong"
            />
          }
          meta={t("forecast.intensityNote")}
        >
          <ProvenanceBadge kind="derived" />
        </MineMetricCard>

        <MineMetricCard
          label={t("fr.cost")}
          value={
            <Figure
              value={cost.data?.data.costIdr}
              format={formatIdr}
              emphasis="strong"
              reason={t("fr.noPrice")}
            />
          }
          meta={
            cost.data?.data.priceEffectiveFrom
              ? t("forecast.priceFrom", { date: cost.data.data.priceEffectiveFrom })
              : undefined
          }
        >
          <ProvenanceBadge kind="derived" />
        </MineMetricCard>
      </div>

      {cost.data?.data.warning === "PRICE_MISSING" ? (
        <Alert variant="warning">
          <CircleAlert />
          <AlertTitle>{t("forecast.priceMissing")}</AlertTitle>
          <AlertDescription>{t("forecast.priceMissingBody")}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}

function ForecastCard({
  scope,
  metric,
}: {
  scope: { contractorId: string | null }
  metric: ForecastMetric
}) {
  const { t, locale } = useI18n()
  const query = useForecast(scope, metric, 30)
  const forecast = query.data?.data
  const format = FORMATTER[metric]

  const series = React.useMemo<FrTrendPoint[]>(() => {
    if (!forecast) return []
    // History and forecast are separate series; the last history point doubles as
    // the forecast's starting value so the two lines meet instead of leaving a gap.
    const history = forecast.history.slice(-45).map((point) => ({
      t: point.t.slice(5),
      actual: point.value,
      baseline: null,
      forecast: null as number | null,
      lower: null as number | null,
      band: null as number | null,
    }))
    // Only the center line joins at the boundary; the uncertainty band starts
    // fresh at the first forecast point so it doesn't fan out from a zero-width spike.
    const last = history.at(-1)
    if (last) {
      last.forecast = last.actual
    }
    const projection = forecast.points.map((point) => ({
      t: point.t.slice(5),
      actual: null,
      baseline: null,
      forecast: point.yhat,
      lower: point.lower,
      band: point.upper - point.lower,
    }))
    return [...history, ...projection]
  }, [forecast])

  const insufficient = query.error instanceof ApiError && query.error.is("INSUFFICIENT_HISTORY")

  return (
    <Card className="gap-0 p-0">
      <MineCardHeader
        title={t(
          `forecast.${metric === "fuel_liters" ? "fuel" : metric === "emission_kg" ? "emission" : "cost"}`
        )}
        description={t("forecast.desc")}
        action={<ProvenanceBadge kind="forecast" hint={t("forecast.bandHint")} />}
      />
      <div className="flex flex-col gap-4 p-4">
        {insufficient ? (
          <EmptyState
            icon={<Info />}
            title={t("forecast.insufficient")}
            hint={t("forecast.insufficientBody")}
          />
        ) : (
          <QueryState
            isPending={query.isPending}
            error={query.error}
            onRetry={() => void query.refetch()}
            skeleton={<CardSkeleton rows={3} />}
          >
            {forecast ? (
              <>
                <FrTrendChart data={series} formatValue={(val) => format(val, locale)} />

                <FactGrid
                  items={[
                    { label: t("forecast.method"), value: t(`forecast.method.${forecast.method}`) },
                    {
                      label: t("forecast.mape"),
                      value: (
                        <span className="font-mono tabular-nums">
                          {formatPct(forecast.quality.mape, locale)}
                        </span>
                      ),
                    },
                    {
                      label: t("forecast.fitWindow"),
                      value: (
                        <span className="font-mono text-xs">
                          {forecast.fitFrom} to {forecast.fitTo}
                        </span>
                      ),
                      subtle: true,
                    },
                    {
                      label: t("forecast.horizon"),
                      value: (
                        <span className="font-mono tabular-nums">
                          {forecast.points.length} {t("forecast.days")}
                        </span>
                      ),
                      subtle: true,
                    },
                  ]}
                />

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-2xs text-muted-foreground">
                  <span>
                    {t("forecast.next30")}:{" "}
                    <span className="font-mono text-foreground tabular-nums">
                      {format(
                        forecast.points.reduce((sum, point) => sum + point.yhat, 0),
                        locale
                      )}
                    </span>
                  </span>
                  <span>
                    {t("forecast.range")}:{" "}
                    <span className="font-mono tabular-nums">
                      {formatCompact(
                        forecast.points.reduce((sum, point) => sum + point.lower, 0),
                        locale
                      )}
                      {" - "}
                      {formatCompact(
                        forecast.points.reduce((sum, point) => sum + point.upper, 0),
                        locale
                      )}
                    </span>
                  </span>
                </div>

                <p className="text-2xs text-muted-foreground">{t("forecast.classicalNote")}</p>
              </>
            ) : null}
          </QueryState>
        )}
      </div>
    </Card>
  )
}
