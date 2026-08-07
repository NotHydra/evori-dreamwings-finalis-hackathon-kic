import * as React from "react"

import { FlowLines } from "@/components/mine/flow-lines"
import { Flag } from "@/components/mine/topbar-controls"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { type Language, useI18n } from "@/i18n/i18n"
import { ApiError, authApi } from "@/lib/api"
import { Fuel, LogIn, ShieldCheck, User } from "@/lib/icons"
import { type Role, ROLES } from "@/lib/roles"
import { useSession } from "@/state/session-store"

const ROLE_ICON: Record<Role, typeof User> = {
  admin: ShieldCheck,
  user: User,
}

export function LoginPage() {
  const { signIn } = useSession()
  const { t, language, setLanguage } = useI18n()
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [role, setRole] = React.useState<Role>("admin")
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const address = email.trim() || "operator@kideco.co.id"
    setPending(true)
    setError(null)

    authApi
      .login({ email: address, password, role: role === "admin" ? "admin" : "operator" })
      .then(({ data }) => {
        signIn({
          email: data.user.email,
          name: data.user.fullName,
          role: data.user.role === "admin" ? "admin" : "user",
          accessToken: data.accessToken,
          refreshToken: data.refreshToken,
        })
      })
      .catch((cause: unknown) => {
        setError(cause instanceof ApiError ? cause.message : t("login.failed"))
        setPending(false)
      })
  }

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden bg-primary text-primary-foreground lg:flex lg:flex-col lg:justify-between lg:p-10">
        <FlowLines />

        <div className="relative flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-lg bg-signal text-signal-foreground shadow-sm">
            <Fuel className="size-4.5" />
          </div>
          <div className="flex flex-col leading-tight">
            <span className="font-heading text-sm font-semibold">{t("app.name")}</span>
            <span className="font-mono text-2xs tracking-wider text-primary-foreground/60 uppercase">
              {t("app.tagline")}
            </span>
          </div>
        </div>

        <div className="relative flex max-w-md flex-col gap-3">
          <h2 className="font-heading text-3xl leading-tight font-semibold tracking-tight">
            {t("app.name")}
          </h2>
          <p className="text-sm text-primary-foreground/70">{t("login.subtitle")}</p>
        </div>

        <span className="relative font-mono text-2xs tracking-wider text-primary-foreground/50 uppercase">
          {t("app.owner")}
        </span>
      </div>

      {/* Form panel */}
      <div className="flex flex-col items-center justify-center gap-6 p-6 sm:p-10">
        <form onSubmit={onSubmit} className="flex w-full max-w-sm flex-col gap-6">
          <div className="flex flex-col gap-1.5">
            <h1 className="font-heading text-2xl font-semibold tracking-tight">
              {t("login.title")}
            </h1>
            <p className="text-sm text-muted-foreground">{t("login.subtitle")}</p>
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="email">{t("login.email")}</Label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                placeholder={t("login.emailPlaceholder")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="password">{t("login.password")}</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="........"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                }}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label>{t("login.roleLabel")}</Label>
              <Tabs value={role} onValueChange={(v) => setRole(v as Role)}>
                <TabsList className="w-full" aria-label={t("login.roleLabel")}>
                  {ROLES.map((option) => {
                    const Icon = ROLE_ICON[option]
                    return (
                      <TabsTrigger key={option} value={option} className="gap-1.5">
                        <Icon className="size-3.5" />
                        {t(option === "admin" ? "role.admin" : "role.user")}
                      </TabsTrigger>
                    )
                  })}
                </TabsList>
              </Tabs>
              <p className="text-xs text-muted-foreground">{t("role.hint")}</p>
            </div>
          </div>

          {error ? <p className="text-xs text-destructive">{error}</p> : null}

          <Button
            type="submit"
            disabled={pending}
            className="w-full bg-signal text-signal-foreground hover:bg-signal/90"
          >
            {pending ? <Spinner data-icon="inline-start" /> : <LogIn className="size-4" />}
            {pending ? t("login.pending") : t("login.submit")}
          </Button>

          <p className="text-2xs leading-relaxed text-muted-foreground">{t("login.note")}</p>
        </form>

        <Tabs value={language} onValueChange={(v) => setLanguage(v as Language)}>
          <TabsList aria-label={t("account.language")}>
            <TabsTrigger value="id" className="gap-1.5">
              <Flag lang="id" />
              ID
            </TabsTrigger>
            <TabsTrigger value="en" className="gap-1.5">
              <Flag lang="en" />
              EN
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
    </div>
  )
}
