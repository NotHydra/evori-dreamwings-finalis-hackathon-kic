import { QueryClientProvider } from "@tanstack/react-query"
import { lazy, type ReactNode, Suspense, useState } from "react"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"

import { RouteFallback } from "@/components/mine/route-fallback"
import { ToastProvider } from "@/components/mine/toast"
import { LanguageProvider, useI18n } from "@/i18n/i18n"
import { AppShell } from "@/layout/app-shell"
import { createQueryClient, installApiTransport } from "@/lib/api"
import { can, type Capability } from "@/lib/roles"
import { LoginPage } from "@/pages/login-page"
import { SessionProvider, useSession } from "@/state/session-store"

// Pages are code-split per route so the sign-in screen and the initial bundle stay small
const DashboardPage = lazy(() =>
  import("@/pages/dashboard-page").then((m) => ({ default: m.DashboardPage }))
)
const KontraktorPage = lazy(() =>
  import("@/pages/kontraktor-page").then((m) => ({ default: m.KontraktorPage }))
)
const AktivitasPage = lazy(() =>
  import("@/pages/aktivitas-page").then((m) => ({ default: m.AktivitasPage }))
)
const IngestPage = lazy(() =>
  import("@/pages/ingest-page").then((m) => ({ default: m.IngestPage }))
)
const ReviewPage = lazy(() =>
  import("@/pages/review-page").then((m) => ({ default: m.ReviewPage }))
)
const SpoPage = lazy(() => import("@/pages/spo-page").then((m) => ({ default: m.SpoPage })))
const AnalitikPage = lazy(() =>
  import("@/pages/analitik-page").then((m) => ({ default: m.AnalitikPage }))
)
const ReferensiPage = lazy(() =>
  import("@/pages/referensi-page").then((m) => ({ default: m.ReferensiPage }))
)
const PengaturanPage = lazy(() =>
  import("@/pages/pengaturan-page").then((m) => ({ default: m.PengaturanPage }))
)
const DesignSystemPage = lazy(() =>
  import("@/styleguide/DesignSystemPage").then((m) => ({ default: m.DesignSystemPage }))
)

installApiTransport()

function isDesignSystemRoute(): boolean {
  if (typeof window === "undefined") return false
  return new URLSearchParams(window.location.search).has("ds")
}

function Gate() {
  const { session } = useSession()
  if (!session) return <LoginPage />
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="kontraktor" element={<KontraktorPage />} />
        <Route path="aktivitas" element={<AktivitasPage />} />
        <Route path="ingest" element={<IngestPage />} />
        <Route path="review" element={<ReviewPage />} />
        <Route path="spo" element={<SpoPage />} />
        <Route path="analitik" element={<AnalitikPage />} />
        <Route
          path="referensi"
          element={
            <CapabilityRoute capability="manage_reference_data">
              <ReferensiPage />
            </CapabilityRoute>
          }
        />
        <Route
          path="pengaturan"
          element={
            <CapabilityRoute capability="manage_system">
              <PengaturanPage />
            </CapabilityRoute>
          }
        />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  )
}

function CapabilityRoute({
  capability,
  children,
}: {
  capability: Capability
  children: ReactNode
}) {
  const { session } = useSession()
  const { t } = useI18n()
  if (!session || can(session.role, capability)) return <>{children}</>
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-2 p-8 text-center">
      <h1 className="font-heading text-xl font-semibold">{t("route.forbiddenTitle")}</h1>
      <p className="max-w-md text-sm text-muted-foreground">{t("route.forbiddenBody")}</p>
    </div>
  )
}

function App() {
  const [queryClient] = useState(createQueryClient)

  if (isDesignSystemRoute()) {
    return (
      <LanguageProvider>
        <Suspense fallback={<RouteFallback />}>
          <DesignSystemPage />
        </Suspense>
      </LanguageProvider>
    )
  }

  return (
    <LanguageProvider>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <BrowserRouter>
            <SessionProvider>
              <Gate />
            </SessionProvider>
          </BrowserRouter>
        </ToastProvider>
      </QueryClientProvider>
    </LanguageProvider>
  )
}

export default App
