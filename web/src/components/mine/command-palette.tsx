import * as React from "react"
import { useNavigate } from "react-router-dom"

import { Button } from "@/components/ui/button"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import { Kbd } from "@/components/ui/kbd"
import { NAV } from "@/data/nav"
import { useI18n } from "@/i18n/i18n"
import { isMockMode } from "@/lib/api"
import { Languages, type LucideIcon, Moon, Palette, Search, ShieldCheck } from "@/lib/icons"
import { can } from "@/lib/roles"
import { useTheme } from "@/lib/use-theme"
import { useSession } from "@/state/session-store"
import { viewToPath } from "@/state/views"

type CommandOption = { id: string; label: string; icon: LucideIcon; run: () => void }

export function CommandPalette() {
  const { t, language, setLanguage } = useI18n()
  const { session, setRole } = useSession()
  const { toggle: toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [open, setOpen] = React.useState(false)
  const role = session?.role ?? "user"

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setOpen((current) => !current)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const pages = React.useMemo<CommandOption[]>(
    () =>
      NAV.filter((item) => !item.capability || can(role, item.capability)).map((item) => ({
        id: `page-${item.key}`,
        label: t(item.labelKey),
        icon: item.icon,
        run: () => {
          if (item.key === "styleguide") window.open("?ds", "_blank", "noopener")
          else void navigate(viewToPath(item.key))
        },
      })),
    [navigate, role, t]
  )
  const nextRole = role === "admin" ? "user" : "admin"
  const actions = React.useMemo<CommandOption[]>(
    () => [
      { id: "act-theme", label: t("cmd.toggleTheme"), icon: Moon, run: toggleTheme },
      {
        id: "act-lang",
        label: t("cmd.switchLanguage"),
        icon: Languages,
        run: () => setLanguage(language === "id" ? "en" : "id"),
      },
      ...(isMockMode()
        ? [
            {
              id: "act-role",
              label: t("cmd.switchRole", {
                role: t(nextRole === "admin" ? "role.admin" : "role.user"),
              }),
              icon: ShieldCheck,
              run: () => setRole(nextRole),
            },
          ]
        : []),
      {
        id: "act-ds",
        label: t("cmd.openStyleguide"),
        icon: Palette,
        run: () => window.open("?ds", "_blank", "noopener"),
      },
    ],
    [language, nextRole, setLanguage, setRole, t, toggleTheme]
  )

  const runCommand = (option: CommandOption) => {
    option.run()
    setOpen(false)
  }

  const renderOption = (option: CommandOption) => {
    const Icon = option.icon
    return (
      <CommandItem key={option.id} value={option.label} onSelect={() => runCommand(option)}>
        <Icon className="text-muted-foreground" />
        <span className="font-medium">{option.label}</span>
      </CommandItem>
    )
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        aria-label={t("cmd.placeholder")}
        className="w-full justify-start gap-2 px-3 text-muted-foreground"
      >
        <Search className="size-4 shrink-0" />
        <span className="hidden flex-1 truncate text-left font-normal sm:block">
          {t("cmd.placeholder")}
        </span>
        <Kbd className="ml-auto hidden sm:inline-flex">Ctrl K</Kbd>
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title={t("cmd.placeholder")}
        description={t("cmd.placeholder")}
        className="w-full sm:max-w-xl"
      >
        <Command>
          <CommandInput autoFocus placeholder={t("cmd.placeholder")} />
          <CommandList>
            <CommandEmpty>{t("cmd.empty")}</CommandEmpty>
            <CommandGroup heading={t("cmd.pages")}>{pages.map(renderOption)}</CommandGroup>
            <CommandSeparator />
            <CommandGroup heading={t("cmd.actions")}>{actions.map(renderOption)}</CommandGroup>
          </CommandList>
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
            <Kbd className="ml-auto">Esc</Kbd>
          </div>
        </Command>
      </CommandDialog>
    </>
  )
}
