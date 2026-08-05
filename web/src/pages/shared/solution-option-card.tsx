import { ConfidenceLabel } from "@/components/mine/confidence-label"
import { ProvenanceBadge } from "@/components/mine/provenance-badge"
import { InfoBlock } from "@/components/mine/readable-content"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card } from "@/components/ui/card"
import { useI18n } from "@/i18n/i18n"
import type { SolutionOption } from "@/lib/api"
import { formatBcm, formatCo2e, formatFr, formatIdr, formatSigned } from "@/lib/format"
import { TriangleAlert } from "@/lib/icons"

const CONFIDENCE_SCORE = { high: 0.9, medium: 0.65, low: 0.35 } as const

export function SolutionOptionCard({ option }: { option: SolutionOption }) {
  const { t, locale } = useI18n()

  return (
    <Card className="gap-0 p-0">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/80 bg-muted/35 p-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
            {t(`gap.lever.${option.lever}`)}
          </span>
          <span className="font-heading text-sm font-semibold">{option.summary}</span>
        </div>
        <ConfidenceLabel confidence={CONFIDENCE_SCORE[option.confidence]} />
      </div>

      <div className="flex flex-col gap-3 p-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Impact
            label={t("gap.deltaProduction")}
            value={formatSigned(option.impact.productionBcm, formatBcm, locale)}
            good={option.impact.productionBcm > 0}
          />
          <Impact
            label={t("gap.deltaFr")}
            value={formatSigned(option.impact.frLPerBcm, formatFr, locale)}
            good={option.impact.frLPerBcm < 0}
          />
          <Impact
            label={t("gap.deltaCost")}
            value={formatSigned(option.impact.costIdr, formatIdr, locale)}
            good={option.impact.costIdr < 0}
          />
          <Impact
            label={t("gap.deltaEmission")}
            value={formatSigned(option.impact.emissionKgCo2e, formatCo2e, locale)}
            good={option.impact.emissionKgCo2e < 0}
          />
        </div>

        <InfoBlock title={t("gap.formula")}>
          <code className="block overflow-x-auto font-mono text-2xs whitespace-pre">
            {option.formula}
          </code>
        </InfoBlock>

        <InfoBlock title={t("gap.inputs")}>
          <dl className="grid gap-1.5 sm:grid-cols-2">
            {Object.entries(option.inputs).map(([key, input]) => (
              <div key={key} className="flex items-baseline justify-between gap-2 text-xs">
                <dt className="text-muted-foreground">{key}</dt>
                <dd className="text-right">
                  <span className="font-mono tabular-nums">
                    {String(input.value)}
                    {input.unit ? ` ${input.unit}` : ""}
                  </span>
                  <span className="block text-2xs text-muted-foreground">{input.source}</span>
                </dd>
              </div>
            ))}
          </dl>
        </InfoBlock>

        <InfoBlock title={t("gap.assumptions")}>
          <ul className="list-inside list-disc space-y-0.5 text-xs">
            {option.assumptions.map((assumption) => (
              <li key={assumption}>{assumption}</li>
            ))}
          </ul>
        </InfoBlock>

        {option.sideEffects.length > 0 ? (
          <Alert variant="warning">
            <TriangleAlert />
            <AlertTitle>{t("gap.sideEffects")}</AlertTitle>
            <AlertDescription>
              <ul className="list-inside list-disc space-y-0.5">
                {option.sideEffects.map((effect) => (
                  <li key={effect}>{effect}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        ) : null}

        <ProvenanceBadge kind="derived" hint={t("gap.computedHint")} />
      </div>
    </Card>
  )
}

function Impact({ label, value, good }: { label: string; value: string; good: boolean }) {
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2">
      <div className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
        {label}
      </div>
      <div
        className={
          good
            ? "mt-0.5 font-mono text-sm font-semibold text-success-foreground tabular-nums"
            : "mt-0.5 font-mono text-sm font-semibold text-destructive tabular-nums"
        }
      >
        {value}
      </div>
    </div>
  )
}
