import type { ReactNode } from "react"

import { MineCardHeader } from "@/components/mine/mine-card-header"
import { Card } from "@/components/ui/card"

interface AdminMutationCardProps {
  title: string
  description: string
  children: ReactNode
}

export function AdminMutationCard({ title, description, children }: AdminMutationCardProps) {
  return (
    <Card className="gap-0 p-0">
      <MineCardHeader title={title} description={description} />
      <div className="p-4">{children}</div>
    </Card>
  )
}
