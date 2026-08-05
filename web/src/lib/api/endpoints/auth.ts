import { z } from "zod"

import { apiFetch, apiFetchMapped, isMockMode } from "../client"
import { authTokensSchema, authUserSchema } from "../types"

export function login(input: { email: string; password: string; role?: "admin" | "operator" }) {
  return apiFetchMapped(
    {
      method: "POST",
      path: "/auth/login",
      body: isMockMode() ? input : { email: input.email, password: input.password },
    },
    authTokensSchema,
    (data) => {
      const value = data as { user?: { email?: string } }
      return {
        ...(data as object),
        user: { ...(value.user ?? {}), email: value.user?.email ?? input.email },
      }
    }
  )
}

export function me() {
  return apiFetch({ method: "GET", path: "/auth/me" }, authUserSchema)
}

export function refresh(refreshToken: string) {
  return apiFetch(
    { method: "POST", path: "/auth/refresh", body: { refreshToken } },
    z.object({ ok: z.boolean() }).or(authTokensSchema)
  )
}

export function logout(refreshToken: string) {
  return apiFetch(
    { method: "POST", path: "/auth/logout", body: { refreshToken } },
    z.union([z.object({ ok: z.boolean() }), z.object({ revoked: z.literal(true) })])
  )
}
