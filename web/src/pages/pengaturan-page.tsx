import { useMutation, useQueryClient } from "@tanstack/react-query"
import * as React from "react"

import { AdminMutationCard } from "@/components/mine/admin-mutation-card"
import { DataTable } from "@/components/mine/data-table"
import { EmptyState } from "@/components/mine/empty-state"
import { MineCardHeader } from "@/components/mine/mine-card-header"
import { MinePageHeader } from "@/components/mine/mine-page-header"
import { MineStatusBadge } from "@/components/mine/mine-status-badge"
import { CardSkeleton, QueryState } from "@/components/mine/query-state"
import { InfoBlock } from "@/components/mine/readable-content"
import { useToast } from "@/components/mine/toast"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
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
  useApiTokens,
  useContractors,
  useSettings,
  useUsers,
} from "@/lib/api"
import { CircleCheck, Lock, ShieldCheck, User } from "@/lib/icons"

type Section = "settings" | "users" | "tokens"

/** Keys whose value is a share rather than a plain number. */
const RATIO_KEYS = new Set([
  "coverage_floor",
  "production_mismatch_tolerance",
  "alias_auto_map_threshold",
  "alias_review_threshold",
])

export function PengaturanPage() {
  const { t } = useI18n()
  const [section, setSection] = React.useState<Section>("settings")

  return (
    <div className="flex flex-col gap-5">
      <MinePageHeader title={t("nav.pengaturan")} description={t("page.pengaturan.desc")} />

      <Tabs value={section} onValueChange={(value) => setSection(value as Section)}>
        <TabsList variant="line">
          <TabsTrigger value="settings">{t("settings.parameters")}</TabsTrigger>
          <TabsTrigger value="users">{t("settings.users")}</TabsTrigger>
          <TabsTrigger value="tokens">{t("settings.tokens")}</TabsTrigger>
        </TabsList>
      </Tabs>

      {section === "settings" ? <Parameters /> : null}
      {section === "users" ? <Users /> : null}
      {section === "tokens" ? <Tokens /> : null}
    </div>
  )
}

function Parameters() {
  const { t, locale } = useI18n()
  const [page, setPage] = React.useState(1)
  const [sort, setSort] = React.useState("effectiveFrom:desc")
  const settings = useSettings({ page, pageSize: 50, sort })
  const rows = settings.data?.data ?? []

  const emissionFactor = rows.find((row) => row.key === "emission_factor_kg_co2e_per_liter")

  return (
    <div className="flex flex-col gap-4">
      <SettingForm />
      {emissionFactor ? (
        <Card className="gap-0 p-0">
          <MineCardHeader
            title={t("settings.emissionFactor")}
            description={t("settings.emissionFactorDesc")}
          />
          <div className="flex flex-col gap-3 p-4">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold tabular-nums">
                {String(emissionFactor.value)}
              </span>
              <span className="text-sm text-muted-foreground">kg CO₂e / L</span>
            </div>
            <InfoBlock title={t("settings.citation")}>
              <p className="text-xs">{emissionFactor.sourceNote ?? t("settings.noCitation")}</p>
            </InfoBlock>
            <p className="text-2xs text-muted-foreground">{t("settings.effectDated")}</p>
          </div>
        </Card>
      ) : null}

      <Card className="gap-0 p-0">
        <MineCardHeader
          title={t("settings.parameters")}
          description={t("settings.parametersDesc")}
          count={settings.data?.meta.page?.totalItems ?? rows.length}
        />
        <div className="p-4">
          <QueryState
            isPending={settings.isPending}
            error={settings.error}
            onRetry={() => void settings.refetch()}
            skeleton={<CardSkeleton rows={5} />}
          >
            <DataTable
              rows={rows}
              getRowKey={(row) => row.key}
              pageSize={50}
              serverPagination={{
                page,
                totalItems: settings.data?.meta.page?.totalItems ?? rows.length,
                onPageChange: setPage,
                onSortChange: (next) => {
                  setSort(next)
                  setPage(1)
                },
              }}
              empty={<EmptyState title={t("table.noData")} />}
              columns={[
                {
                  key: "key",
                  header: t("settings.key"),
                  sortValue: (row) => row.key,
                  cell: (row) => <span className="font-mono text-xs">{row.key}</span>,
                },
                {
                  key: "value",
                  header: t("settings.value"),
                  align: "right",
                  cell: (row) => (
                    <span className="font-mono text-xs font-medium tabular-nums">
                      {RATIO_KEYS.has(row.key) && typeof row.value === "number"
                        ? `${(row.value * 100).toLocaleString(locale, { maximumFractionDigits: 1 })}%`
                        : String(row.value)}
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

function SettingForm() {
  const { t } = useI18n()
  const { push } = useToast()
  const queryClient = useQueryClient()
  const [key, setKey] = React.useState("")
  const [value, setValue] = React.useState("")
  const [effectiveFrom, setEffectiveFrom] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  )
  const mutation = useMutation({
    mutationFn: () =>
      referenceApi.putSetting({ key: key.trim(), value: parseSettingValue(value), effectiveFrom }),
    onSuccess: () => {
      push({ tone: "success", title: t("admin.updated") })
      setKey("")
      setValue("")
      void queryClient.invalidateQueries({ queryKey: ["settings"] })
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
    <AdminMutationCard title={t("admin.updateSetting")} description={t("admin.updateSettingDesc")}>
      <form
        className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] sm:items-end"
        onSubmit={(event) => {
          event.preventDefault()
          if (key.trim() && value.trim()) mutation.mutate()
        }}
      >
        <label className="flex flex-col gap-1.5 text-xs font-medium">
          {t("settings.key")}
          <Input value={key} onChange={(event) => setKey(event.target.value)} required />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-medium">
          {t("settings.value")}
          <Input value={value} onChange={(event) => setValue(event.target.value)} required />
        </label>
        <Input
          aria-label={t("ref.effectiveFrom")}
          type="date"
          value={effectiveFrom}
          onChange={(event) => setEffectiveFrom(event.target.value)}
          required
        />
        <Button type="submit" disabled={mutation.isPending || !key.trim() || !value.trim()}>
          {mutation.isPending ? <Spinner data-icon="inline-start" /> : null}
          {t("admin.save")}
        </Button>
      </form>
    </AdminMutationCard>
  )
}

function parseSettingValue(value: string): unknown {
  if (value === "true") return true
  if (value === "false") return false
  const number = Number(value)
  if (value.trim() !== "" && Number.isFinite(number)) return number
  try {
    return JSON.parse(value) as unknown
  } catch {
    return value
  }
}

function Users() {
  const { t } = useI18n()
  const [page, setPage] = React.useState(1)
  const [sort, setSort] = React.useState("email:asc")
  const users = useUsers({ page, pageSize: 50, sort })

  return (
    <div className="flex flex-col gap-4">
      <UserCreateForm />
      <Card className="gap-0 p-0">
        <MineCardHeader
          title={t("settings.users")}
          description={t("settings.usersDesc")}
          count={users.data?.meta.page?.totalItems ?? users.data?.data.length}
        />
        <div className="p-4">
          <QueryState
            isPending={users.isPending}
            error={users.error}
            onRetry={() => void users.refetch()}
            skeleton={<CardSkeleton rows={3} />}
          >
            <DataTable
              rows={users.data?.data ?? []}
              getRowKey={(row) => row.id}
              pageSize={50}
              serverPagination={{
                page,
                totalItems: users.data?.meta.page?.totalItems ?? 0,
                onPageChange: setPage,
                onSortChange: (next) => {
                  setSort(next)
                  setPage(1)
                },
              }}
              empty={<EmptyState title={t("table.noData")} />}
              columns={[
                {
                  key: "name",
                  header: t("settings.fullName"),
                  sortValue: (row) => row.fullName,
                  cell: (row) => <span className="text-xs font-medium">{row.fullName}</span>,
                },
                {
                  key: "email",
                  header: t("login.email"),
                  sortValue: (row) => row.email,
                  cell: (row) => (
                    <span className="font-mono text-2xs text-muted-foreground">{row.email}</span>
                  ),
                },
                {
                  key: "role",
                  header: t("role.title"),
                  sortValue: (row) => row.role,
                  cell: (row) => (
                    <MineStatusBadge
                      status="draft"
                      dot={false}
                      icon={<User aria-hidden />}
                      className="h-8 px-3 text-sm"
                    >
                      {row.role === "admin" ? t("role.admin") : t("settings.operator")}
                    </MineStatusBadge>
                  ),
                },
                {
                  key: "active",
                  header: t("common.status"),
                  sortValue: (row) => (row.isActive ? 1 : 0),
                  cell: (row) => (
                    <MineStatusBadge
                      status={row.isActive ? "normal" : "draft"}
                      icon={row.isActive ? <CircleCheck aria-hidden /> : undefined}
                      className="h-8 px-3 text-sm"
                    >
                      {row.isActive ? t("settings.active") : t("settings.inactive")}
                    </MineStatusBadge>
                  ),
                },
                {
                  key: "lastLogin",
                  header: t("settings.lastLogin"),
                  sortValue: (row) => row.lastLoginAt,
                  cell: (row) => (
                    <span className="font-mono text-2xs text-muted-foreground">
                      {row.lastLoginAt?.slice(0, 16).replace("T", " ") ?? "-"}
                    </span>
                  ),
                },
                {
                  key: "action",
                  header: t("common.action"),
                  cell: (row) => <UserActiveAction userId={row.id} active={row.isActive} />,
                },
              ]}
            />
          </QueryState>
        </div>
      </Card>
    </div>
  )
}

function UserCreateForm() {
  const { t } = useI18n()
  const { push } = useToast()
  const queryClient = useQueryClient()
  const [email, setEmail] = React.useState("")
  const [fullName, setFullName] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [role, setRole] = React.useState<"admin" | "operator">("operator")
  const mutation = useMutation({
    mutationFn: () => referenceApi.createUser({ email, fullName, password, role }),
    onSuccess: () => {
      push({ tone: "success", title: t("admin.created") })
      setEmail("")
      setFullName("")
      setPassword("")
      void queryClient.invalidateQueries({ queryKey: ["users"] })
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
    <AdminMutationCard title={t("admin.createUser")} description={t("admin.createUserDesc")}>
      <form
        className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
        onSubmit={(event) => {
          event.preventDefault()
          if (email && fullName && password.length >= 12) mutation.mutate()
        }}
      >
        <Input
          type="email"
          aria-label={t("login.email")}
          placeholder={t("login.email")}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <Input
          aria-label={t("settings.fullName")}
          placeholder={t("settings.fullName")}
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          required
        />
        <Input
          type="password"
          aria-label={t("login.password")}
          placeholder={t("login.password")}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          minLength={12}
          required
        />
        <Select
          value={role}
          onValueChange={(value) => setRole((value as "admin" | "operator") ?? "operator")}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="operator">{t("settings.operator")}</SelectItem>
            <SelectItem value="admin">{t("role.admin")}</SelectItem>
          </SelectContent>
        </Select>
        <Button
          type="submit"
          disabled={mutation.isPending || !email || !fullName || password.length < 12}
        >
          {t("admin.create")}
        </Button>
      </form>
    </AdminMutationCard>
  )
}

function UserActiveAction({ userId, active }: { userId: string; active: boolean }) {
  const { t } = useI18n()
  const { push } = useToast()
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => referenceApi.updateUser(userId, { isActive: !active }),
    onSuccess: () => {
      push({ tone: "success", title: t("admin.updated") })
      void queryClient.invalidateQueries({ queryKey: ["users"] })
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
    <Button
      variant="outline"
      size="sm"
      disabled={mutation.isPending}
      onClick={() => mutation.mutate()}
    >
      {active ? t("settings.deactivate") : t("settings.activate")}
    </Button>
  )
}

function Tokens() {
  const { t } = useI18n()
  const [page, setPage] = React.useState(1)
  const [sort, setSort] = React.useState("name:asc")
  const tokens = useApiTokens({ page, pageSize: 50, sort })

  return (
    <div className="flex flex-col gap-4">
      <TokenIssueForm />
      <Alert variant="info">
        <Lock />
        <AlertTitle>{t("settings.tokenScope")}</AlertTitle>
        <AlertDescription>{t("settings.tokenScopeBody")}</AlertDescription>
      </Alert>

      <Card className="gap-0 p-0">
        <MineCardHeader
          title={t("settings.tokens")}
          description={t("settings.tokensDesc")}
          icon={<ShieldCheck />}
          count={tokens.data?.meta.page?.totalItems ?? tokens.data?.data.length}
        />
        <div className="p-4">
          <QueryState
            isPending={tokens.isPending}
            error={tokens.error}
            onRetry={() => void tokens.refetch()}
            skeleton={<CardSkeleton rows={2} />}
          >
            <DataTable
              rows={tokens.data?.data ?? []}
              getRowKey={(row) => row.id}
              pageSize={50}
              serverPagination={{
                page,
                totalItems: tokens.data?.meta.page?.totalItems ?? 0,
                onPageChange: setPage,
                onSortChange: (next) => {
                  setSort(next)
                  setPage(1)
                },
              }}
              empty={<EmptyState title={t("table.noData")} />}
              columns={[
                {
                  key: "name",
                  header: t("settings.tokenName"),
                  sortValue: (row) => row.name,
                  cell: (row) => <span className="text-xs font-medium">{row.name}</span>,
                },
                {
                  key: "contractor",
                  header: t("fr.contractor"),
                  sortValue: (row) => row.contractorName,
                  cell: (row) => <span className="text-xs">{row.contractorName}</span>,
                },
                {
                  key: "lastUsed",
                  header: t("settings.lastUsed"),
                  sortValue: (row) => row.lastUsedAt,
                  cell: (row) => (
                    <span className="font-mono text-2xs text-muted-foreground">
                      {row.lastUsedAt?.slice(0, 16).replace("T", " ") ?? "-"}
                    </span>
                  ),
                },
                {
                  key: "status",
                  header: t("common.status"),
                  sortValue: (row) => (row.revokedAt === null ? 1 : 0),
                  cell: (row) => (
                    <MineStatusBadge status={row.revokedAt === null ? "normal" : "critical"}>
                      {row.revokedAt === null ? t("settings.active") : t("settings.revoked")}
                    </MineStatusBadge>
                  ),
                },
                {
                  key: "action",
                  header: t("common.action"),
                  cell: (row) => (
                    <TokenRevokeAction tokenId={row.id} revoked={row.revokedAt !== null} />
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

function TokenIssueForm() {
  const { t } = useI18n()
  const { push } = useToast()
  const contractors = useContractors()
  const [contractorId, setContractorId] = React.useState("")
  const [name, setName] = React.useState("")
  const [secret, setSecret] = React.useState<string | null>(null)
  const mutation = useMutation({
    mutationFn: () => referenceApi.issueApiToken({ contractorId, name: name.trim() }),
    onSuccess: ({ data }) => {
      setSecret(data.token)
      setName("")
      push({ tone: "success", title: t("admin.tokenIssued") })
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
    <AdminMutationCard title={t("admin.issueToken")} description={t("admin.issueTokenDesc")}>
      <form
        className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
        onSubmit={(event) => {
          event.preventDefault()
          if (contractorId && name.trim()) mutation.mutate()
        }}
      >
        <Select value={contractorId} onValueChange={(value) => setContractorId(value ?? "")}>
          <SelectTrigger>
            <SelectValue placeholder={t("admin.selectContractor")} />
          </SelectTrigger>
          <SelectContent>
            {(contractors.data?.data ?? []).map((contractor) => (
              <SelectItem key={contractor.id} value={contractor.id}>
                {contractor.code}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          aria-label={t("settings.tokenName")}
          placeholder={t("settings.tokenName")}
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
        <Button type="submit" disabled={mutation.isPending || !contractorId || !name.trim()}>
          {mutation.isPending ? <Spinner data-icon="inline-start" /> : null}
          {t("admin.issue")}
        </Button>
      </form>
      {secret ? (
        <Alert variant="warning" className="mt-3">
          <ShieldCheck />
          <AlertTitle>{t("admin.tokenOnce")}</AlertTitle>
          <AlertDescription>
            <code className="font-mono text-xs break-all">{secret}</code>
          </AlertDescription>
        </Alert>
      ) : null}
    </AdminMutationCard>
  )
}

function TokenRevokeAction({ tokenId, revoked }: { tokenId: string; revoked: boolean }) {
  const { t } = useI18n()
  const { push } = useToast()
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => referenceApi.revokeApiToken(tokenId),
    onSuccess: () => {
      push({ tone: "success", title: t("admin.updated") })
      void queryClient.invalidateQueries({ queryKey: ["api-tokens"] })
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
    <Button
      variant="outline"
      size="sm"
      disabled={revoked || mutation.isPending}
      onClick={() => mutation.mutate()}
    >
      {t("settings.revoke")}
    </Button>
  )
}
