export const VIEW_KEYS = [
  "dashboard",
  "kontraktor",
  "aktivitas",
  "ingest",
  "review",
  "spo",
  "analitik",
  "referensi",
  "pengaturan",
  "styleguide",
] as const

export type ViewKey = (typeof VIEW_KEYS)[number]

export const ROOT_VIEW: ViewKey = "dashboard"

export function viewToPath(view: ViewKey): string {
  return `/${view}`
}

export function pathToView(pathname: string): ViewKey {
  const seg = pathname.replace(/^\/+/, "").split("/")[0]
  return (VIEW_KEYS as readonly string[]).includes(seg) ? (seg as ViewKey) : ROOT_VIEW
}
