import * as React from "react"

import { Card } from "@/components/ui/card"
import { EmptyState } from "@/components/mine/empty-state"
import { MinePageHeader } from "@/components/mine/mine-page-header"
import { MineFilterBar } from "@/components/mine/filter-bar"
import type { Period } from "@/lib/period"
import { Inbox } from "@/lib/icons"
import { useI18n, type TranslationKey } from "@/i18n/i18n"

export function PlaceholderPage({
  titleKey,
  descriptionKey,
}: {
  titleKey: TranslationKey
  descriptionKey: TranslationKey
}) {
  const { t } = useI18n()
  const [query, setQuery] = React.useState("")
  const [period, setPeriod] = React.useState<Period>("all")

  return (
    <div className="flex flex-col gap-5">
      <MinePageHeader title={t(titleKey)} description={t(descriptionKey)} />
      <MineFilterBar
        query={query}
        onQueryChange={setQuery}
        period={period}
        onPeriodChange={setPeriod}
      />
      <Card className="p-0">
        <EmptyState
          icon={<Inbox />}
          title={t("page.soon.title")}
          hint={t("page.soon.body")}
          className="py-16"
        />
      </Card>
    </div>
  )
}
