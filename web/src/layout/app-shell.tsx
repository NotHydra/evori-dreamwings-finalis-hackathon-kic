import { type CSSProperties, Suspense, useState } from "react"
import { Outlet, useLocation, useNavigate } from "react-router-dom"

import { CommandPalette } from "@/components/mine/command-palette"
import { ConnectedNotificationCenter } from "@/components/mine/notification-center-connected"
import { RouteFallback } from "@/components/mine/route-fallback"
import { Flag, LiveClock } from "@/components/mine/topbar-controls"
import { RoleIsland } from "@/components/shell/role-island"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Separator } from "@/components/ui/separator"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TooltipProvider } from "@/components/ui/tooltip"
import { GROUP_LABEL, GROUPS, NAV, type NavItem } from "@/data/nav"
import { type Language, useI18n } from "@/i18n/i18n"
import { ChevronsUpDown, CircleHelp, Fuel, LogOut, Monitor, Moon, Sun, User } from "@/lib/icons"
import { can, type Role } from "@/lib/roles"
import { type ThemePref, useTheme } from "@/lib/use-theme"
import { useSession } from "@/state/session-store"
import { pathToView, type ViewKey, viewToPath } from "@/state/views"

// Per-view layout for the <main> content area
type MainLayout = "default" | "wide" | "full"
const VIEW_LAYOUT: Partial<Record<ViewKey, MainLayout>> = {
  dashboard: "wide",
}
const MAIN_CLASS: Record<MainLayout, string> = {
  default: "mx-auto w-full max-w-[1536px] flex-1 px-4 py-5 lg:px-6",
  wide: "mx-auto w-full max-w-[1600px] flex-1 px-4 py-5 lg:px-6",
  full: "min-h-0 flex-1 overflow-hidden",
}

export function AppShell() {
  const { session, signOut } = useSession()
  const { t } = useI18n()
  const navigate = useNavigate()
  const location = useLocation()
  const view = pathToView(location.pathname)
  const role = session!.role
  const items = NAV.filter((n) => !n.capability || can(role, n.capability))
  const active = NAV.find((n) => n.key === view)
  const layout = VIEW_LAYOUT[view] ?? "default"

  const go = (k: ViewKey) => {
    // The styleguide is not a router path; it lives on the login-free ?ds route.
    if (k === "styleguide") window.open("?ds", "_blank", "noopener")
    else void navigate(viewToPath(k))
  }

  return (
    <TooltipProvider delay={300}>
      <SidebarProvider style={{ "--sidebar-width-icon": "4rem" } as CSSProperties}>
        <AppSidebar
          items={items}
          view={view}
          go={go}
          role={role}
          onSignOut={signOut}
          name={session!.name}
        />

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Topbar, three zones: title, command palette, live status */}
          <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/95 px-4 backdrop-blur supports-backdrop-filter:bg-background/80 lg:px-6">
            {/* Left */}
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <SidebarTrigger size="icon-lg" className="-ml-2 shrink-0 [&_svg]:size-5!" />
              <Separator
                orientation="vertical"
                className="h-6 shrink-0 data-vertical:self-center"
              />
              <span className="truncate font-heading text-lg font-semibold tracking-tight">
                {active ? t(active.labelKey) : t("nav.dashboard")}
              </span>
            </div>

            {/* Center: command palette */}
            <div className="flex flex-1 justify-center">
              <div className="w-full max-w-md">
                <CommandPalette />
              </div>
            </div>

            {/* Right: clock and notifications */}
            <div className="flex flex-1 items-center justify-end gap-2">
              <LiveClock />
              <ConnectedNotificationCenter />
            </div>
          </header>

          <main className={MAIN_CLASS[layout]}>
            <Suspense fallback={<RouteFallback />}>
              <Outlet />
            </Suspense>
          </main>
        </div>

        {/* Floating role switcher, anchored to the viewport not the content */}
        <RoleIsland />
      </SidebarProvider>
    </TooltipProvider>
  )
}

function AppSidebar({
  items,
  view,
  go,
  role,
  onSignOut,
  name,
}: {
  items: NavItem[]
  view: ViewKey
  go: (k: ViewKey) => void
  role: Role
  onSignOut: () => void
  name: string
}) {
  const { session } = useSession()
  const { t, language, setLanguage, formatTime, formatDate } = useI18n()
  const { theme, setTheme } = useTheme()
  const [profileOpen, setProfileOpen] = useState(false)
  const [signOutOpen, setSignOutOpen] = useState(false)
  const currentRoleLabel = t(role === "admin" ? "role.admin" : "role.user")
  const signedInAt = session ? new Date(session.signedInAt) : new Date()

  const langs: { lang: Language; label: string }[] = [
    { lang: "id", label: t("common.language.indonesian") },
    { lang: "en", label: t("common.language.english") },
  ]

  const themes: { pref: ThemePref; label: string; icon: typeof Sun }[] = [
    { pref: "light", label: t("account.themeLight"), icon: Sun },
    { pref: "dark", label: t("account.themeDark"), icon: Moon },
    { pref: "system", label: t("account.themeSystem"), icon: Monitor },
  ]

  return (
    <>
      <Sidebar collapsible="icon">
        <SidebarHeader className="h-16 justify-center border-b border-sidebar-border p-4 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:p-0">
          <div className="flex items-center gap-2 group-data-[collapsible=icon]:justify-center">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
              <Fuel className="size-4" />
            </div>
            <div className="flex flex-col group-data-[collapsible=icon]:hidden">
              <span className="truncate font-heading text-sm font-semibold text-sidebar-foreground">
                {t("app.name")}
              </span>
              <span className="mt-0.5 truncate font-mono text-[9px] tracking-wider text-muted-foreground uppercase">
                {t("app.tagline")}
              </span>
            </div>
          </div>
        </SidebarHeader>

        <SidebarContent className="px-3 py-2 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:px-0">
          {GROUPS.map((group) => {
            const groupItems = items.filter((n) => n.group === group)
            if (groupItems.length === 0) return null
            return (
              <SidebarGroup key={group} className="p-0 pt-2 pb-2">
                <SidebarGroupLabel className="px-2.5 pb-1 text-[11px] font-bold tracking-wider text-muted-foreground uppercase group-data-[collapsible=icon]:hidden">
                  {t(GROUP_LABEL[group])}
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu className="gap-0.5">
                    {groupItems.map((n) => {
                      const Icon = n.icon
                      const activeItem = n.key === view
                      return (
                        <SidebarMenuItem
                          key={n.key}
                          className="group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center"
                        >
                          <SidebarMenuButton
                            isActive={activeItem}
                            tooltip={t(n.labelKey)}
                            onClick={() => go(n.key)}
                            className="relative px-2.5 py-1.5 text-sidebar-foreground/75 group-data-[collapsible=icon]:justify-center hover:bg-sidebar-accent hover:text-sidebar-foreground data-active:border data-active:border-sidebar-border data-active:bg-card data-active:font-semibold data-active:text-sidebar-foreground data-active:shadow-xs data-active:hover:bg-card dark:data-active:bg-sidebar-accent dark:data-active:hover:bg-sidebar-accent data-active:[&_svg]:text-signal"
                          >
                            <Icon />
                            <span className="group-data-[collapsible=icon]:hidden">
                              {t(n.labelKey)}
                            </span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      )
                    })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            )
          })}
        </SidebarContent>

        <SidebarFooter className="border-t border-sidebar-border p-3 pt-3 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:p-2">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <SidebarMenuButton
                  size="lg"
                  className="rounded-xl border border-sidebar-border bg-card p-2 shadow-xs group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:p-0! data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground dark:bg-sidebar-accent/70"
                />
              }
            >
              <Avatar className="size-9 shrink-0 rounded-full group-data-[collapsible=icon]:size-9">
                <AvatarImage
                  src={`https://api.dicebear.com/9.x/notionists/svg?seed=${name}&backgroundColor=e5e7eb`}
                  alt={name}
                />
                <AvatarFallback className="rounded-lg">{name.charAt(0)}</AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 leading-tight group-data-[collapsible=icon]:hidden">
                <span className="truncate text-[15px] font-bold text-sidebar-foreground">
                  {name}
                </span>
                <span className="font-mono text-[10px] tracking-wide text-signal uppercase">
                  {currentRoleLabel}
                </span>
              </div>
              <ChevronsUpDown className="ml-auto size-4 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden" />
            </DropdownMenuTrigger>

            <DropdownMenuContent side="right" align="end" sideOffset={16} className="min-w-60">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col">
                    <span className="pb-0.5 text-[15px] leading-tight font-bold text-foreground">
                      {name}
                    </span>
                    <span className="-mt-0.5 font-mono text-[11px] leading-tight tracking-wide text-signal uppercase">
                      {currentRoleLabel}
                    </span>
                  </div>
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem
                  onClick={() => {
                    // Defer so the menu's focus-return is not read as an outside-press.
                    setTimeout(() => setProfileOpen(true), 0)
                  }}
                >
                  <User className="mr-2 size-4" />
                  {t("account.profile")}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => window.open("?ds", "_blank", "noopener")}>
                  <CircleHelp className="mr-2 size-4" />
                  {t("account.help")}
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />

              {/* Language, segmented across the available locales */}
              <div className="px-1.5 py-1">
                <span className="mb-1 block text-2xs font-bold tracking-wider text-muted-foreground uppercase">
                  {t("account.language")}
                </span>
                <Tabs value={language} onValueChange={(v) => setLanguage(v as Language)}>
                  <TabsList className="w-full">
                    {langs.map((l) => (
                      <TabsTrigger key={l.lang} value={l.lang} className="gap-1.5">
                        <Flag lang={l.lang} />
                        {l.lang === "id" ? "ID" : "EN"}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              </div>

              {/* Theme, segmented Light / Dark / System */}
              <div className="px-1.5 pt-1 pb-1.5">
                <span className="mb-1 block text-2xs font-bold tracking-wider text-muted-foreground uppercase">
                  {t("account.theme")}
                </span>
                <Tabs value={theme} onValueChange={(v) => setTheme(v as ThemePref)}>
                  <TabsList className="w-full">
                    {themes.map((th) => {
                      const Icon = th.icon
                      return (
                        <TabsTrigger key={th.pref} value={th.pref} className="gap-1">
                          <Icon className="size-3.5" />
                          {th.label}
                        </TabsTrigger>
                      )
                    })}
                  </TabsList>
                </Tabs>
              </div>

              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => {
                  setTimeout(() => setSignOutOpen(true), 0)
                }}
              >
                <LogOut className="mr-2 size-4" />
                {t("nav.signOut")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarFooter>
      </Sidebar>

      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("account.profile")}</DialogTitle>
            <DialogDescription className="sr-only">{name}</DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-3">
            <Avatar className="size-12 rounded-full">
              <AvatarImage
                src={`https://api.dicebear.com/9.x/notionists/svg?seed=${name}&backgroundColor=e5e7eb`}
                alt={name}
              />
              <AvatarFallback className="rounded-lg">{name.charAt(0)}</AvatarFallback>
            </Avatar>
            <div className="flex flex-col">
              <span className="text-base leading-tight font-bold text-foreground">{name}</span>
              <span className="font-mono text-2xs tracking-wide text-signal uppercase">
                {currentRoleLabel}
              </span>
            </div>
          </div>
          <dl className="flex flex-col gap-2 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">{t("login.email")}</dt>
              <dd className="truncate font-mono text-xs">{session?.email}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">{t("account.loginTime")}</dt>
              <dd className="font-mono text-xs tabular-nums">
                {formatDate(signedInAt, { month: "short", day: "numeric" })}
                {" . "}
                {formatTime(signedInAt, { hour: "2-digit", minute: "2-digit" })}
              </dd>
            </div>
          </dl>
        </DialogContent>
      </Dialog>

      <Dialog open={signOutOpen} onOpenChange={setSignOutOpen}>
        <DialogContent className="sm:max-w-sm" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{t("account.signOutTitle")}</DialogTitle>
            <DialogDescription>{t("account.signOutBody")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>{t("account.cancel")}</DialogClose>
            <Button variant="destructive" onClick={onSignOut}>
              <LogOut className="size-4" />
              {t("nav.signOut")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
