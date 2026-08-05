import { MineCardHeader } from "@/components/mine/mine-card-header"
import { MineStatusBadge } from "@/components/mine/mine-status-badge"
import { ProvenanceBadge } from "@/components/mine/provenance-badge"
import { QueryState } from "@/components/mine/query-state"
import { InfoBlock } from "@/components/mine/readable-content"
import { Card } from "@/components/ui/card"
import { useI18n } from "@/i18n/i18n"
import { useInsights } from "@/lib/api"
import { severityBadge } from "@/lib/domain-status"
import { Sparkles } from "@/lib/icons"

/**
 * Narrative over engine figures. The panel always states where the text came from, because a
 * cached insight and a deterministic fallback are not the same claim.
 */
export function InsightPanel({
  layer,
  scopeRef,
}: {
  layer: "batch" | "period" | "record"
  scopeRef: string
}) {
  const { t } = useI18n()
  const query = useInsights(layer, scopeRef)
  const insight = query.data?.data[0]

  return (
    <Card className="gap-0 p-0">
      <MineCardHeader
        title={t("insight.title")}
        description={t("insight.desc")}
        icon={<Sparkles />}
        action={
          insight ? (
            <ProvenanceBadge kind="llm" hint={t(`insight.source.${insight.source}`)} />
          ) : null
        }
      />
      <div className="p-4">
        <QueryState
          isPending={query.isPending}
          error={query.error}
          onRetry={() => void query.refetch()}
        >
          {insight ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <span className="font-heading text-sm font-semibold">{insight.headline}</span>
                <p className="text-xs leading-relaxed text-muted-foreground">{insight.diagnosis}</p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-2xs text-muted-foreground">{t("insight.primaryLever")}</span>
                <MineStatusBadge status="watch" dot={false}>
                  {t(`lever.${insight.primaryLever}`)}
                </MineStatusBadge>
              </div>

              <div className="flex flex-col gap-1.5">
                {insight.findings.map((finding) => {
                  const badge = severityBadge(finding.severity)
                  return (
                    <div
                      key={finding.observation}
                      className="flex items-start gap-2 rounded-lg border border-border p-2.5"
                    >
                      <MineStatusBadge status={badge.status} dot={false}>
                        {t(badge.labelKey)}
                      </MineStatusBadge>
                      <span className="text-xs">{finding.observation}</span>
                    </div>
                  )
                })}
              </div>

              <InfoBlock title={t("insight.checks")}>
                <ul className="list-inside list-disc space-y-0.5">
                  {insight.recommendedChecks.map((check) => (
                    <li key={check}>{check}</li>
                  ))}
                </ul>
              </InfoBlock>

              {insight.caveats.length > 0 ? (
                <p className="text-2xs text-muted-foreground">{insight.caveats.join(" · ")}</p>
              ) : null}
            </div>
          ) : null}
        </QueryState>
      </div>
    </Card>
  )
}
