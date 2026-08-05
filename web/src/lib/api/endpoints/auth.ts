import { z } from "zod"

import { apiFetch } from "../client"
import { authTokensSchema, authUserSchema } from "../types"

export function login(input: { email: string; password: string; role?: "admin" | "operator" }) {
  return apiFetch({ method: "POST", path: "/auth/login", body: input }, authTokensSchema)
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

export function logout() {
  return apiFetch({ method: "POST", path: "/auth/logout" }, z.object({ ok: z.boolean() }))
}
