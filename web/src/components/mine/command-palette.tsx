import * as React from "react"
import { useNavigate } from "react-router-dom"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Kbd } from "@/components/ui/kbd"
import { Languages, Moon, Palette, Search, ShieldCheck, type LucideIcon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { NAV } from "@/data/nav"
import { can } from "@/lib/roles"
import { useSession } from "@/state/session-store"
import { viewToPath } from "@/state/views"
import { useI18n } from "@/i18n/i18n"
import { useTheme } from "@/lib/use-theme"

type Group = "pages" | "actions"

type Command = {
  id: string
  group: Group
  label: string
  hint?: string
  icon: LucideIcon
  run: () => void
}

/**
 * Command palette. Renders the center topbar trigger AND the dialog, owns its
 * open state, and installs the global meta/ctrl+K shortcut (mirroring the
 * sidebar's meta/ctrl+B).
 *
 * Sources are deliberately shallow for now: the pages the current role can
 * reach, plus a handful of shell-level actions. Feature-specific sources
 * (records, alerts, saved views) get added as those features land.
 */
export function CommandPalette() {
  const { t, language, setLanguage } = useI18n()
  const { session, setRole } = useSession()
  const { toggle: toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [active, setActive] = React.useState(0)

  const role = session?.role ?? "user"

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const q = query.trim().toLowerCase()

  const commands = React.useMemo<Command[]>(() => {
    const matches = (label: string) => !q || label.toLowerCase().includes(q)
    const nextRole = role === "admin" ? "user" : "admin"

    const pages: Command[] = NAV.filter((n) => !n.capability || can(role, n.capability))
      .map((n) => ({
        id: `page-${n.key}`,
        group: "pages" as const,
        label: t(n.labelKey),
        icon: n.icon,
        run: () => {
          if (n.key === "styleguide") window.open("?ds", "_blank", "noopener")
          else navigate(viewToPath(n.key))
        },
      }))
      .filter((c) => matches(c.label))

    const actions: Command[] = (
      [
        { id: "act-theme", label: t("cmd.toggleTheme"), icon: Moon, run: toggleTheme },
        {
          id: "act-lang",
          label: t("cmd.switchLanguage"),
          icon: Languages,
          run: () => setLanguage(language === "id" ? "en" : "id"),
        },
        {
          id: "act-role",
          label: t("cmd.switchRole", { role: t(nextRole === "admin" ? "role.admin" : "role.user") }),
          icon: ShieldCheck,
          run: () => setRole(nextRole),
        },
        {
          id: "act-ds",
          label: t("cmd.openStyleguide"),
          icon: Palette,
          run: () => window.open("?ds", "_blank", "noopener"),
        },
      ] as const
    )
      .filter((a) => matches(a.label))
      .map((a) => ({ ...a, group: "actions" as const }))

    return [...pages, ...actions]
    // navigate, toggleTheme, setLanguage and setRole are stable handlers, and
    // `matches` derives from `q` (already a dep), so they are intentionally
    // omitted to avoid rebuilding the command list on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, role, language, t])

  const close = () => {
    setOpen(false)
    setQuery("")
    setActive(0)
  }

  const runCommand = (cmd: Command) => {
    cmd.run()
    close()
  }

  const groupLabel: Record<Group, string> = {
    pages: t("cmd.pages"),
    actions: t("cmd.actions"),
  }

  const onInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setActive((a) => Math.min(commands.length - 1, a + 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setActive((a) => Math.max(0, a - 1))
    } else if (e.key === "Enter") {
      e.preventDefault()
      const cmd = commands[active]
      if (cmd) runCommand(cmd)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("cmd.placeholder")}
        className="flex h-9 w-full items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm text-muted-foreground shadow-sm transition-colors hover:bg-muted/50"
      >
        <Search className="size-4 shrink-0" />
        <span className="hidden flex-1 truncate text-left sm:block">{t("cmd.placeholder")}</span>
        <Kbd className="ml-auto hidden sm:inline-flex">Ctrl K</Kbd>
      </button>

      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o)
          if (!o) {
            setQuery("")
            setActive(0)
          }
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="top-[12%] w-full translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl"
        >
          <DialogTitle className="sr-only">{t("cmd.placeholder")}</DialogTitle>
          <DialogDescription className="sr-only">{t("cmd.placeholder")}</DialogDescription>

          <div className="flex items-center gap-2 border-b border-border px-3">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onInputKeyDown}
              placeholder={t("cmd.placeholder")}
              className="h-11 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
            />
          </div>

          <div className="max-h-[60vh] overflow-y-auto p-2">
            {commands.length === 0 ? (
              <p className="px-3 py-8 text-center text-sm text-muted-foreground">{t("cmd.empty")}</p>
            ) : (
              commands.map((cmd, i) => {
                const prev = commands[i - 1]
                const showHeader = !prev || prev.group !== cmd.group
                const Icon = cmd.icon
                return (
                  <React.Fragment key={cmd.id}>
                    {showHeader && (
                      <div className="px-2 pt-3 pb-1 font-mono text-2xs font-bold tracking-wider text-muted-foreground uppercase">
                        {groupLabel[cmd.group]}
                      </div>
                    )}
                    <button
                      type="button"
                      data-active={i === active}
                      onClick={() => runCommand(cmd)}
                      onMouseMove={() => setActive(i)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm",
                        i === active ? "bg-accent text-accent-foreground" : "text-foreground"
                      )}
                    >
                      <Icon className="size-4 shrink-0 text-muted-foreground" />
                      <span className="shrink-0 font-medium">{cmd.label}</span>
                      {cmd.hint && (
                        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                          {cmd.hint}
                        </span>
                      )}
                    </button>
                  </React.Fragment>
                )
              })
            )}
          </div>

          <div className="flex items-center gap-3 border-t border-border bg-muted/40 px-3 py-2 text-2xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Kbd>Up</Kbd>
              <Kbd>Down</Kbd>
              {t("cmd.pages")}
            </span>
            <span className="flex items-center gap-1">
              <Kbd>Enter</Kbd>
              {t("cmd.actions")}
            </span>
            <span className="ml-auto flex items-center gap-1">
              <Kbd>Esc</Kbd>
            </span>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
