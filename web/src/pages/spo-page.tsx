import { useQuery } from "@tanstack/react-query"
import * as React from "react"

import { Figure } from "@/components/mine/figure"
import { MineCardHeader } from "@/components/mine/mine-card-header"
import { MineMetricCard } from "@/components/mine/mine-metric-card"
import { MinePageHeader } from "@/components/mine/mine-page-header"
import { ProvenanceBadge } from "@/components/mine/provenance-badge"
import { ProvenanceFooter } from "@/components/mine/provenance-footer"
import { CardSkeleton, MetricSkeleton, QueryState } from "@/components/mine/query-state"
import { FactGrid, InfoBlock } from "@/components/mine/readable-content"
import { MineSegmentedControl } from "@/components/mine/segmented-control"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useI18n } from "@/i18n/i18n"
import {
  analyticsApi,
  useBreakdown,
  useContractors,
  useDeviation,
  useFuelRatio,
  useGapSolver,
} from "@/lib/api"
import {
  formatBcm,
  formatBcmPerHr,
  formatFr,
  formatKm,
  formatPct,
  formatSigned,
} from "@/lib/format"
import { isDisplayable } from "@/lib/gap-options"
import { CircleCheck, Info } from "@/lib/icons"
import type { Period } from "@/lib/period"

import { PeriodFilter } from "./shared/period-filter"
import { SolutionOptionCard } from "./shared/solution-option-card"

export function SpoPage() {
  const { t } = useI18n()
  const [period, setPeriod] = React.useState<Period>("month")
  const [contractorId, setContractorId] = React.useState<string>("all")
  const [tab, setTab] = React.useState<"alignment" | "simulator" | "gap">("alignment")

  const contractors = useContractors()
  const scope = { contractorId: contractorId === "all" ? null : contractorId }

  return (
    <div className="flex flex-col gap-5">
      <MinePageHeader title={t("nav.spo")} description={t("page.spo.desc")}>
        <PeriodFilter value={period} onChange={setPeriod} />
      </MinePageHeader>

      <MineSegmentedControl
        value={contractorId}
        onValueChange={setContractorId}
        ariaLabel={t("filter.allContractors")}
        options={[
          { value: "all", label: t("filter.allContractors") },
          ...(contractors.data?.data ?? []).map((contractor) => ({
            value: contractor.id,
            label: contractor.code,
          })),
        ]}
      />

      <Tabs value={tab} onValueChange={(value) => setTab(value as typeof tab)}>
        <TabsList variant="line">
          <TabsTrigger value="alignment">{t("spo.alignment")}</TabsTrigger>
          <TabsTrigger value="simulator">{t("spo.simulator")}</TabsTrigger>
          <TabsTrigger value="gap">{t("gap.title")}</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "alignment" ? <Alignment scope={scope} period={period} /> : null}
      {tab === "simulator" ? <Simulator contractorId={scope.contractorId} /> : null}
      {tab === "gap" ? <GapSolver scope={scope} /> : null}
    </div>
  )
}

function Alignment({ scope, period }: { scope: { contractorId: string | null }; period: Period }) {
  const { t, locale } = useI18n()
  const selection = { period }
  const fr = useFuelRatio({ scope, selection })
  const breakdown = useBreakdown({ scope, selection })
  const deviation = useDeviation({ scope, selection })

  const total = fr.data?.data

  return (
    <div className="flex flex-col gap-5">
      <QueryState
        isPending={fr.isPending}
        error={fr.error}
        onRetry={() => void fr.refetch()}
        skeleton={<MetricSkeleton count={3} />}
      >
        {total ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <MineMetricCard
              label={t("fr.actual")}
              value={<Figure value={total.frActual} format={formatFr} emphasis="strong" />}
            >
              <ProvenanceBadge kind="measured" />
            </MineMetricCard>
            <MineMetricCard
              label={t("fr.baseline")}
              value={
                <Figure
                  value={total.frBaseline}
                  format={formatFr}
                  emphasis="strong"
                  reason={t("fr.noBaseline")}
                />
              }
            >
              <ProvenanceBadge kind="baseline" hint={t("spo.baselineHint")} />
            </MineMetricCard>
            <MineMetricCard
              label={t("fr.deviation")}
              value={
                <span className="font-mono tabular-nums">
                  {formatPct(total.deviationPct, locale, { signed: true })}
                </span>
              }
              meta={
                total.frActual != null && total.frBaseline != null
                  ? formatSigned(total.frActual - total.frBaseline, formatFr, locale)
                  : undefined
              }
            >
              <ProvenanceBadge kind="derived" />
            </MineMetricCard>
          </div>
        ) : null}
      </QueryState>

      <QueryState isPending={breakdown.isPending} error={breakdown.error}>
        {breakdown.data ? (
          <Card className="gap-0 p-0">
            <MineCardHeader title={t("spo.perActivity")} description={t("spo.perActivityDesc")} />
            <div className="flex flex-col gap-2 p-4">
              {breakdown.data.data.byActivity.map((item) => {
                const gap =
                  item.frActual != null && item.frBaseline != null
                    ? item.frActual - item.frBaseline
                    : null
                return (
                  <div
                    key={item.activity}
                    className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2 last:border-0 last:pb-0"
                  >
                    <span className="text-sm font-medium">{t(`activity.${item.activity}`)}</span>
                    <div className="flex items-center gap-4">
                      <span className="flex flex-col items-end">
                        <span className="text-2xs text-muted-foreground">{t("fr.actual")}</span>
                        <Figure value={item.frActual} format={formatFr} className="text-xs" />
                      </span>
                      <span className="flex flex-col items-end">
                        <span className="text-2xs text-muted-foreground">{t("fr.baseline")}</span>
                        <Figure
                          value={item.frBaseline}
                          format={formatFr}
                          emphasis="muted"
                          className="text-xs"
                        />
                      </span>
                      <span className="flex w-24 flex-col items-end">
                        <span className="text-2xs text-muted-foreground">{t("spo.gap")}</span>
                        <span
                          className={
                            gap != null && gap > 0
                              ? "font-mono text-xs font-semibold text-destructive tabular-nums"
                              : "font-mono text-xs font-semibold text-success-foreground tabular-nums"
                          }
                        >
                          {formatSigned(gap, formatFr, locale)}
                        </span>
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>
        ) : null}
      </QueryState>

      <QueryState isPending={deviation.isPending} error={deviation.error}>
        {deviation.data ? (
          <Card className="gap-0 p-0">
            <MineCardHeader title={t("lever.title")} description={t("lever.desc")} />
            <div className="flex flex-col gap-3 p-4">
              {(
                [
                  ["population", deviation.data.data.population],
                  ["fuel_rate", deviation.data.data.fuelRate],
                  ["productivity", deviation.data.data.productivity],
                ] as const
              ).map(([key, contribution]) => {
                const share =
                  deviation.data.data.total !== 0
                    ? Math.abs(contribution.value / deviation.data.data.total) * 100
                    : 0
                return (
                  <div key={key} className="flex flex-col gap-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-medium">{t(`lever.${key}`)}</span>
                      <span className="font-mono text-xs tabular-nums">
                        {formatSigned(contribution.value, formatFr, locale)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-signal"
                        style={{ width: `${String(Math.min(100, share))}%` }}
                      />
                    </div>
                    <span className="text-2xs text-muted-foreground">{contribution.meaning}</span>
                  </div>
                )
              })}

              <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
                <span className="text-sm font-semibold">{t("lever.total")}</span>
                <span className="font-mono text-sm font-bold tabular-nums">
                  {formatSigned(deviation.data.data.total, formatFr, locale)}
                </span>
              </div>

              <p className="text-2xs text-muted-foreground">
                {t("lever.method", { order: deviation.data.data.order.join(" -> ") })}
              </p>
            </div>
          </Card>
        ) : null}
      </QueryState>

      <ProvenanceFooter provenance={fr.data?.meta.provenance} />
    </div>
  )
}

const MIN_DISTANCE_KM = 0.5
const MAX_DISTANCE_KM = 10

function Simulator({ contractorId }: { contractorId: string | null }) {
  const { t, locale } = useI18n()
  const [distance, setDistance] = React.useState(3.9)

  const query = useQuery({
    queryKey: ["simulate", contractorId, distance],
    queryFn: () => analyticsApi.simulate({ contractorId, haulDistanceKm: distance }),
  })
  const result = query.data?.data

  return (
    <div className="flex flex-col gap-4">
      <Alert variant="info">
        <Info />
        <AlertTitle>{t("spo.simulatorNote")}</AlertTitle>
        <AlertDescription>{t("spo.simulatorNoteBody")}</AlertDescription>
      </Alert>

      <Card className="gap-0 p-0">
        <MineCardHeader
          title={t("spo.simulator")}
          description={t("spo.simulatorDesc")}
          action={<ProvenanceBadge kind="simulated" />}
        />
        <div className="flex flex-col gap-4 p-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between">
              <Label>{t("spo.haulDistance")}</Label>
              <span className="font-mono text-sm font-semibold tabular-nums">
                {formatKm(distance, locale)}
              </span>
            </div>
            <Slider
              value={distance}
              min={MIN_DISTANCE_KM}
              max={MAX_DISTANCE_KM}
              step={0.1}
              onValueChange={(value: number | readonly number[]) => {
                setDistance(typeof value === "number" ? value : (value[0] ?? MIN_DISTANCE_KM))
              }}
            />
            <p className="text-2xs text-muted-foreground">{t("spo.distanceNote")}</p>
          </div>

          <QueryState
            isPending={query.isPending}
            error={query.error}
            skeleton={<CardSkeleton rows={2} />}
          >
            {result ? (
              <div className="flex flex-col gap-3">
                <FactGrid
                  items={[
                    {
                      label: t("spo.simulatedBaseline"),
                      value: <Figure value={result.frBaselineSimulated} format={formatFr} />,
                    },
                    {
                      label: t("spo.currentBaseline"),
                      value: <Figure value={result.frBaselineCurrent} format={formatFr} />,
                      subtle: true,
                    },
                    {
                      label: t("spo.delta"),
                      value: (
                        <span className="font-mono tabular-nums">
                          {formatSigned(result.deltaFr, formatFr, locale)}
                        </span>
                      ),
                    },
                    {
                      label: t("spo.haulerProductivity"),
                      value: (
                        <Figure value={result.haulerProductivityBcmPerHr} format={formatBcmPerHr} />
                      ),
                      subtle: true,
                    },
                  ]}
                />

                <div className="flex flex-col gap-1.5">
                  {result.byActivity.map((item) => (
                    <div
                      key={item.activity}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span>{t(`activity.${item.activity}`)}</span>
                      <span className="flex items-center gap-3">
                        <Figure value={item.current} format={formatFr} emphasis="muted" />
                        <span className="text-muted-foreground">to</span>
                        <Figure value={item.simulated} format={formatFr} />
                      </span>
                    </div>
                  ))}
                </div>

                <InfoBlock title={t("spo.whyDistance")}>
                  <p className="text-xs">{t("spo.whyDistanceBody")}</p>
                </InfoBlock>
              </div>
            ) : null}
          </QueryState>
        </div>
      </Card>
    </div>
  )
}

function GapSolver({ scope }: { scope: { contractorId: string | null } }) {
  const { t, locale } = useI18n()
  const query = useGapSolver(scope, "2026-08")
  const data = query.data?.data

  // Options missing any transparency field are dropped rather than shown with a caveat.
  const options = (data?.options ?? []).filter(isDisplayable)

  return (
    <QueryState
      isPending={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      skeleton={<CardSkeleton rows={3} />}
    >
      {data ? (
        <div className="flex flex-col gap-4">
          <Card className="gap-0 p-0">
            <MineCardHeader title={t("gap.assessment")} description={t("gap.assessmentDesc")} />
            <div className="p-4">
              <FactGrid
                items={[
                  {
                    label: t("gap.target"),
                    value: <Figure value={data.gap.targetBcm} format={formatBcm} />,
                  },
                  {
                    label: t("gap.actual"),
                    value: <Figure value={data.gap.actualToDateBcm} format={formatBcm} />,
                  },
                  {
                    label: t("gap.gap"),
                    value: (
                      <span className="font-mono tabular-nums">
                        {data.gap.gapBcm === null
                          ? "—"
                          : formatSigned(-data.gap.gapBcm, formatBcm, locale)}
                      </span>
                    ),
                  },
                  {
                    label: t("gap.requiredRate"),
                    value: <Figure value={data.gap.requiredRateBcmPerHr} format={formatBcmPerHr} />,
                    subtle: true,
                  },
                ]}
              />
            </div>
          </Card>

          {data.gap.onTrack ? (
            <Alert variant="success">
              <CircleCheck />
              <AlertTitle>{t("gap.onTrack")}</AlertTitle>
              <AlertDescription>{t("gap.onTrackBody")}</AlertDescription>
            </Alert>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">{t("gap.optionsNote")}</p>
              {options.map((option) => (
                <SolutionOptionCard key={option.lever} option={option} />
              ))}
            </>
          )}

          <ProvenanceFooter provenance={query.data?.meta.provenance} />
        </div>
      ) : null}
    </QueryState>
  )
}
