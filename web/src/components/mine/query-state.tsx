import * as React from "react"

import { EmptyState } from "@/components/mine/empty-state"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useI18n } from "@/i18n/i18n"
import { ApiError, ContractError } from "@/lib/api"
import { CircleAlert } from "@/lib/icons"
import { cn } from "@/lib/utils"

/**
 * One place where a failed request becomes something a user can act on. The request id is
 * always shown, because it is the only handle support has on a specific failure.
 */
export function QueryState({
  isPending,
  error,
  onRetry,
  skeleton,
  children,
  className,
}: {
  isPending: boolean
  error: unknown
  onRetry?: () => void
  skeleton?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  const { t } = useI18n()

  if (isPending) return <>{skeleton ?? <CardSkeleton className={className} />}</>

  if (error) {
    const detail =
      error instanceof ApiError
        ? error.message
        : error instanceof ContractError
          ? error.issues.slice(0, 3).join("; ")
          : error instanceof Error
            ? error.message
            : t("state.errorTitle")
    const requestId = error instanceof ApiError ? error.requestId : undefined

    return (
      <EmptyState
        icon={<CircleAlert />}
        title={t("state.errorTitle")}
        hint={detail}
        className={cn("py-10", className)}
        action={
          onRetry ? (
            <div className="flex flex-col items-center gap-1.5">
              <Button variant="outline" size="sm" onClick={onRetry}>
                {t("state.retry")}
              </Button>
              {requestId ? (
                <span className="font-mono text-2xs text-muted-foreground">
                  {t("state.requestId")}: {requestId}
                </span>
              ) : null}
            </div>
          ) : undefined
        }
      />
    )
  }

  return <>{children}</>
}

export function CardSkeleton({ className, rows = 3 }: { className?: string; rows?: number }) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} className="h-16 w-full" />
      ))}
    </div>
  )
}

export function MetricSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, index) => (
        <Skeleton key={index} className="h-28 w-full" />
      ))}
    </div>
  )
}
