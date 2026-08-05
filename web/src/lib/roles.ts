export const ROLES = ["admin", "user"] as const

export type Role = (typeof ROLES)[number]

export type Capability =
  | "manage_reference_data" // edit fuel and productivity reference tables
  | "manage_system" // system settings, design system, master data
  | "resolve_review_items" // create aliases, unit types and profiles
  | "manage_plans" // monthly plans, production targets, prices
  | "import_data" // import files, correct rows, acknowledge exceptions

// `user` is the Operator/Analis role. Operators handle data; they never move the yardstick
// that data is measured against. Server-side checks are the real gate; this drives the UI.
const MATRIX: Record<Role, Capability[]> = {
  admin: [
    "manage_reference_data",
    "manage_system",
    "resolve_review_items",
    "manage_plans",
    "import_data",
  ],
  user: ["import_data"],
}

export function can(role: Role, capability: Capability): boolean {
  return MATRIX[role]?.includes(capability) ?? false
}

export function isRole(value: unknown): value is Role {
  return (ROLES as readonly string[]).includes(value as string)
}
