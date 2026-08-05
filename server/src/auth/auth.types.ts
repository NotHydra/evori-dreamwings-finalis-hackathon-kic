import type { UserRole } from "@/database/entities/database.enums"

export interface AuthenticatedUser {
  id: string
  email: string
  fullName: string
  role: UserRole
}

export interface ApiTokenPrincipal {
  kind: "api-token"
  tokenId: string
  contractorId: string
}

export interface HumanPrincipal {
  kind: "human"
  user: AuthenticatedUser
}

export type AuthPrincipal = ApiTokenPrincipal | HumanPrincipal

export interface AuthTokensResponse {
  accessToken: string
  refreshToken: string
  expiresIn: number
  user: Omit<AuthenticatedUser, "email">
}

export interface AuditRequestContext {
  ip: string | null
  requestId: string
  userAgent: string | null
}
