import { type Notification, NotificationCenter } from "@/components/mine/notification-center"
import { Database, Fuel, TriangleAlert } from "@/lib/icons"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, type PropSpec } from "../../primitives"
import { DocSection } from "../doc-section"

const PROPS: PropSpec[] = [{ name: "items", type: "Notification[]", default: "[]" }]

const ITEMS: Notification[] = [
  {
    id: "n1",
    icon: TriangleAlert,
    tone: "warning",
    title: "Fuel ratio hauling naik",
    subtitle: "0.7028 L/BCM, 12 persen di atas acuan periode lalu",
    time: "4 menit lalu",
    unread: true,
  },
  {
    id: "n2",
    icon: Database,
    tone: "info",
    title: "Data referensi diperbarui",
    subtitle: "Tabel unit type periode 2026 termuat",
    time: "1 jam lalu",
    unread: true,
  },
  {
    id: "n3",
    icon: Fuel,
    tone: "info",
    title: "Rekap periode siap",
    subtitle: "Total fuel ratio 1.6384 L/BCM",
    time: "Kemarin",
    unread: false,
  },
]

export function NotificationsSection() {
  const { entries } = useCopy().sections["status-notifications"]
  const labels = useEntryLabels()

  return (
    <DocSection id="status-notifications" group="status">
      <ComponentEntry
        name="NotificationCenter"
        purpose={entries.NotificationCenter}
        importPath="@/components/mine/notification-center"
        props={PROPS}
        labels={labels}
      >
        <NotificationCenter items={ITEMS} />
      </ComponentEntry>
    </DocSection>
  )
}
