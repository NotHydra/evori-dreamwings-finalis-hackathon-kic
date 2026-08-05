import * as React from "react"

import { EmptyState } from "@/components/mine/empty-state"
import { MineFilterBar } from "@/components/mine/filter-bar"
import { MinePageHeader } from "@/components/mine/mine-page-header"
import { Card } from "@/components/ui/card"
import { type TranslationKey, useI18n } from "@/i18n/i18n"
import { Inbox } from "@/lib/icons"
import type { Period } from "@/lib/period"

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
