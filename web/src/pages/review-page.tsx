import { useMutation, useQueryClient } from "@tanstack/react-query"
import * as React from "react"

import { AliasDiff } from "@/components/mine/alias-diff"
import { DataTable } from "@/components/mine/data-table"
import { DetailSheet } from "@/components/mine/detail-sheet"
import { EmptyState } from "@/components/mine/empty-state"
import { ExceptionRow } from "@/components/mine/exception-row"
import { MineCardHeader } from "@/components/mine/mine-card-header"
import { MinePageHeader } from "@/components/mine/mine-page-header"
import { MineStatusBadge } from "@/components/mine/mine-status-badge"
import { CardSkeleton, QueryState } from "@/components/mine/query-state"
import { InfoBlock } from "@/components/mine/readable-content"
import { MineSegmentedControl } from "@/components/mine/segmented-control"
import { useToast } from "@/components/mine/toast"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useI18n } from "@/i18n/i18n"
import { ApiError, ingestApi, type ReviewItem, useExceptions, useReviewItems } from "@/lib/api"
import { reviewStatusBadge } from "@/lib/domain-status"
import { CircleCheck, Info, Lock } from "@/lib/icons"
import { can } from "@/lib/roles"
import { useDetailSheet } from "@/lib/use-detail-sheet"
import { useSession } from "@/state/session-store"

export function ReviewPage() {
  const { t } = useI18n()
  const [tab, setTab] = React.useState<"aliases" | "exceptions">("aliases")

  return (
    <div className="flex flex-col gap-5">
      <MinePageHeader title={t("nav.review")} description={t("page.review.desc")} />

      <Tabs value={tab} onValueChange={(value) => setTab(value as typeof tab)}>
        <TabsList variant="line">
          <TabsTrigger value="aliases">{t("review.queue")}</TabsTrigger>
          <TabsTrigger value="exceptions">{t("exception.centre")}</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "aliases" ? <AliasQueue /> : <ExceptionCentre />}
    </div>
  )
}

function AliasQueue() {
  const { t } = useI18n()
  const { session } = useSession()
  const { push } = useToast()
  const queryClient = useQueryClient()

  const [status, setStatus] = React.useState("pending")
  const [page, setPage] = React.useState(1)
  const [sort, setSort] = React.useState("createdAt:desc")
  const detail = useDetailSheet<ReviewItem>()
  const query = useReviewItems({ status, page, pageSize: 50, sort })

  const mayResolve = session ? can(session.role, "resolve_review_items") : false

  const resolve = useMutation({
    mutationFn: (input: { ids: string[]; unitTypeId: string | null }) =>
      input.ids.length === 1
        ? ingestApi.resolveReviewItem(input.ids[0], {
            decision: "merge",
            unitTypeId: input.unitTypeId,
          })
        : ingestApi.bulkResolveReviewItems(input.ids, {
            decision: "merge",
            unitTypeId: input.unitTypeId,
          }),
    onSuccess: ({ data }) => {
      push({
        tone: "success",
        title: t("review.resolvedTitle"),
        body: t("review.resolvedBody", {
          rows: data.rowsReplayed,
          batches: data.batchesTouched,
          versions: data.frResultsRecomputed,
        }),
      })
      detail.close()
      void queryClient.invalidateQueries({ queryKey: ["review-items"] })
      void queryClient.invalidateQueries({ queryKey: ["exceptions"] })
    },
    onError: (error: unknown) => {
      push({
        tone: "danger",
        title: t("review.resolveFailed"),
        body: error instanceof ApiError ? error.message : undefined,
        requestId: error instanceof ApiError ? error.requestId : undefined,
      })
    },
  })

  return (
    <div className="flex flex-col gap-4">
      {!mayResolve ? (
        <Alert variant="info">
          <Lock />
          <AlertTitle>{t("review.readOnly")}</AlertTitle>
          <AlertDescription>{t("review.readOnlyBody")}</AlertDescription>
        </Alert>
      ) : null}

      <Card className="gap-0 p-0">
        <MineCardHeader
          title={t("review.queue")}
          description={t("review.queueDesc")}
          count={query.data?.meta.page?.totalItems ?? query.data?.data.length}
        />
        <div className="flex flex-col gap-3 p-4">
          <MineSegmentedControl
            value={status}
            onValueChange={(value) => {
              setStatus(value)
              setPage(1)
            }}
            ariaLabel={t("filter.allStatuses")}
            options={[
              { value: "pending", label: t("review.pending") },
              { value: "resolved", label: t("review.resolved") },
              { value: "dismissed", label: t("review.dismissed") },
            ]}
          />

          <QueryState
            isPending={query.isPending}
            error={query.error}
            onRetry={() => void query.refetch()}
            skeleton={<CardSkeleton rows={4} />}
          >
            <DataTable
              rows={query.data?.data ?? []}
              getRowKey={(row) => row.id}
              onRowClick={detail.show}
              pageSize={50}
              serverPagination={{
                page,
                totalItems: query.data?.meta.page?.totalItems ?? 0,
                onPageChange: setPage,
                onSortChange: (next) => {
                  setSort(next)
                  setPage(1)
                },
              }}
              selectable={mayResolve && status === "pending"}
              empty={
                <EmptyState
                  icon={<CircleCheck />}
                  title={t("review.emptyTitle")}
                  hint={t("review.emptyHint")}
                />
              }
              bulkActions={(selected, clear) => (
                <Button
                  size="sm"
                  disabled={
                    resolve.isPending || selected.some((item) => item.candidates.length === 0)
                  }
                  onClick={() => {
                    resolve.mutate({
                      ids: selected.map((item) => item.id),
                      unitTypeId: selected[0].candidates[0]?.unitTypeId ?? null,
                    })
                    clear()
                  }}
                >
                  {t("review.mergeTop")}
                </Button>
              )}
              columns={[
                {
                  key: "raw",
                  header: t("review.rawName"),
                  sortValue: (row) => row.rawName,
                  cell: (row) => (
                    <span className="font-mono text-xs font-medium">
                      {row.rawName.replace(/ $/, "·")}
                    </span>
                  ),
                },
                {
                  key: "candidate",
                  header: t("review.candidate"),
                  sortValue: (row) => row.candidates[0]?.code ?? "",
                  cell: (row) =>
                    row.candidates[0] ? (
                      <span className="font-mono text-xs">{row.candidates[0].code}</span>
                    ) : (
                      <span className="text-2xs text-muted-foreground">
                        {t("review.noCandidate")}
                      </span>
                    ),
                },
                {
                  key: "score",
                  header: t("review.score"),
                  align: "right",
                  sortValue: (row) => row.candidates[0]?.score ?? null,
                  cell: (row) =>
                    row.candidates[0] ? (
                      <span className="font-mono text-xs tabular-nums">
                        {row.candidates[0].score.toFixed(2)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    ),
                },
                {
                  key: "occurrences",
                  header: t("review.occurrences"),
                  align: "right",
                  sortValue: (row) => row.occurrenceCount,
                  cell: (row) => (
                    <span className="font-mono text-xs tabular-nums">{row.occurrenceCount}</span>
                  ),
                },
                {
                  key: "qty",
                  header: t("review.qtyAtStake"),
                  align: "right",
                  sortValue: (row) => row.qtyAtStake,
                  cell: (row) => (
                    <span className="font-mono text-xs tabular-nums">{row.qtyAtStake ?? "-"}</span>
                  ),
                },
                {
                  key: "status",
                  header: t("common.status"),
                  sortValue: (row) => row.status,
                  cell: (row) => {
                    const badge = reviewStatusBadge(row.status)
                    return (
                      <MineStatusBadge status={badge.status}>{t(badge.labelKey)}</MineStatusBadge>
                    )
                  },
                },
              ]}
            />
          </QueryState>
        </div>
      </Card>

      <DetailSheet
        open={detail.open}
        onOpenChange={detail.onOpenChange}
        title={detail.selected?.rawName ?? ""}
        description={t("review.detailDesc")}
        footer={
          mayResolve && detail.selected?.status === "pending" ? (
            <Button
              disabled={resolve.isPending || detail.selected.candidates.length === 0}
              onClick={() => {
                if (!detail.selected) return
                resolve.mutate({
                  ids: [detail.selected.id],
                  unitTypeId: detail.selected.candidates[0]?.unitTypeId ?? null,
                })
              }}
            >
              {t("review.mergeTop")}
            </Button>
          ) : null
        }
      >
        {detail.selected ? <ReviewDetail item={detail.selected} /> : null}
      </DetailSheet>
    </div>
  )
}

function ReviewDetail({ item }: { item: ReviewItem }) {
  const { t } = useI18n()

  return (
    <div className="flex flex-col gap-4">
      {item.candidates.length === 0 ? (
        <Alert variant="warning">
          <Info />
          <AlertTitle>{t("review.noCandidate")}</AlertTitle>
          <AlertDescription>{t("review.noCandidateBody")}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-2">
        {item.candidates.map((candidate) => (
          <AliasDiff
            key={candidate.unitTypeId}
            raw={item.rawName}
            normalized={item.normalizedName}
            candidate={candidate.code}
            score={candidate.score}
            reason={candidate.reason}
          />
        ))}
        {item.candidates.length === 0 ? (
          <AliasDiff raw={item.rawName} normalized={item.normalizedName} candidate={null} />
        ) : null}
      </div>

      <InfoBlock title={t("review.impact")}>
        <ul className="space-y-0.5 text-xs">
          <li>
            {t("review.occurrences")}: <span className="font-mono">{item.occurrenceCount}</span>
          </li>
          <li>
            {t("review.qtyAtStake")}: <span className="font-mono">{item.qtyAtStake ?? "-"}</span>
          </li>
          <li>
            {t("fr.contractor")}: {item.contractors.join(", ")}
          </li>
        </ul>
      </InfoBlock>

      <p className="text-2xs text-muted-foreground">{t("review.replayNote")}</p>
    </div>
  )
}

function ExceptionCentre() {
  const { t } = useI18n()
  const [severity, setSeverity] = React.useState("all")
  const [page, setPage] = React.useState(1)
  const [sort, setSort] = React.useState("severity:desc")
  const query = useExceptions({
    severity: severity === "all" ? null : severity,
    page,
    pageSize: 50,
    sort,
  })

  return (
    <Card className="gap-0 p-0">
      <MineCardHeader
        title={t("exception.centre")}
        description={t("exception.centreDesc")}
        count={query.data?.meta.page?.totalItems ?? query.data?.data.length}
      />
      <div className="flex flex-col gap-3 p-4">
        <MineSegmentedControl
          value={severity}
          onValueChange={(value) => {
            setSeverity(value)
            setPage(1)
          }}
          ariaLabel={t("filter.allSeverities")}
          options={[
            { value: "all", label: t("filter.allSeverities") },
            { value: "critical", label: t("severity.critical") },
            { value: "warning", label: t("severity.warning") },
            { value: "info", label: t("severity.info") },
          ]}
        />

        <QueryState
          isPending={query.isPending}
          error={query.error}
          onRetry={() => void query.refetch()}
          skeleton={<CardSkeleton rows={5} />}
        >
          {(query.data?.data.length ?? 0) === 0 ? (
            <EmptyState
              icon={<CircleCheck />}
              title={t("exception.none")}
              hint={t("exception.noneHint")}
            />
          ) : (
            <DataTable
              rows={query.data?.data ?? []}
              getRowKey={(row) => String(row.id)}
              pageSize={50}
              serverPagination={{
                page,
                totalItems: query.data?.meta.page?.totalItems ?? 0,
                onPageChange: setPage,
                onSortChange: (next) => {
                  setSort(next)
                  setPage(1)
                },
              }}
              columns={[
                {
                  key: "exception",
                  header: t("exception.centre"),
                  sortValue: (row) => row.code,
                  cell: (row) => (
                    <div className="flex flex-col gap-2">
                      <ExceptionRow exception={row} />
                      <ExceptionActions id={Number(row.id)} status={row.status} />
                    </div>
                  ),
                },
              ]}
            />
          )}
        </QueryState>
      </div>
    </Card>
  )
}

function ExceptionActions({ id, status }: { id: number; status: string }) {
  const { t } = useI18n()
  const { session } = useSession()
  const { push } = useToast()
  const queryClient = useQueryClient()
  const mayAcknowledge = session ? can(session.role, "import_data") : false
  const mutation = useMutation({
    mutationFn: (decision: "resolved" | "dismissed") =>
      ingestApi.acknowledgeException(id, decision),
    onSuccess: () => {
      push({ tone: "success", title: t("admin.updated") })
      void queryClient.invalidateQueries({ queryKey: ["exceptions"] })
    },
    onError: (error: unknown) =>
      push({
        tone: "danger",
        title: t("admin.failed"),
        body: error instanceof ApiError ? error.message : undefined,
        requestId: error instanceof ApiError ? error.requestId : undefined,
      }),
  })
  if (!mayAcknowledge || status !== "pending") return null
  return (
    <div className="flex gap-2">
      <Button size="sm" disabled={mutation.isPending} onClick={() => mutation.mutate("resolved")}>
        {t("exception.acknowledge")}
      </Button>
      <Button
        variant="outline"
        size="sm"
        disabled={mutation.isPending}
        onClick={() => mutation.mutate("dismissed")}
      >
        {t("exception.dismiss")}
      </Button>
    </div>
  )
}
