import type { RequestWithId } from "@/common/http/request-with-id"

import type { AuthenticatedUser, AuthPrincipal } from "./auth.types"

export interface AuthenticatedRequest extends RequestWithId {
  authUser: AuthenticatedUser
  authPrincipal?: AuthPrincipal
}

export interface PrincipalRequest extends RequestWithId {
  authPrincipal?: AuthPrincipal
  authUser?: AuthenticatedUser
}
