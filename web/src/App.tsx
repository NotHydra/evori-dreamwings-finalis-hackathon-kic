import { lazy, Suspense } from "react"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"

import { SessionProvider, useSession } from "@/state/session-store"
import { LoginPage } from "@/pages/login-page"
import { AppShell } from "@/layout/app-shell"
import { RouteFallback } from "@/components/mine/route-fallback"
import { LanguageProvider } from "@/i18n/i18n"

// Pages are code-split per route so the sign-in screen and the initial bundle
// stay small. Named exports are mapped to a default for React.lazy.
const DashboardPage = lazy(() => import("@/pages/dashboard-page").then((m) => ({ default: m.DashboardPage })))
const KontraktorPage = lazy(() => import("@/pages/kontraktor-page").then((m) => ({ default: m.KontraktorPage })))
const AktivitasPage = lazy(() => import("@/pages/aktivitas-page").then((m) => ({ default: m.AktivitasPage })))
const SpoPage = lazy(() => import("@/pages/spo-page").then((m) => ({ default: m.SpoPage })))
const ReferensiPage = lazy(() => import("@/pages/referensi-page").then((m) => ({ default: m.ReferensiPage })))
const PengaturanPage = lazy(() => import("@/pages/pengaturan-page").then((m) => ({ default: m.PengaturanPage })))
const DesignSystemPage = lazy(() =>
  import("@/styleguide/DesignSystemPage").then((m) => ({ default: m.DesignSystemPage }))
)

/**
 * Direct, sign-in-free route to the Design System library. Open
 * `http://localhost:5173/?ds` while iterating on tokens and components. A query
 * param (not a router path) is used so it stays reachable on any URL and keeps
 * the page's in-page anchor nav (#colors, #type, ...) working. It is also
 * reachable the normal way: sign in as admin, then System, Design System.
 */
function isDesignSystemRoute(): boolean {
  if (typeof window === "undefined") return false
  return new URLSearchParams(window.location.search).has("ds")
}

/**
 * Authenticated app. The shell is the layout route and each page is a child
 * route, so the URL is the single source of truth for navigation (deep links,
 * back/forward, and refresh all work). Signed-out users always see the sign-in
 * screen.
 */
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
