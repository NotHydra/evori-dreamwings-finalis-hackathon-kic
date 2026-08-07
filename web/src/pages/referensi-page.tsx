import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import * as React from "react"

import { AdminMutationCard } from "@/components/mine/admin-mutation-card"
import { AliasDiff } from "@/components/mine/alias-diff"
import { DataTable } from "@/components/mine/data-table"
import { EmptyState } from "@/components/mine/empty-state"
import { Figure } from "@/components/mine/figure"
import { MineCardHeader } from "@/components/mine/mine-card-header"
import { MinePageHeader } from "@/components/mine/mine-page-header"
import { MineStatusBadge } from "@/components/mine/mine-status-badge"
import { CardSkeleton, QueryState } from "@/components/mine/query-state"
import { useToast } from "@/components/mine/toast"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useI18n } from "@/i18n/i18n"
import {
  ApiError,
  referenceApi,
  useAliases,
  useAvailability,
  useContractors,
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
  const [page, setPage] = React.useState(1)
  const [sort, setSort] = React.useState("code:asc")
  const units = useUnitTypes({ page, pageSize: 50, search: query, sort })
  const rows = units.data?.data ?? []

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 xl:grid-cols-2">
        <UnitTypeCreateForm />
        <UnitTypeUpdateForm units={rows} />
      </div>
      <Card className="gap-0 p-0">
        <MineCardHeader
          title={t("ref.units")}
          description={t("ref.unitsDesc")}
          count={units.data?.meta.page?.totalItems ?? rows.length}
        />
        <div className="flex flex-col gap-3 p-4">
          <SearchBox
            value={query}
            onChange={(value) => {
              setQuery(value)
              setPage(1)
            }}
          />
          <QueryState
            isPending={units.isPending}
            error={units.error}
            onRetry={() => void units.refetch()}
            skeleton={<CardSkeleton rows={5} />}
          >
            <DataTable
              rows={rows}
              getRowKey={(row) => row.id}
              pageSize={50}
              defaultSort={{ key: "code", direction: "asc" }}
              serverPagination={{
                page,
                totalItems: units.data?.meta.page?.totalItems ?? rows.length,
                onPageChange: setPage,
                onSortChange: (next) => {
                  setSort(next)
                  setPage(1)
                },
              }}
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
                      <span className="font-mono text-xs tabular-nums">
                        {row.flowM3PerHr} m³/hr
                      </span>
                    ) : (
                      <span className="text-muted-foreground">-</span>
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

function UnitTypeCreateForm() {
  const { t } = useI18n()
  const { push } = useToast()
  const queryClient = useQueryClient()
  const [activity, setActivity] = React.useState("loading")
  const [code, setCode] = React.useState("")
  const [displayName, setDisplayName] = React.useState("")
  const [itemClass, setItemClass] = React.useState("")
  const mutation = useMutation({
    mutationFn: () => referenceApi.createUnitType({ activity, code, displayName, itemClass }),
    onSuccess: () => {
      push({ tone: "success", title: t("admin.created") })
      setCode("")
      setDisplayName("")
      setItemClass("")
      void queryClient.invalidateQueries({ queryKey: ["unit-types"] })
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
      title={t("admin.createUnitType")}
      description={t("admin.createUnitTypeDesc")}
    >
      <form
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
        onSubmit={(event) => {
          event.preventDefault()
          if (code.trim() && displayName.trim() && itemClass.trim()) mutation.mutate()
        }}
      >
        <label className="flex flex-col gap-1.5 text-xs font-medium">
          {t("ref.code")}
          <Input value={code} onChange={(event) => setCode(event.target.value)} required />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-medium">
          {t("ref.displayName")}
          <Input
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            required
          />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-medium">
          {t("ref.itemClass")}
          <Input
            value={itemClass}
            onChange={(event) => setItemClass(event.target.value)}
            required
          />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-medium">
          {t("unit.activity")}
          <Select value={activity} onValueChange={(value) => setActivity(value ?? "loading")}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(["loading", "hauling", "supporting", "dewatering"] as const).map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`activity.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <Button type="submit" disabled={mutation.isPending || !code || !displayName || !itemClass}>
          {mutation.isPending ? <Spinner data-icon="inline-start" /> : null}
          {t("admin.create")}
        </Button>
      </form>
    </AdminMutationCard>
  )
}

function UnitTypeUpdateForm({
  units,
}: {
  units: { id: string; code: string; displayName: string; itemClass: string }[]
}) {
  const { t } = useI18n()
  const [unitTypeId, setUnitTypeId] = React.useState("")
  const selected = units.find((unit) => unit.id === unitTypeId)

  return (
    <AdminMutationCard
      title={t("admin.updateUnitType")}
      description={t("admin.updateUnitTypeDesc")}
    >
      <Select value={unitTypeId} onValueChange={(value) => setUnitTypeId(value ?? "")}>
        <SelectTrigger>
          <SelectValue placeholder={t("admin.selectUnit")} />
        </SelectTrigger>
        <SelectContent>
          {units.map((unit) => (
            <SelectItem key={unit.id} value={unit.id}>
              {unit.code}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {selected ? <UnitTypeUpdateFields key={selected.id} unit={selected} /> : null}
    </AdminMutationCard>
  )
}

function UnitTypeUpdateFields({
  unit,
}: {
  unit: { id: string; displayName: string; itemClass: string }
}) {
  const { t } = useI18n()
  const { push } = useToast()
  const queryClient = useQueryClient()
  const [displayName, setDisplayName] = React.useState(unit.displayName)
  const [itemClass, setItemClass] = React.useState(unit.itemClass)
  const mutation = useMutation({
    mutationFn: () => referenceApi.updateUnitType(unit.id, { displayName, itemClass }),
    onSuccess: () => {
      push({ tone: "success", title: t("admin.updated") })
      void queryClient.invalidateQueries({ queryKey: ["unit-types"] })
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
      className="grid gap-2 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (displayName.trim() && itemClass.trim()) mutation.mutate()
      }}
    >
      <Input
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
        required
      />
      <Input value={itemClass} onChange={(event) => setItemClass(event.target.value)} required />
      <Button
        type="submit"
        disabled={mutation.isPending || !displayName.trim() || !itemClass.trim()}
      >
        {t("admin.save")}
      </Button>
    </form>
  )
}

function Aliases() {
  const { t } = useI18n()
  const [aliasPage, setAliasPage] = React.useState(1)
  const [profilePage, setProfilePage] = React.useState(1)
  const [aliasSort, setAliasSort] = React.useState("rawName:asc")
  const [profileSort, setProfileSort] = React.useState("code:asc")
  const aliases = useAliases({ page: aliasPage, pageSize: 50, sort: aliasSort })
  const profiles = useUnitProfiles({ page: profilePage, pageSize: 50, sort: profileSort })
  const units = useUnitTypes()

  const codeOf = new Map((units.data?.data ?? []).map((unit) => [unit.id, unit.code]))
  const unitItems = (units.data?.data ?? []).map((unit) => ({ value: unit.id, label: unit.code }))

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 xl:grid-cols-2">
        <AliasCreateForm units={unitItems} />
        <ProfileCreateForm units={unitItems} />
      </div>
      <Card className="gap-0 p-0">
        <MineCardHeader
          title={t("ref.aliases")}
          description={t("ref.aliasesDesc")}
          count={aliases.data?.meta.page?.totalItems ?? aliases.data?.data.length}
        />
        <div className="flex flex-col gap-2 p-4">
          <QueryState
            isPending={aliases.isPending}
            error={aliases.error}
            onRetry={() => void aliases.refetch()}
            skeleton={<CardSkeleton rows={4} />}
          >
            <DataTable
              rows={aliases.data?.data ?? []}
              getRowKey={(row) => row.id}
              pageSize={50}
              serverPagination={{
                page: aliasPage,
                totalItems: aliases.data?.meta.page?.totalItems ?? 0,
                onPageChange: setAliasPage,
                onSortChange: (next) => {
                  setAliasSort(next)
                  setAliasPage(1)
                },
              }}
              empty={<EmptyState title={t("table.noData")} />}
              columns={[
                {
                  key: "alias",
                  header: t("ref.aliases"),
                  sortValue: (row) => row.rawName,
                  cell: (row) => (
                    <AliasDiff
                      raw={row.rawName}
                      normalized={row.normalizedName}
                      candidate={codeOf.get(row.unitTypeId) ?? null}
                      reason={row.createdBy === null ? t("ref.aliasAuto") : t("ref.aliasManual")}
                    />
                  ),
                },
              ]}
            />
          </QueryState>
        </div>
      </Card>

      <Card className="gap-0 p-0">
        <MineCardHeader
          title={t("ref.profiles")}
          description={t("ref.profilesDesc")}
          count={profiles.data?.meta.page?.totalItems ?? profiles.data?.data.length}
        />
        <div className="p-4">
          <QueryState isPending={profiles.isPending} error={profiles.error}>
            <DataTable
              rows={profiles.data?.data ?? []}
              getRowKey={(row) => row.id}
              pageSize={50}
              serverPagination={{
                page: profilePage,
                totalItems: profiles.data?.meta.page?.totalItems ?? 0,
                onPageChange: setProfilePage,
                onSortChange: (next) => {
                  setProfileSort(next)
                  setProfilePage(1)
                },
              }}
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

function AliasCreateForm({ units }: { units: { value: string; label: string }[] }) {
  const { t } = useI18n()
  const { push } = useToast()
  const queryClient = useQueryClient()
  const [unitTypeId, setUnitTypeId] = React.useState("")
  const [rawName, setRawName] = React.useState("")
  const mutation = useMutation({
    mutationFn: () => referenceApi.createUnitTypeAlias(unitTypeId, rawName.trim()),
    onSuccess: () => {
      push({ tone: "success", title: t("admin.created") })
      setRawName("")
      void queryClient.invalidateQueries({ queryKey: ["aliases"] })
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
    <AdminMutationCard title={t("admin.createAlias")} description={t("admin.createAliasDesc")}>
      <form
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={(event) => {
          event.preventDefault()
          if (unitTypeId && rawName.trim()) mutation.mutate()
        }}
      >
        <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-xs font-medium">
          {t("unit.type")}
          <Select value={unitTypeId} onValueChange={(value) => setUnitTypeId(value ?? "")}>
            <SelectTrigger>
              <SelectValue placeholder={t("admin.selectUnit")} />
            </SelectTrigger>
            <SelectContent>
              {units.map((unit) => (
                <SelectItem key={unit.value} value={unit.value}>
                  {unit.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-xs font-medium">
          {t("admin.rawName")}
          <Input value={rawName} onChange={(event) => setRawName(event.target.value)} required />
        </label>
        <Button type="submit" disabled={mutation.isPending || !unitTypeId || !rawName.trim()}>
          {mutation.isPending ? <Spinner data-icon="inline-start" /> : null}
          {t("admin.create")}
        </Button>
      </form>
    </AdminMutationCard>
  )
}

function ProfileCreateForm({ units }: { units: { value: string; label: string }[] }) {
  const { t } = useI18n()
  const { push } = useToast()
  const queryClient = useQueryClient()
  const [unitTypeId, setUnitTypeId] = React.useState("")
  const [code, setCode] = React.useState("")
  const [pa, setPa] = React.useState("")
  const [ua, setUa] = React.useState("")
  const [flow, setFlow] = React.useState("")
  const mutation = useMutation({
    mutationFn: () =>
      referenceApi.createUnitTypeProfile(unitTypeId, {
        code: code.trim(),
        ...(pa ? { pa: Number(pa) } : {}),
        ...(ua ? { ua: Number(ua) } : {}),
        ...(flow ? { flowM3PerHr: Number(flow) } : {}),
      }),
    onSuccess: () => {
      push({ tone: "success", title: t("admin.created") })
      setCode("")
      setPa("")
      setUa("")
      setFlow("")
      void queryClient.invalidateQueries({ queryKey: ["unit-profiles"] })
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
    <AdminMutationCard title={t("admin.createProfile")} description={t("admin.createProfileDesc")}>
      <form
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
        onSubmit={(event) => {
          event.preventDefault()
          if (unitTypeId && code.trim()) mutation.mutate()
        }}
      >
        <label className="flex flex-col gap-1.5 text-xs font-medium">
          {t("unit.type")}
          <Select value={unitTypeId} onValueChange={(value) => setUnitTypeId(value ?? "")}>
            <SelectTrigger>
              <SelectValue placeholder={t("admin.selectUnit")} />
            </SelectTrigger>
            <SelectContent>
              {units.map((unit) => (
                <SelectItem key={unit.value} value={unit.value}>
                  {unit.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-medium">
          {t("ref.profileCode")}
          <Input value={code} onChange={(event) => setCode(event.target.value)} required />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-medium">
          PA
          <Input
            type="number"
            min="0.001"
            max="1"
            step="0.001"
            value={pa}
            onChange={(event) => setPa(event.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-medium">
          UA
          <Input
            type="number"
            min="0.001"
            max="1"
            step="0.001"
            value={ua}
            onChange={(event) => setUa(event.target.value)}
          />
        </label>
        <Button type="submit" disabled={mutation.isPending || !unitTypeId || !code.trim()}>
          {mutation.isPending ? <Spinner data-icon="inline-start" /> : null}
          {t("admin.create")}
        </Button>
      </form>
    </AdminMutationCard>
  )
}

function SpoTables() {
  const { t, locale } = useI18n()
  const [query, setQuery] = React.useState("")
  const [rangePage, setRangePage] = React.useState(1)
  const [availabilityPage, setAvailabilityPage] = React.useState(1)
  const [rangeSort, setRangeSort] = React.useState("unitTypeCode:asc")
  const [availabilitySort, setAvailabilitySort] = React.useState("activity:asc")
  const ranges = useFuelRanges({
    page: rangePage,
    pageSize: 50,
    search: query,
    sort: rangeSort,
  })
  const availability = useAvailability({
    page: availabilityPage,
    pageSize: 50,
    sort: availabilitySort,
  })

  const rows = ranges.data?.data ?? []
  const conflicted = rows.filter((range) => range.hasConflict)

  return (
    <div className="flex flex-col gap-4">
      <SpoMutationForms />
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
          count={ranges.data?.meta.page?.totalItems ?? rows.length}
        />
        <div className="flex flex-col gap-3 p-4">
          <SearchBox
            value={query}
            onChange={(value) => {
              setQuery(value)
              setRangePage(1)
            }}
          />
          <QueryState
            isPending={ranges.isPending}
            error={ranges.error}
            onRetry={() => void ranges.refetch()}
            skeleton={<CardSkeleton rows={5} />}
          >
            <DataTable
              rows={rows}
              getRowKey={(row) => row.id}
              pageSize={50}
              defaultSort={{ key: "code", direction: "asc" }}
              serverPagination={{
                page: rangePage,
                totalItems: ranges.data?.meta.page?.totalItems ?? rows.length,
                onPageChange: setRangePage,
                onSortChange: (next) => {
                  setRangeSort(next)
                  setRangePage(1)
                },
              }}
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
              pageSize={50}
              serverPagination={{
                page: availabilityPage,
                totalItems: availability.data?.meta.page?.totalItems ?? 0,
                onPageChange: setAvailabilityPage,
                onSortChange: (next) => {
                  setAvailabilitySort(next)
                  setAvailabilityPage(1)
                },
              }}
              columns={[
                {
                  key: "activity",
                  header: t("unit.activity"),
                  sortValue: (row) => row.activity,
                  cell: (row) => (
                    <span className="text-xs font-medium">{t(`activity.${row.activity}`)}</span>
                  ),
                },
                {
                  key: "pa",
                  header: "PA",
                  align: "right",
                  sortValue: (row) => row.pa,
                  cell: (row) => <span className="font-mono text-xs tabular-nums">{row.pa}</span>,
                },
                {
                  key: "ua",
                  header: "UA",
                  align: "right",
                  sortValue: (row) => row.ua,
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
                  sortValue: (row) => row.effectiveFrom,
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

function SpoMutationForms() {
  const { t } = useI18n()
  const { push } = useToast()
  const queryClient = useQueryClient()
  const units = useUnitTypes()
  const unitItems = (units.data?.data ?? []).map((unit) => ({ value: unit.id, label: unit.code }))
  const today = new Date().toISOString().slice(0, 10)
  const [rangeUnit, setRangeUnit] = React.useState("")
  const [low, setLow] = React.useState("")
  const [mid, setMid] = React.useState("")
  const [high, setHigh] = React.useState("")
  const [rangeDate, setRangeDate] = React.useState(today)
  const [activity, setActivity] = React.useState("loading")
  const [pa, setPa] = React.useState("")
  const [ua, setUa] = React.useState("")
  const [availabilityDate, setAvailabilityDate] = React.useState(today)
  const [productivityUnit, setProductivityUnit] = React.useState("")
  const [bcmPerHour, setBcmPerHour] = React.useState("")
  const [productivityDate, setProductivityDate] = React.useState(today)

  const notifyError = (error: unknown) =>
    push({
      tone: "danger",
      title: t("admin.failed"),
      body: error instanceof ApiError ? error.message : undefined,
      requestId: error instanceof ApiError ? error.requestId : undefined,
    })

  const fuelMutation = useMutation({
    mutationFn: () =>
      referenceApi.putFuelRange({
        unitTypeId: rangeUnit,
        lowLPerHr: Number(low),
        midLPerHr: Number(mid),
        highLPerHr: Number(high),
        effectiveFrom: rangeDate,
      }),
    onSuccess: () => {
      push({ tone: "success", title: t("admin.updated") })
      void queryClient.invalidateQueries({ queryKey: ["fuel-ranges"] })
    },
    onError: notifyError,
  })
  const availabilityMutation = useMutation({
    mutationFn: () =>
      referenceApi.putAvailability({
        activity,
        pa: Number(pa),
        ua: Number(ua),
        effectiveFrom: availabilityDate,
      }),
    onSuccess: () => {
      push({ tone: "success", title: t("admin.updated") })
      void queryClient.invalidateQueries({ queryKey: ["availability"] })
    },
    onError: notifyError,
  })
  const productivityMutation = useMutation({
    mutationFn: () =>
      referenceApi.putProductivity({
        unitTypeId: productivityUnit,
        bcmPerHour: Number(bcmPerHour),
        effectiveFrom: productivityDate,
      }),
    onSuccess: () => {
      push({ tone: "success", title: t("admin.updated") })
      void queryClient.invalidateQueries({ queryKey: ["unit-profiles"] })
    },
    onError: notifyError,
  })

  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <AdminMutationCard
        title={t("admin.updateFuelRange")}
        description={t("admin.effectDatedDesc")}
      >
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (rangeUnit && low && mid && high) fuelMutation.mutate()
          }}
        >
          <Select value={rangeUnit} onValueChange={(value) => setRangeUnit(value ?? "")}>
            <SelectTrigger>
              <SelectValue placeholder={t("admin.selectUnit")} />
            </SelectTrigger>
            <SelectContent>
              {unitItems.map((unit) => (
                <SelectItem key={unit.value} value={unit.value}>
                  {unit.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="grid grid-cols-3 gap-2">
            <Input
              aria-label="Low L/hr"
              type="number"
              step="0.01"
              placeholder="Low"
              value={low}
              onChange={(event) => setLow(event.target.value)}
              required
            />
            <Input
              aria-label="Mid L/hr"
              type="number"
              step="0.01"
              placeholder="Mid"
              value={mid}
              onChange={(event) => setMid(event.target.value)}
              required
            />
            <Input
              aria-label="High L/hr"
              type="number"
              step="0.01"
              placeholder="High"
              value={high}
              onChange={(event) => setHigh(event.target.value)}
              required
            />
          </div>
          <Input
            aria-label={t("ref.effectiveFrom")}
            type="date"
            value={rangeDate}
            onChange={(event) => setRangeDate(event.target.value)}
            required
          />
          <Button
            type="submit"
            disabled={fuelMutation.isPending || !rangeUnit || !low || !mid || !high}
          >
            {t("admin.save")}
          </Button>
        </form>
      </AdminMutationCard>

      <AdminMutationCard
        title={t("admin.updateAvailability")}
        description={t("admin.effectDatedDesc")}
      >
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (pa && ua) availabilityMutation.mutate()
          }}
        >
          <Select value={activity} onValueChange={(value) => setActivity(value ?? "loading")}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(["loading", "hauling", "supporting", "dewatering"] as const).map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`activity.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="grid grid-cols-2 gap-2">
            <Input
              aria-label="PA"
              type="number"
              min="0"
              max="1"
              step="0.001"
              placeholder="PA"
              value={pa}
              onChange={(event) => setPa(event.target.value)}
              required
            />
            <Input
              aria-label="UA"
              type="number"
              min="0"
              max="1"
              step="0.001"
              placeholder="UA"
              value={ua}
              onChange={(event) => setUa(event.target.value)}
              required
            />
          </div>
          <Input
            aria-label={t("ref.effectiveFrom")}
            type="date"
            value={availabilityDate}
            onChange={(event) => setAvailabilityDate(event.target.value)}
            required
          />
          <Button type="submit" disabled={availabilityMutation.isPending || !pa || !ua}>
            {t("admin.save")}
          </Button>
        </form>
      </AdminMutationCard>

      <AdminMutationCard
        title={t("admin.updateProductivity")}
        description={t("admin.effectDatedDesc")}
      >
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (productivityUnit && bcmPerHour) productivityMutation.mutate()
          }}
        >
          <Select
            value={productivityUnit}
            onValueChange={(value) => setProductivityUnit(value ?? "")}
          >
            <SelectTrigger>
              <SelectValue placeholder={t("admin.selectUnit")} />
            </SelectTrigger>
            <SelectContent>
              {unitItems.map((unit) => (
                <SelectItem key={unit.value} value={unit.value}>
                  {unit.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            aria-label={t("admin.bcmPerHour")}
            type="number"
            min="0"
            step="0.01"
            placeholder={t("admin.bcmPerHour")}
            value={bcmPerHour}
            onChange={(event) => setBcmPerHour(event.target.value)}
            required
          />
          <Input
            aria-label={t("ref.effectiveFrom")}
            type="date"
            value={productivityDate}
            onChange={(event) => setProductivityDate(event.target.value)}
            required
          />
          <Button
            type="submit"
            disabled={productivityMutation.isPending || !productivityUnit || !bcmPerHour}
          >
            {t("admin.save")}
          </Button>
        </form>
      </AdminMutationCard>
    </div>
  )
}

function Plans() {
  const { t } = useI18n()
  const contractors = useContractors()
  const [page, setPage] = React.useState(1)
  const [sort, setSort] = React.useState("month:desc")
  const plans = useMonthlyPlans({ page, pageSize: 50, sort })

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 xl:grid-cols-2">
        <MonthlyPlanCreateForm
          contractors={(contractors.data?.data ?? []).map((contractor) => ({
            value: contractor.id,
            label: contractor.code,
          }))}
        />
        <ProductionTargetForm />
        <PlanUnitsForm plans={plans.data?.data ?? []} />
      </div>
      <Card className="gap-0 p-0">
        <MineCardHeader
          title={t("ref.plans")}
          description={t("ref.plansDesc")}
          count={plans.data?.meta.page?.totalItems ?? plans.data?.data.length}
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
              pageSize={50}
              serverPagination={{
                page,
                totalItems: plans.data?.meta.page?.totalItems ?? 0,
                onPageChange: setPage,
                onSortChange: (next) => {
                  setSort(
                    next === "period:asc"
                      ? "month:asc"
                      : next === "period:desc"
                        ? "month:desc"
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
    </div>
  )
}

function PlanUnitsForm({
  plans,
}: {
  plans: { id: string; contractorName: string; year: number; month: number }[]
}) {
  const { t } = useI18n()
  const { push } = useToast()
  const queryClient = useQueryClient()
  const units = useUnitTypes()
  const [planId, setPlanId] = React.useState("")
  const [unitTypeId, setUnitTypeId] = React.useState("")
  const [plannedQty, setPlannedQty] = React.useState("")
  const current = useQuery({
    queryKey: ["monthly-plan-units", planId],
    queryFn: () => referenceApi.listMonthlyPlanUnits(planId),
    enabled: Boolean(planId),
  })
  const mutation = useMutation({
    mutationFn: () => {
      const existing = current.data?.data ?? []
      const next = [
        ...existing.filter((unit) => unit.unitTypeId !== unitTypeId),
        { unitTypeId, plannedQty: Number(plannedQty) },
      ]
      return referenceApi.replaceMonthlyPlanUnits(planId, next)
    },
    onSuccess: () => {
      push({ tone: "success", title: t("admin.updated") })
      setPlannedQty("")
      void queryClient.invalidateQueries({ queryKey: ["monthly-plan-units", planId] })
      void queryClient.invalidateQueries({ queryKey: ["monthly-plans"] })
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
      title={t("admin.updatePlanUnits")}
      description={t("admin.updatePlanUnitsDesc")}
    >
      <form
        className="grid gap-2 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (planId && unitTypeId && plannedQty) mutation.mutate()
        }}
      >
        <Select value={planId} onValueChange={(value) => setPlanId(value ?? "")}>
          <SelectTrigger>
            <SelectValue placeholder={t("admin.selectPlan")} />
          </SelectTrigger>
          <SelectContent>
            {plans.map((plan) => (
              <SelectItem key={plan.id} value={plan.id}>
                {plan.contractorName} · {plan.year}-{String(plan.month).padStart(2, "0")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={unitTypeId} onValueChange={(value) => setUnitTypeId(value ?? "")}>
          <SelectTrigger>
            <SelectValue placeholder={t("admin.selectUnit")} />
          </SelectTrigger>
          <SelectContent>
            {(units.data?.data ?? []).map((unit) => (
              <SelectItem key={unit.id} value={unit.id}>
                {unit.code}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type="number"
          min="0"
          step="1"
          placeholder={t("ref.plannedUnits")}
          value={plannedQty}
          onChange={(event) => setPlannedQty(event.target.value)}
          required
        />
        <Button
          type="submit"
          disabled={mutation.isPending || !planId || !unitTypeId || !plannedQty}
        >
          {t("admin.save")}
        </Button>
      </form>
    </AdminMutationCard>
  )
}

function MonthlyPlanCreateForm({
  contractors,
}: {
  contractors: { value: string; label: string }[]
}) {
  const { t } = useI18n()
  const { push } = useToast()
  const queryClient = useQueryClient()
  const [contractorId, setContractorId] = React.useState("")
  const [year, setYear] = React.useState(String(new Date().getFullYear()))
  const [month, setMonth] = React.useState(String(new Date().getMonth() + 1))
  const [target, setTarget] = React.useState("")
  const [distance, setDistance] = React.useState("")
  const mutation = useMutation({
    mutationFn: () =>
      referenceApi.createMonthlyPlan({
        contractorId,
        year: Number(year),
        month: Number(month),
        obTargetBcm: Number(target),
        haulDistanceKm: Number(distance),
      }),
    onSuccess: () => {
      push({ tone: "success", title: t("admin.created") })
      setTarget("")
      setDistance("")
      void queryClient.invalidateQueries({ queryKey: ["monthly-plans"] })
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
    <AdminMutationCard title={t("admin.createPlan")} description={t("admin.createPlanDesc")}>
      <form
        className="grid gap-2 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (contractorId && target && distance) mutation.mutate()
        }}
      >
        <Select
          value={contractorId}
          onValueChange={(value) => setContractorId(value === "all" ? "" : (value ?? ""))}
        >
          <SelectTrigger>
            <SelectValue placeholder={t("admin.selectContractor")} />
          </SelectTrigger>
          <SelectContent>
            {contractors.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          aria-label={t("ref.period")}
          type="number"
          min="1"
          max="12"
          placeholder={t("ref.period")}
          value={month}
          onChange={(event) => setMonth(event.target.value)}
          required
        />
        <Input
          aria-label="Year"
          type="number"
          min="2020"
          placeholder="Year"
          value={year}
          onChange={(event) => setYear(event.target.value)}
          required
        />
        <Input
          aria-label={t("ref.obTarget")}
          type="number"
          min="0"
          step="0.01"
          placeholder={t("ref.obTarget")}
          value={target}
          onChange={(event) => setTarget(event.target.value)}
          required
        />
        <Input
          aria-label={t("ref.haulDistance")}
          type="number"
          min="0"
          step="0.1"
          placeholder={t("ref.haulDistance")}
          value={distance}
          onChange={(event) => setDistance(event.target.value)}
          required
        />
        <Button
          type="submit"
          disabled={mutation.isPending || !contractorId || !target || !distance}
        >
          {t("admin.create")}
        </Button>
      </form>
    </AdminMutationCard>
  )
}

function ProductionTargetForm() {
  const { t } = useI18n()
  const { push } = useToast()
  const queryClient = useQueryClient()
  const [year, setYear] = React.useState(String(new Date().getFullYear()))
  const [target, setTarget] = React.useState("")
  const mutation = useMutation({
    mutationFn: () =>
      referenceApi.putProductionTarget({ year: Number(year), targetBcm: Number(target) }),
    onSuccess: () => {
      push({ tone: "success", title: t("admin.updated") })
      setTarget("")
      void queryClient.invalidateQueries({ queryKey: ["production-targets"] })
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
    <AdminMutationCard title={t("admin.updateTarget")} description={t("admin.effectDatedDesc")}>
      <form
        className="grid gap-2 sm:grid-cols-[minmax(0,10rem)_1fr_auto] sm:items-end"
        onSubmit={(event) => {
          event.preventDefault()
          if (year && target) mutation.mutate()
        }}
      >
        <label className="flex flex-col gap-1.5 text-xs font-medium">
          Year
          <Input
            type="number"
            value={year}
            onChange={(event) => setYear(event.target.value)}
            required
          />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-medium">
          {t("ref.obTarget")}
          <Input
            type="number"
            min="0"
            step="0.01"
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            required
          />
        </label>
        <Button type="submit" disabled={mutation.isPending || !year || !target}>
          {t("admin.save")}
        </Button>
      </form>
    </AdminMutationCard>
  )
}

function Prices() {
  const { t } = useI18n()
  const [page, setPage] = React.useState(1)
  const [sort, setSort] = React.useState("effectiveFrom:desc")
  const prices = useFuelPrices({ page, pageSize: 50, sort })

  return (
    <div className="flex flex-col gap-4">
      <FuelPriceCreateForm />
      <Card className="gap-0 p-0">
        <MineCardHeader
          title={t("ref.prices")}
          description={t("ref.pricesDesc")}
          count={prices.data?.meta.page?.totalItems ?? prices.data?.data.length}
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
              pageSize={50}
              serverPagination={{
                page,
                totalItems: prices.data?.meta.page?.totalItems ?? 0,
                onPageChange: setPage,
                onSortChange: (next) => {
                  setSort(next)
                  setPage(1)
                },
              }}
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
    </div>
  )
}

function FuelPriceCreateForm() {
  const { t } = useI18n()
  const { push } = useToast()
  const queryClient = useQueryClient()
  const contractors = useContractors()
  const [contractorId, setContractorId] = React.useState("")
  const [price, setPrice] = React.useState("")
  const [effectiveFrom, setEffectiveFrom] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  )
  const mutation = useMutation({
    mutationFn: () =>
      referenceApi.addFuelPrice({
        contractorId: contractorId || undefined,
        priceIdrPerLiter: Number(price),
        effectiveFrom,
      }),
    onSuccess: () => {
      push({ tone: "success", title: t("admin.created") })
      setPrice("")
      void queryClient.invalidateQueries({ queryKey: ["fuel-prices"] })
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
    <AdminMutationCard title={t("admin.createPrice")} description={t("admin.effectDatedDesc")}>
      <form
        className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
        onSubmit={(event) => {
          event.preventDefault()
          if (price) mutation.mutate()
        }}
      >
        <Select
          value={contractorId}
          onValueChange={(value) => setContractorId(value === "all" ? "" : (value ?? ""))}
        >
          <SelectTrigger>
            <SelectValue placeholder={t("ref.allContractors")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("ref.allContractors")}</SelectItem>
            {(contractors.data?.data ?? []).map((contractor) => (
              <SelectItem key={contractor.id} value={contractor.id}>
                {contractor.code}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type="number"
          min="0"
          step="0.01"
          placeholder={t("ref.price")}
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          required
        />
        <Input
          type="date"
          value={effectiveFrom}
          onChange={(event) => setEffectiveFrom(event.target.value)}
          required
        />
        <Button type="submit" disabled={mutation.isPending || !price}>
          {t("admin.create")}
        </Button>
      </form>
    </AdminMutationCard>
  )
}
