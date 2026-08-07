import { useMutation, useQueryClient } from "@tanstack/react-query"
import * as React from "react"

import { AdminMutationCard } from "@/components/mine/admin-mutation-card"
import { DataTable } from "@/components/mine/data-table"
import { DetailSheet } from "@/components/mine/detail-sheet"
import { Figure } from "@/components/mine/figure"
import { MineCardHeader } from "@/components/mine/mine-card-header"
import { MinePageHeader } from "@/components/mine/mine-page-header"
import { MineStatusBadge } from "@/components/mine/mine-status-badge"
import { ProvenanceBadge } from "@/components/mine/provenance-badge"
import { ProvenanceFooter } from "@/components/mine/provenance-footer"
import { CardSkeleton, QueryState } from "@/components/mine/query-state"
import { FactGrid, InfoBlock } from "@/components/mine/readable-content"
import { useToast } from "@/components/mine/toast"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n/i18n"
import {
  ApiError,
  type ContractorRank,
  referenceApi,
  toApiPeriod,
  useClaimReport,
  useDashboardSummary,
  useDeviation,
} from "@/lib/api"
import { frDeviationBadge } from "@/lib/domain-status"
import { formatBcm, formatFr, formatIdr, formatLiters, formatPct, formatSigned } from "@/lib/format"
import { Info } from "@/lib/icons"
import type { Period } from "@/lib/period"
import { can } from "@/lib/roles"
import { useDetailSheet } from "@/lib/use-detail-sheet"
import { useSession } from "@/state/session-store"

import { InsightPanel } from "./shared/insight-panel"
import { PeriodFilter } from "./shared/period-filter"

export function KontraktorPage() {
  const { t, locale } = useI18n()
  const { session } = useSession()
  const [period, setPeriod] = React.useState<Period>("month")
  const query = useDashboardSummary({ scope: {}, selection: { period } })
  const detail = useDetailSheet<ContractorRank>()
  const summary = query.data?.data
  const mayManage = session ? can(session.role, "manage_reference_data") : false

  return (
    <div className="flex flex-col gap-5">
      <MinePageHeader title={t("nav.kontraktor")} description={t("page.kontraktor.desc")}>
        <PeriodFilter value={period} onChange={setPeriod} />
      </MinePageHeader>

      {mayManage ? <ContractorCreateForm /> : null}

      <QueryState
        isPending={query.isPending}
        error={query.error}
        onRetry={() => void query.refetch()}
        skeleton={<CardSkeleton rows={4} />}
      >
        {summary ? (
          <div className="flex flex-col gap-5">
            <Card className="gap-0 p-0">
              <MineCardHeader
                title={t("fr.contractorRanking")}
                description={t("contractor.clickHint")}
                count={summary.contractors.length}
              />
              <div className="p-4">
                <DataTable
                  rows={summary.contractors}
                  getRowKey={(row) => row.contractorId}
                  defaultSort={{ key: "deviation", direction: "desc" }}
                  onRowClick={detail.show}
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
                              <MineStatusBadge status={badge.status}>
                                {t(badge.labelKey)}
                              </MineStatusBadge>
                            ) : null}
                          </span>
                        )
                      },
                    },
                    {
                      key: "production",
                      header: t("fr.production"),
                      align: "right",
                      sortValue: (row) => row.productionBcm,
                      cell: (row) => (
                        <Figure value={row.productionBcm} format={formatBcm} emphasis="muted" />
                      ),
                    },
                    {
                      key: "fuel",
                      header: t("fr.fuelConsumed"),
                      align: "right",
                      sortValue: (row) => row.fuelLiters,
                      cell: (row) => (
                        <Figure value={row.fuelLiters} format={formatLiters} emphasis="muted" />
                      ),
                    },
                  ]}
                />
              </div>
            </Card>

            <ProvenanceFooter provenance={query.data?.meta.provenance} />
          </div>
        ) : null}
      </QueryState>

      <DetailSheet
        open={detail.open}
        onOpenChange={detail.onOpenChange}
        title={detail.selected?.contractorName ?? ""}
        description={t("contractor.detailDesc")}
      >
        {detail.selected ? (
          <ContractorDetail contractor={detail.selected} period={period} canEdit={mayManage} />
        ) : null}
      </DetailSheet>
    </div>
  )
}

function ContractorCreateForm() {
  const { t } = useI18n()
  const { push } = useToast()
  const queryClient = useQueryClient()
  const [code, setCode] = React.useState("")
  const [name, setName] = React.useState("")
  const mutation = useMutation({
    mutationFn: () => referenceApi.createContractor({ code: code.trim(), name: name.trim() }),
    onSuccess: () => {
      push({ tone: "success", title: t("admin.created") })
      setCode("")
      setName("")
      void queryClient.invalidateQueries({ queryKey: ["contractors"] })
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] })
    },
    onError: (error: unknown) =>
      push({
        tone: "danger",
        title: t("admin.failed"),
        body: error instanceof ApiError ? error.message : undefined,
        requestId: error instanceof ApiError ? error.requestId : undefined,
      }),
  })

  return (
    <AdminMutationCard
      title={t("admin.createContractor")}
      description={t("admin.createContractorDesc")}
    >
      <form
        className="grid gap-3 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto] sm:items-end"
        onSubmit={(event) => {
          event.preventDefault()
          if (code.trim() && name.trim()) mutation.mutate()
        }}
      >
        <label className="flex flex-col gap-1.5 text-xs font-medium">
          {t("ref.code")}
          <Input value={code} onChange={(event) => setCode(event.target.value)} required />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-medium">
          {t("admin.name")}
          <Input value={name} onChange={(event) => setName(event.target.value)} required />
        </label>
        <Button type="submit" disabled={mutation.isPending || !code.trim() || !name.trim()}>
          {mutation.isPending ? <Spinner data-icon="inline-start" /> : null}
          {t("admin.create")}
        </Button>
      </form>
    </AdminMutationCard>
  )
}

function ContractorDetail({
  contractor,
  period,
  canEdit,
}: {
  contractor: ContractorRank
  period: Period
  canEdit: boolean
}) {
  const { t, locale } = useI18n()
  const scope = { contractorId: contractor.contractorId }
  const selection = { period }
  const apiPeriod = toApiPeriod(selection)
  const deviation = useDeviation({ scope, selection })
  const claim = useClaimReport({ scope, selection })

  return (
    <div className="flex flex-col gap-4">
      {canEdit ? <ContractorEditForm contractor={contractor} /> : null}
      <FactGrid
        items={[
          {
            label: t("fr.actual"),
            value: <Figure value={contractor.frActual} format={formatFr} />,
          },
          {
            label: t("fr.baseline"),
            value: (
              <Figure value={contractor.frBaseline} format={formatFr} reason={t("fr.noBaseline")} />
            ),
          },
          {
            label: t("fr.production"),
            value: <Figure value={contractor.productionBcm} format={formatBcm} />,
            subtle: true,
          },
          {
            label: t("fr.fuelConsumed"),
            value: <Figure value={contractor.fuelLiters} format={formatLiters} />,
            subtle: true,
          },
        ]}
      />

      <QueryState isPending={deviation.isPending} error={deviation.error}>
        {deviation.data ? (
          <Card className="gap-0 p-0">
            <MineCardHeader title={t("lever.title")} description={t("lever.desc")} />
            <div className="flex flex-col gap-2 p-4">
              {(
                [
                  ["population", deviation.data.data.population],
                  ["fuel_rate", deviation.data.data.fuelRate],
                  ["productivity", deviation.data.data.productivity],
                ] as const
              ).map(([key, contribution]) => (
                <div key={key} className="flex items-start justify-between gap-3">
                  <div className="flex flex-col">
                    <span className="text-xs font-medium">{t(`lever.${key}`)}</span>
                    <span className="text-2xs text-muted-foreground">{contribution.meaning}</span>
                  </div>
                  <span className="font-mono text-xs tabular-nums">
                    {formatSigned(contribution.value, formatFr, locale)}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between gap-3 border-t border-border pt-2">
                <span className="text-xs font-semibold">{t("lever.total")}</span>
                <span className="font-mono text-xs font-bold tabular-nums">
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

      <QueryState isPending={claim.isPending} error={claim.error}>
        {claim.data ? (
          <Card className="gap-0 p-0">
            <MineCardHeader title={t("claim.title")} description={t("claim.desc")} />
            <div className="flex flex-col gap-3 p-4">
              <FactGrid
                items={[
                  {
                    label: t("claim.claimed"),
                    value: (
                      <Figure value={claim.data.data.fuelClaimedLiters} format={formatLiters} />
                    ),
                  },
                  {
                    label: t("claim.baselineFuel"),
                    value: (
                      <Figure
                        value={claim.data.data.fuelBaselineLiters}
                        format={formatLiters}
                        reason={t("fr.noBaseline")}
                      />
                    ),
                  },
                  {
                    label: t("claim.varianceLiters"),
                    value: (
                      <span className="font-mono tabular-nums">
                        {formatSigned(claim.data.data.varianceLiters, formatLiters, locale)}
                      </span>
                    ),
                  },
                  {
                    label: t("claim.varianceIdr"),
                    value: (
                      <span className="font-mono tabular-nums">
                        {formatSigned(claim.data.data.varianceIdr, formatIdr, locale)}
                      </span>
                    ),
                  },
                ]}
              />

              <Alert variant="info">
                <Info />
                <AlertTitle>{t("claim.notAccusation")}</AlertTitle>
                <AlertDescription>{t("claim.notAccusationBody")}</AlertDescription>
              </Alert>

              <InfoBlock title={t("claim.dataQuality")}>
                <ul className="space-y-0.5 text-xs">
                  <li>
                    {t("prov.coverage")}:{" "}
                    <span className="font-mono">
                      {formatPct(claim.data.data.dataQuality.batchCoveragePct, locale)}
                    </span>
                  </li>
                  <li>
                    {t("fr.openExceptions")}:{" "}
                    <span className="font-mono">{claim.data.data.dataQuality.openExceptions}</span>
                  </li>
                  <li>
                    {t("claim.fcAboveHigh")}:{" "}
                    <span className="font-mono">
                      {claim.data.data.dataQuality.fcAboveHighCount}
                    </span>
                  </li>
                </ul>
              </InfoBlock>

              <ProvenanceBadge kind="derived" />
            </div>
          </Card>
        ) : null}
      </QueryState>

      <InsightPanel
        layer="period"
        scopeRef={`period:${contractor.contractorId}:${apiPeriod.from}:${apiPeriod.to}`}
      />
    </div>
  )
}

function ContractorEditForm({ contractor }: { contractor: ContractorRank }) {
  const { t } = useI18n()
  const { push } = useToast()
  const queryClient = useQueryClient()
  const [name, setName] = React.useState(contractor.contractorName)
  const mutation = useMutation({
    mutationFn: () => referenceApi.updateContractor(contractor.contractorId, { name: name.trim() }),
    onSuccess: () => {
      push({ tone: "success", title: t("admin.updated") })
      void queryClient.invalidateQueries({ queryKey: ["contractors"] })
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] })
    },
    onError: (error: unknown) =>
      push({
        tone: "danger",
        title: t("admin.failed"),
        body: error instanceof ApiError ? error.message : undefined,
        requestId: error instanceof ApiError ? error.requestId : undefined,
      }),
  })

  return (
    <form
      className="flex flex-col gap-2 rounded-lg border border-border bg-muted/30 p-3"
      onSubmit={(event) => {
        event.preventDefault()
        if (name.trim() && name.trim() !== contractor.contractorName) mutation.mutate()
      }}
    >
      <Label htmlFor="contractor-name">{t("admin.name")}</Label>
      <div className="flex gap-2">
        <Input
          id="contractor-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Button
          type="submit"
          size="sm"
          disabled={mutation.isPending || !name.trim() || name.trim() === contractor.contractorName}
        >
          {mutation.isPending ? <Spinner data-icon="inline-start" /> : null}
          {t("admin.save")}
        </Button>
      </div>
    </form>
  )
}
