import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useI18n } from "@/i18n/i18n"
import { useContractors } from "@/lib/api"

export function ContractorFilter({
  value,
  onChange,
  className,
}: {
  value: string
  onChange: (contractorId: string) => void
  className?: string
}) {
  const { t } = useI18n()
  const contractors = useContractors()

  const items = [
    { value: "all", label: t("filter.allContractors") },
    ...(contractors.data?.data ?? []).map((contractor) => ({
      value: contractor.id,
      label: contractor.code,
    })),
  ]

  return (
    <Select items={items} value={value} onValueChange={(v) => onChange(v as string)}>
      <SelectTrigger size="sm" aria-label={t("filter.allContractors")} className={className}>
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
