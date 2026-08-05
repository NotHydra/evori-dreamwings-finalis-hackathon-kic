import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useI18n } from "@/i18n/i18n"
import type { Period } from "@/lib/period"

/** The UI quick filter. Translation into API parameters happens in lib/api/period.ts. */
export function PeriodFilter({
  value,
  onChange,
  className,
}: {
  value: Period
  onChange: (period: Period) => void
  className?: string
}) {
  const { t } = useI18n()

  const items = [
    { value: "shift", label: t("filter.thisShift") },
    { value: "today", label: t("filter.today") },
    { value: "7d", label: t("filter.last7d") },
    { value: "month", label: t("filter.thisMonth") },
    { value: "all", label: t("filter.allTime") },
  ]

  return (
    <Select items={items} value={value} onValueChange={(v) => onChange(v as Period)}>
      <SelectTrigger size="sm" aria-label={t("filter.period")} className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
