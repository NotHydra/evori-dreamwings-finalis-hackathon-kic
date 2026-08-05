import { useMutation, useQueryClient } from "@tanstack/react-query"

import { useI18n } from "@/i18n/i18n"
import {
  type Notification as ApiNotification,
  queryKeys,
  referenceApi,
  useNotifications,
} from "@/lib/api"
import { Bell, CircleAlert, CircleCheck, type LucideIcon, TriangleAlert } from "@/lib/icons"

import { type Notification as CenterNotification, NotificationCenter } from "./notification-center"

const TYPE_ICON: Record<string, LucideIcon> = {
  threshold_breach: TriangleAlert,
  new_exception: CircleAlert,
  coverage_gap: CircleAlert,
  batch_complete: CircleCheck,
}

/** Connects the presentational NotificationCenter to /notifications and the read-state mutation. */
export function ConnectedNotificationCenter() {
  const { formatTime } = useI18n()
  const queryClient = useQueryClient()
  const query = useNotifications()
  const notifications = query.data?.data ?? []

  const markRead = useMutation({
    mutationFn: (id: string) => referenceApi.markNotificationRead(id),
    onSuccess: (_, id) => {
      updateCache(queryClient, [id])
    },
  })

  const markAllRead = useMutation({
    mutationFn: async (ids: string[]) => {
      await Promise.all(ids.map((id) => referenceApi.markNotificationRead(id)))
      return ids
    },
    onSuccess: (ids) => {
      updateCache(queryClient, ids)
    },
  })

  const items: CenterNotification[] = notifications.map((n) => toCenterItem(n, formatTime))

  return (
    <NotificationCenter
      items={items}
      onItemClick={(id) => {
        const target = notifications.find((n) => n.id === id)
        if (target && target.readAt === null) markRead.mutate(id)
      }}
      onMarkAllRead={() => {
        const unreadIds = notifications.filter((n) => n.readAt === null).map((n) => n.id)
        if (unreadIds.length > 0) markAllRead.mutate(unreadIds)
      }}
    />
  )
}

function toCenterItem(
  n: ApiNotification,
  formatTime: (date: Date, options?: Intl.DateTimeFormatOptions) => string
): CenterNotification {
  return {
    id: n.id,
    icon: TYPE_ICON[n.type] ?? Bell,
    tone: n.severity,
    title: n.title,
    subtitle: n.body ?? "",
    time: formatTime(new Date(n.createdAt), { hour: "2-digit", minute: "2-digit" }),
    unread: n.readAt === null,
  }
}

function updateCache(queryClient: ReturnType<typeof useQueryClient>, readIds: string[]): void {
  queryClient.setQueryData(
    queryKeys.notifications(),
    (
      current: { data: ApiNotification[]; meta: unknown } | undefined
    ): { data: ApiNotification[]; meta: unknown } | undefined => {
      if (!current) return current
      const now = new Date().toISOString()
      return {
        ...current,
        data: current.data.map((n) => (readIds.includes(n.id) ? { ...n, readAt: now } : n)),
      }
    }
  )
}
