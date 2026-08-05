import * as React from "react"

import { DataTable } from "@/components/mine/data-table"
import { EmptyState } from "@/components/mine/empty-state"
import { MineCardHeader } from "@/components/mine/mine-card-header"
import { MinePageHeader } from "@/components/mine/mine-page-header"
import { MineStatusBadge } from "@/components/mine/mine-status-badge"
import { CardSkeleton, QueryState } from "@/components/mine/query-state"
import { InfoBlock } from "@/components/mine/readable-content"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useI18n } from "@/i18n/i18n"
import { useApiTokens, useSettings, useUsers } from "@/lib/api"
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
  const settings = useSettings()
  const rows = settings.data?.data ?? []

  const emissionFactor = rows.find((row) => row.key === "emission_factor_kg_co2e_per_liter")

  return (
    <div className="flex flex-col gap-4">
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
          count={rows.length}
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

function Users() {
  const { t } = useI18n()
  const users = useUsers()

  return (
    <Card className="gap-0 p-0">
      <MineCardHeader
        title={t("settings.users")}
        description={t("settings.usersDesc")}
        count={users.data?.data.length}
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
            ]}
          />
        </QueryState>
      </div>
    </Card>
  )
}

function Tokens() {
  const { t } = useI18n()
  const tokens = useApiTokens()

  return (
    <div className="flex flex-col gap-4">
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
          count={tokens.data?.data.length}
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
              ]}
            />
          </QueryState>
        </div>
      </Card>
    </div>
  )
}
