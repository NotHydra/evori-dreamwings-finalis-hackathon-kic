import * as React from "react"

import { Button } from "@/components/ui/button"
import { CircleAlert, CircleCheck, Info, X } from "@/lib/icons"
import { cn } from "@/lib/utils"

export type ToastTone = "success" | "warning" | "danger" | "info"

export interface Toast {
  id: string
  title: string
  body?: string
  tone: ToastTone
  /** Correlates a failure with the server log. Shown verbatim so it can be quoted. */
  requestId?: string
}

interface ToastContextValue {
  toasts: Toast[]
  push: (toast: Omit<Toast, "id">) => string
  dismiss: (id: string) => void
}

const ToastContext = React.createContext<ToastContextValue | null>(null)

const TONE: Record<ToastTone, { className: string; icon: React.ReactNode }> = {
  success: {
    className: "border-success-border bg-success-subtle text-success-foreground",
    icon: <CircleCheck className="size-4" />,
  },
  warning: {
    className: "border-warning-border bg-warning-subtle text-warning-foreground",
    icon: <CircleAlert className="size-4" />,
  },
  danger: {
    className: "border-destructive-border bg-destructive-subtle text-destructive-text",
    icon: <CircleAlert className="size-4" />,
  },
  info: {
    className: "border-info-border bg-info-subtle text-info-foreground",
    icon: <Info className="size-4" />,
  },
}

const AUTO_DISMISS_MS = 6000

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<Toast[]>([])
  const timers = React.useRef(new Map<string, number>())

  const dismiss = React.useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
    const timer = timers.current.get(id)
    if (timer) {
      window.clearTimeout(timer)
      timers.current.delete(id)
    }
  }, [])

  const push = React.useCallback<ToastContextValue["push"]>(
    (toast) => {
      const id = `toast-${String(Date.now())}-${String(Math.random()).slice(2, 7)}`
      setToasts((current) => [...current, { ...toast, id }])
      // Failures stay until dismissed; a request id the user missed is a lost support handle.
      if (toast.tone !== "danger") {
        timers.current.set(
          id,
          window.setTimeout(() => {
            dismiss(id)
          }, AUTO_DISMISS_MS)
        )
      }
      return id
    },
    [dismiss]
  )

  React.useEffect(() => {
    const pending = timers.current
    return () => {
      pending.forEach((timer) => {
        window.clearTimeout(timer)
      })
      pending.clear()
    }
  }, [])

  const value = React.useMemo(() => ({ toasts, push, dismiss }), [toasts, push, dismiss])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  )
}

function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: Toast[]
  onDismiss: (id: string) => void
}) {
  if (toasts.length === 0) return null

  return (
    <div
      role="region"
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            "pointer-events-auto flex items-start gap-2.5 rounded-lg border p-3 shadow-lg",
            TONE[toast.tone].className
          )}
        >
          <span className="mt-0.5 shrink-0" aria-hidden>
            {TONE[toast.tone].icon}
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-sm font-semibold">{toast.title}</span>
            {toast.body ? <span className="text-xs opacity-90">{toast.body}</span> : null}
            {toast.requestId ? (
              <span className="font-mono text-2xs opacity-75">{toast.requestId}</span>
            ) : null}
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            className="-mt-1 -mr-1 ml-auto shrink-0 text-current hover:bg-black/5"
            aria-label="Dismiss"
            onClick={() => {
              onDismiss(toast.id)
            }}
          >
            <X />
          </Button>
        </div>
      ))}
    </div>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast(): ToastContextValue {
  const ctx = React.useContext(ToastContext)
  if (!ctx) throw new Error("useToast must be used within ToastProvider")
  return ctx
}
