/**
 * Role model.
 *
 * Two roles only, matching how the system is actually operated: `admin` sets up
 * reference data and system configuration, `user` reads and analyses. Frontend
 * enforcement only; nothing here is a security boundary. It demonstrates the
 * permission model a real deployment would back with the server.
 */

export const ROLES = ["admin", "user"] as const

export type Role = (typeof ROLES)[number]

export type Capability =
  | "manage_reference_data" // edit fuel and productivity reference tables
  | "manage_system" // system settings, design system, master data

const MATRIX: Record<Role, Capability[]> = {
  admin: ["manage_reference_data", "manage_system"],
  user: [],
}

export function can(role: Role, capability: Capability): boolean {
  return MATRIX[role]?.includes(capability) ?? false
}

export function isRole(value: unknown): value is Role {
  return (ROLES as readonly string[]).includes(value as string)
}
