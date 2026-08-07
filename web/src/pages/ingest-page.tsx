import { useMutation, useQueryClient } from "@tanstack/react-query"
import * as React from "react"

import { DataTable } from "@/components/mine/data-table"
import { DetailSheet } from "@/components/mine/detail-sheet"
import { EmptyState } from "@/components/mine/empty-state"
import { ExceptionRow } from "@/components/mine/exception-row"
import { FileDropzone } from "@/components/mine/file-dropzone"
import { JobProgress } from "@/components/mine/job-progress"
import { MineCardHeader } from "@/components/mine/mine-card-header"
import { MinePageHeader } from "@/components/mine/mine-page-header"
import { MineStatusBadge } from "@/components/mine/mine-status-badge"
import { CardSkeleton, QueryState } from "@/components/mine/query-state"
import { FactGrid } from "@/components/mine/readable-content"
import { MineSegmentedControl } from "@/components/mine/segmented-control"
import { useToast } from "@/components/mine/toast"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useI18n } from "@/i18n/i18n"
import {
  ApiError,
  type Batch,
  ingestApi,
  useBatch,
  useBatches,
  useBatchRows,
  useContractors,
  useDashboardSummary,
} from "@/lib/api"
import { batchStatusBadge } from "@/lib/domain-status"
import { CircleAlert, Upload } from "@/lib/icons"
import { toBusinessDate } from "@/lib/period"
import { can } from "@/lib/roles"
import { useDetailSheet } from "@/lib/use-detail-sheet"
import { useSession } from "@/state/session-store"

import { ManualEntryCard } from "./shared/manual-entry-form"

type IngestMethod = "upload" | "manual"

export function IngestPage() {
  const { t } = useI18n()
  const { session } = useSession()
  const [statusFilter, setStatusFilter] = React.useState<string>("all")
  const [page, setPage] = React.useState(1)
  const [sort, setSort] = React.useState("businessDate:desc")
  const [method, setMethod] = React.useState<IngestMethod>("upload")
  const detail = useDetailSheet<Batch>()

  const batches = useBatches({
    status: statusFilter === "all" ? null : statusFilter,
    page,
    pageSize: 50,
    sort,
  })
  const summary = useDashboardSummary({ scope: {}, selection: { period: "month" } })
  const mayImport = session ? can(session.role, "import_data") : false

  return (
    <div className="flex flex-col gap-5">
      <MinePageHeader title={t("nav.ingest")} description={t("page.ingest.desc")} />

      {mayImport ? (
        <div className="flex flex-col gap-3">
          <Tabs value={method} onValueChange={(value) => setMethod(value as IngestMethod)}>
            <TabsList variant="line">
              <TabsTrigger value="upload">{t("ingest.method.upload")}</TabsTrigger>
              <TabsTrigger value="manual">{t("ingest.method.manual")}</TabsTrigger>
            </TabsList>
          </Tabs>
          {method === "upload" ? <UploadCard /> : <ManualEntryCard />}
        </div>
      ) : null}

      {(summary.data?.data.missingBatches.length ?? 0) > 0 ? (
        <Alert variant="warning">
          <CircleAlert />
          <AlertTitle>{t("fr.missingBatch")}</AlertTitle>
          <AlertDescription>
            {t("fr.missingBatchDesc")}
            <div className="mt-1 flex flex-wrap gap-1.5">
              {summary.data?.data.missingBatches.map((batch) => (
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

      <Card className="gap-0 p-0">
        <MineCardHeader
          title={t("ingest.batches")}
          description={t("ingest.batchesDesc")}
          count={batches.data?.meta.page?.totalItems}
        />
        <div className="flex flex-col gap-3 p-4">
          <MineSegmentedControl
            value={statusFilter}
            onValueChange={(value) => {
              setStatusFilter(value)
              setPage(1)
            }}
            ariaLabel={t("filter.allStatuses")}
            options={[
              { value: "all", label: t("filter.allStatuses") },
              { value: "needs_review", label: t("batch.needsReview") },
              { value: "accepted", label: t("batch.accepted") },
              { value: "rejected", label: t("batch.rejected") },
            ]}
          />

          <QueryState
            isPending={batches.isPending}
            error={batches.error}
            onRetry={() => void batches.refetch()}
            skeleton={<CardSkeleton rows={5} />}
          >
            <DataTable
              rows={batches.data?.data ?? []}
              getRowKey={(row) => row.id}
              onRowClick={detail.show}
              pageSize={50}
              serverPagination={{
                page,
                totalItems: batches.data?.meta.page?.totalItems ?? 0,
                onPageChange: setPage,
                onSortChange: (next) => {
                  setSort(
                    next === "date:asc"
                      ? "businessDate:asc"
                      : next === "date:desc"
                        ? "businessDate:desc"
                        : next
                  )
                  setPage(1)
                },
              }}
              empty={<EmptyState title={t("table.noData")} />}
              columns={[
                {
                  key: "contractor",
                  header: t("fr.contractor"),
                  sortValue: (row) => row.contractorName,
                  cell: (row) => <span className="font-medium">{row.contractorName}</span>,
                },
                {
                  key: "date",
                  header: t("ingest.businessDate"),
                  sortValue: (row) => row.businessDate,
                  cell: (row) => (
                    <span className="font-mono text-xs">
                      {row.businessDate} · S{row.shift}
                    </span>
                  ),
                },
                {
                  key: "status",
                  header: t("common.status"),
                  sortValue: (row) => row.status,
                  cell: (row) => {
                    const badge = batchStatusBadge(row.status)
                    return (
                      <MineStatusBadge status={badge.status}>{t(badge.labelKey)}</MineStatusBadge>
                    )
                  },
                },
                {
                  key: "rows",
                  header: t("ingest.rows"),
                  align: "right",
                  sortValue: (row) => row.rowCountTotal,
                  cell: (row) => (
                    <span className="font-mono text-xs tabular-nums">
                      <span className="text-success-foreground">{row.rowCountAccepted}</span>
                      {row.rowCountRejected > 0 ? (
                        <>
                          {" / "}
                          <span className="text-destructive">{row.rowCountRejected}</span>
                        </>
                      ) : null}
                      <span className="text-muted-foreground"> / {row.rowCountTotal}</span>
                    </span>
                  ),
                },
                {
                  key: "file",
                  header: t("ingest.file"),
                  sortValue: (row) => row.fileName,
                  cell: (row) => (
                    <span className="font-mono text-2xs text-muted-foreground">{row.fileName}</span>
                  ),
                },
              ]}
            />
          </QueryState>
        </div>
      </Card>

      <DetailSheet
        open={detail.open}
        onOpenChange={detail.onOpenChange}
        title={detail.selected?.contractorName ?? ""}
        description={
          detail.selected
            ? `${detail.selected.businessDate} · shift ${detail.selected.shift}`
            : undefined
        }
      >
        {detail.selected ? <BatchDetail batchId={detail.selected.id} /> : null}
      </DetailSheet>
    </div>
  )
}

function UploadCard() {
  const { t } = useI18n()
  const { push } = useToast()
  const queryClient = useQueryClient()
  const contractors = useContractors()

  const [file, setFile] = React.useState<File | null>(null)
  const [contractorId, setContractorId] = React.useState<string>("")
  const [businessDate, setBusinessDate] = React.useState(() => toBusinessDate(new Date()))
  const [shift, setShift] = React.useState<"1" | "2">("1")

  const upload = useMutation({
    mutationFn: () =>
      ingestApi.uploadExcel({
        file: file as File,
        contractorId,
        businessDate,
        shift,
      }),
    onSuccess: () => {
      push({ tone: "success", title: t("ingest.uploadQueued"), body: t("ingest.uploadQueuedBody") })
      setFile(null)
      void queryClient.invalidateQueries({ queryKey: ["batches"] })
    },
    onError: (error: unknown) => {
      push({
        tone: "danger",
        title: t("ingest.uploadFailed"),
        body: error instanceof ApiError ? error.message : undefined,
        requestId: error instanceof ApiError ? error.requestId : undefined,
      })
    },
  })

  const contractorItems = (contractors.data?.data ?? []).map((c) => ({
    value: c.id,
    label: c.name,
  }))
  const ready = file !== null && contractorId !== ""

  return (
    <Card className="gap-0 p-0">
      <MineCardHeader
        title={t("ingest.upload")}
        description={t("ingest.uploadDesc")}
        icon={<Upload />}
      />
      <div className="flex flex-col gap-4 p-4">
        <FileDropzone file={file} onFileChange={setFile} disabled={upload.isPending} />

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-2">
            <Label>{t("fr.contractor")}</Label>
            <Select
              items={contractorItems}
              value={contractorId}
              onValueChange={(value) => {
                setContractorId(value ?? "")
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("ingest.selectContractor")} />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {contractorItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="business-date">{t("ingest.businessDate")}</Label>
            <Input
              id="business-date"
              type="date"
              value={businessDate}
              onChange={(event) => {
                setBusinessDate(event.target.value)
              }}
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label>{t("ingest.shift")}</Label>
            <MineSegmentedControl
              value={shift}
              onValueChange={setShift}
              ariaLabel={t("ingest.shift")}
              className="w-full"
              options={[
                { value: "1", label: "Shift 1" },
                { value: "2", label: "Shift 2" },
              ]}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            disabled={!ready || upload.isPending}
            onClick={() => {
              upload.mutate()
            }}
            className="bg-signal text-signal-foreground hover:bg-signal/90"
          >
            {upload.isPending ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <Upload className="size-4" />
            )}
            {upload.isPending ? t("ingest.uploading") : t("ingest.startImport")}
          </Button>
          <span className="text-2xs text-muted-foreground">{t("ingest.duplicateNote")}</span>
        </div>
      </div>
    </Card>
  )
}

function BatchDetail({ batchId }: { batchId: string }) {
  const { t } = useI18n()
  const { session } = useSession()
  const query = useBatch(batchId)
  const [rowPage, setRowPage] = React.useState(1)
  const [rowSort, setRowSort] = React.useState("hour:asc")
  const rowsQuery = useBatchRows(batchId, { page: rowPage, pageSize: 50, sort: rowSort })
  const batch = query.data?.data
  const mayReplace = session ? can(session.role, "import_data") : false

  return (
    <QueryState
      isPending={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
    >
      {batch ? (
        <div className="flex flex-col gap-4">
          {mayReplace ? <BatchReplaceForm batchId={batchId} /> : null}
          <JobProgress
            status={batch.status}
            total={batch.rowCountTotal}
            accepted={batch.rowCountAccepted}
            rejected={batch.rowCountRejected}
          />

          <FactGrid
            items={[
              { label: t("ingest.file"), value: batch.fileName ?? "-", subtle: true },
              { label: t("ingest.source"), value: t(`source.${batch.source}`), subtle: true },
              { label: t("ingest.importedBy"), value: batch.importedBy ?? "-", subtle: true },
              {
                label: t("ingest.supersedes"),
                value: batch.supersedesId ?? "-",
                subtle: true,
              },
            ]}
          />

          <BatchRowsTable
            rows={rowsQuery.data?.data ?? []}
            page={rowPage}
            totalItems={rowsQuery.data?.meta.page?.totalItems ?? 0}
            onPageChange={setRowPage}
            onSortChange={(sort) => {
              setRowSort(sort)
              setRowPage(1)
            }}
          />

          <Card className="gap-0 p-0">
            <MineCardHeader
              title={t("exception.title")}
              description={t("exception.batchDesc")}
              count={batch.exceptions?.length ?? 0}
            />
            <div className="p-3">
              {batch.exceptions && batch.exceptions.length > 0 ? (
                <div className="flex flex-col gap-2">
                  {batch.exceptions.map((exception) => (
                    <ExceptionRow key={exception.id} exception={exception} />
                  ))}
                </div>
              ) : (
                <EmptyState title={t("exception.none")} hint={t("exception.noneHint")} />
              )}
            </div>
          </Card>
        </div>
      ) : null}
    </QueryState>
  )
}

function BatchRowsTable({
  rows,
  page,
  totalItems,
  onPageChange,
  onSortChange,
}: {
  rows: Record<string, unknown>[]
  page: number
  totalItems: number
  onPageChange: (page: number) => void
  onSortChange: (sort: string) => void
}) {
  const { t } = useI18n()
  const keys = React.useMemo(() => Object.keys(rows[0] ?? {}).slice(0, 12), [rows])
  return (
    <Card className="gap-0 p-0">
      <MineCardHeader
        title={t("ingest.batchRows")}
        description={t("ingest.batchRowsDesc")}
        count={totalItems}
      />
      <div className="p-3">
        <DataTable<Record<string, unknown>>
          rows={rows}
          getRowKey={(row, index) => {
            const rawKey = row.id ?? row.rowNumber
            return typeof rawKey === "string" || typeof rawKey === "number"
              ? String(rawKey)
              : String(index)
          }}
          pageSize={50}
          serverPagination={{ page, totalItems, onPageChange, onSortChange }}
          empty={<EmptyState title={t("table.noData")} />}
          columns={keys.map((key) => ({
            key,
            header: key,
            sortValue: (row) => {
              const value = valueAt(row, key)
              return typeof value === "number" || typeof value === "string" ? value : null
            },
            cell: (row) => (
              <span className="font-mono text-2xs tabular-nums">
                {valueAt(row, key) === null || valueAt(row, key) === undefined
                  ? "—"
                  : String(valueAt(row, key))}
              </span>
            ),
          }))}
        />
      </div>
    </Card>
  )
}

function valueAt(row: Record<string, unknown>, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(row, key) ? row[key] : undefined
}

function BatchReplaceForm({ batchId }: { batchId: string }) {
  const { t } = useI18n()
  const { push } = useToast()
  const queryClient = useQueryClient()
  const [file, setFile] = React.useState<File | null>(null)
  const [businessDate, setBusinessDate] = React.useState("")
  const [shift, setShift] = React.useState<"1" | "2" | "">("")
  const mutation = useMutation({
    mutationFn: () =>
      ingestApi.replaceBatch({
        id: batchId,
        file: file as File,
        ...(businessDate ? { businessDate } : {}),
        ...(shift ? { shift } : {}),
      }),
    onSuccess: () => {
      push({ tone: "success", title: t("admin.updated") })
      setFile(null)
      void queryClient.invalidateQueries({ queryKey: ["batches", batchId] })
      void queryClient.invalidateQueries({ queryKey: ["batches"] })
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
    <Card className="gap-0 border-warning/40 bg-warning/5 p-0">
      <MineCardHeader title={t("admin.replaceBatch")} description={t("admin.replaceBatchDesc")} />
      <form
        className="flex flex-col gap-3 p-3"
        onSubmit={(event) => {
          event.preventDefault()
          if (file) mutation.mutate()
        }}
      >
        <Input
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          required
        />
        <div className="grid gap-2 sm:grid-cols-2">
          <Input
            aria-label={t("ingest.businessDate")}
            type="date"
            value={businessDate}
            onChange={(event) => setBusinessDate(event.target.value)}
          />
          <Select value={shift} onValueChange={(value) => setShift((value as "1" | "2") ?? "")}>
            <SelectTrigger>
              <SelectValue placeholder={t("ingest.shift")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">Shift 1</SelectItem>
              <SelectItem value="2">Shift 2</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" variant="outline" disabled={mutation.isPending || file === null}>
          {mutation.isPending ? <Spinner data-icon="inline-start" /> : null}
          {t("admin.replace")}
        </Button>
      </form>
    </Card>
  )
}
