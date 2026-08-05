/**
 * View to URL routing model.
 *
 * Navigation is URL-driven (react-router). Each view key doubles as its URL
 * segment (`dashboard` maps to `/dashboard`), so `viewToPath` and `pathToView`
 * are a trivial slash add/strip. Kept separate from the session store so the
 * store file stays component-only (Fast Refresh) and so nav and shell can
 * import these without pulling in the provider.
 */

/** Every routable view. `styleguide` is not a router path: it lives on the
 *  login-free `?ds` route (see App.tsx). */
export const VIEW_KEYS = [
  "dashboard",
  "kontraktor",
  "aktivitas",
  "spo",
  "referensi",
  "pengaturan",
  "styleguide",
] as const

export type ViewKey = (typeof VIEW_KEYS)[number]

export const ROOT_VIEW: ViewKey = "dashboard"

/** URL path for a view (`dashboard` maps to `/dashboard`). */
export function viewToPath(view: ViewKey): string {
  return `/${view}`
}

/** Resolve the active view from a pathname, falling back to the dashboard. */
export function pathToView(pathname: string): ViewKey {
  const seg = pathname.replace(/^\/+/, "").split("/")[0]
  return (VIEW_KEYS as readonly string[]).includes(seg) ? (seg as ViewKey) : ROOT_VIEW
}
