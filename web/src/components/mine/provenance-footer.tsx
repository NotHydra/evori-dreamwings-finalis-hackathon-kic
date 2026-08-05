import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { useI18n } from "@/i18n/i18n"
import type { Provenance } from "@/lib/api"
import { CircleAlert } from "@/lib/icons"
import { cn } from "@/lib/utils"

/** A figure without provenance cannot be defended in a claim dispute, so every screen shows it. */
export function ProvenanceFooter({
  provenance,
  className,
}: {
  provenance: Provenance | undefined
  className?: string
}) {
  const { t, formatNumber } = useI18n()
  if (!provenance) return null

  const denominator = provenance.denominatorBcm
  const coverage = provenance.batchCoveragePct
  const spo = provenance.spoVersion

  const facts = [
    {
      label: t("prov.denominator"),
      value: typeof denominator === "number" ? `${formatNumber(denominator)} BCM` : "-",
    },
    {
      label: t("prov.coverage"),
      value: typeof coverage === "number" ? `${formatNumber(coverage)}%` : "-",
    },
    { label: t("prov.spo"), value: spo ?? "-" },
    { label: t("prov.engine"), value: provenance.engineVersion },
  ]

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {provenance.provisional ? (
        <Alert variant="warning">
          <CircleAlert />
          <AlertTitle>{t("prov.provisional")}</AlertTitle>
          <AlertDescription>{t("prov.provisionalBody")}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-2xs text-muted-foreground">
        <span className="font-bold tracking-wide uppercase">{t("prov.title")}</span>
        {facts.map((fact) => (
          <span key={fact.label}>
            {fact.label}: <span className="font-mono tabular-nums">{fact.value}</span>
          </span>
        ))}
      </div>
    </div>
  )
}
