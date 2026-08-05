import { lazy, Suspense } from "react"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"

import { RouteFallback } from "@/components/mine/route-fallback"
import { LanguageProvider } from "@/i18n/i18n"
import { AppShell } from "@/layout/app-shell"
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
const SpoPage = lazy(() => import("@/pages/spo-page").then((m) => ({ default: m.SpoPage })))
const ReferensiPage = lazy(() =>
  import("@/pages/referensi-page").then((m) => ({ default: m.ReferensiPage }))
)
const PengaturanPage = lazy(() =>
  import("@/pages/pengaturan-page").then((m) => ({ default: m.PengaturanPage }))
)
const DesignSystemPage = lazy(() =>
  import("@/styleguide/DesignSystemPage").then((m) => ({ default: m.DesignSystemPage }))
)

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
        <Route path="spo" element={<SpoPage />} />
        <Route path="referensi" element={<ReferensiPage />} />
        <Route path="pengaturan" element={<PengaturanPage />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  )
}

function App() {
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
      <BrowserRouter>
        <SessionProvider>
          <Gate />
        </SessionProvider>
      </BrowserRouter>
    </LanguageProvider>
  )
}

export default App
