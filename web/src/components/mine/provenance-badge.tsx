import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useI18n } from "@/i18n/i18n"
import type { TranslationKey } from "@/i18n/translations"
import type { ProvenanceKind } from "@/lib/domain"
import { cn } from "@/lib/utils"

// Encoding never rests on colour alone: each kind carries its own glyph and word.
const KIND: Record<ProvenanceKind, { className: string; mark: string; labelKey: TranslationKey }> =
  {
    measured: {
      className: "border-border bg-muted text-muted-foreground",
      mark: "•",
      labelKey: "prov.measured",
    },
    derived: {
      className: "border-info/30 bg-info-subtle text-info-foreground",
      mark: "ƒ",
      labelKey: "prov.derived",
    },
    baseline: {
      className: "border-border bg-transparent text-muted-foreground",
      mark: "···",
      labelKey: "prov.baseline",
    },
    forecast: {
      className: "border-warning/30 bg-warning-subtle text-warning-foreground",
      mark: "~",
      labelKey: "prov.forecast",
    },
    simulated: {
      className: "border-signal/25 bg-signal/10 text-signal",
      mark: "≈",
      labelKey: "prov.simulated",
    },
    llm: {
      className: "border-info/30 bg-info-subtle text-info-foreground",
      mark: "✦",
      labelKey: "prov.llm",
    },
  }

export function ProvenanceBadge({
  kind,
  hint,
  className,
}: {
  kind: ProvenanceKind
  /** Extra detail such as the method or the fitting window. */
  hint?: string
  className?: string
}) {
  const { t } = useI18n()
  const spec = KIND[kind]
  const label = t(spec.labelKey)

  const badge = (
    <Badge className={cn("gap-1 font-semibold", spec.className, className)}>
      <span aria-hidden className="font-mono leading-none">
        {spec.mark}
      </span>
      {label}
    </Badge>
  )

  if (!hint) return badge

  return (
    <Tooltip>
      <TooltipTrigger render={badge} />
      <TooltipContent>{hint}</TooltipContent>
    </Tooltip>
  )
}
