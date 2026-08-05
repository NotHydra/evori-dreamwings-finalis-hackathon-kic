import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useI18n } from "@/i18n/i18n"
import { Bell, type LucideIcon } from "@/lib/icons"
import { cn } from "@/lib/utils"

type Tone = "critical" | "warning" | "info"

export type Notification = {
  id: string
  icon: LucideIcon
  tone: Tone
  title: string
  subtitle: string
  time: string
  unread: boolean
}

const TONE: Record<Tone, string> = {
  critical: "border border-destructive-border bg-destructive-subtle text-destructive-text",
  warning: "border border-warning-border bg-warning-subtle text-warning-foreground",
  info: "border border-info-border bg-info-subtle text-info-foreground",
}

export function NotificationCenter({
  items = [],
  onItemClick,
  onMarkAllRead,
}: {
  items?: Notification[]
  onItemClick?: (id: string) => void
  onMarkAllRead?: () => void
}) {
  const { t } = useI18n()
  const unread = items.filter((n) => n.unread).length

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            className="relative size-9 shadow-sm"
            aria-label={t("notif.title")}
          />
        }
      >
        <Bell />
        {unread > 0 && (
          <span className="absolute top-1 right-1 size-1.5 rounded-full bg-signal ring-2 ring-background" />
        )}
      </PopoverTrigger>

      <PopoverContent align="end" sideOffset={8} className="w-80 gap-0 p-0">
        <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
          <PopoverTitle className="text-sm font-semibold">{t("notif.title")}</PopoverTitle>
          {unread > 0 && (
            <span className="rounded-full bg-signal/10 px-2 py-0.5 text-2xs font-bold text-signal">
              {t("notif.new", { count: unread })}
            </span>
          )}
        </div>

        <ScrollArea className="h-80">
          {items.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">
              {t("notif.empty")}
            </p>
          ) : null}
          {items.map((n) => {
            const Icon = n.icon
            return (
              <Button
                key={n.id}
                type="button"
                variant="ghost"
                onClick={() => {
                  onItemClick?.(n.id)
                }}
                className={cn(
                  "h-auto w-full justify-start gap-2.5 rounded-none px-3 py-2.5 text-left whitespace-normal shadow-none hover:bg-muted/50",
                  n.unread && "bg-muted/30"
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg",
                    TONE[n.tone]
                  )}
                >
                  <Icon className="size-3.5" aria-hidden />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm font-medium">{n.title}</span>
                  <span className="truncate text-xs text-muted-foreground">{n.subtitle}</span>
                </div>
                <span className="shrink-0 font-mono text-2xs text-muted-foreground">{n.time}</span>
              </Button>
            )
          })}
        </ScrollArea>

        {items.length > 0 && onMarkAllRead ? (
          <div className="border-t border-border px-3 py-2">
            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              disabled={unread === 0}
              onClick={onMarkAllRead}
            >
              {t("notif.markAllRead")}
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
