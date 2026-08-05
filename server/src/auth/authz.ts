import { ForbiddenException, SetMetadata } from "@nestjs/common"

import type { AuthPrincipal } from "./auth.types"

export enum Capability {
  ViewAnalytics = "view_analytics",
  ImportData = "import_data",
  ReviewExceptions = "review_exceptions",
  ManageMasterData = "manage_master_data",
  ManageSpo = "manage_spo",
  ManagePlans = "manage_plans",
  ManageUsers = "manage_users",
  ManageApiTokens = "manage_api_tokens",
  SubmitFms = "submit_fms",
}

export enum AuthMode {
  Human = "human",
  ApiToken = "api-token",
}

export const REQUIRED_CAPABILITIES = "authz:required-capabilities"
export const ALLOWED_AUTH_MODES = "authz:allowed-auth-modes"
export const FMS_API_TOKEN_ROUTE = "authz:fms-api-token-route"

export const RequireCapabilities = (...capabilities: Capability[]) =>
  SetMetadata(REQUIRED_CAPABILITIES, capabilities)

export const AllowAuthModes = (...modes: AuthMode[]) => SetMetadata(ALLOWED_AUTH_MODES, modes)

export const FmsApiTokenRoute = () => SetMetadata(FMS_API_TOKEN_ROUTE, true)

export function assertContractorScope(
  principal: AuthPrincipal | undefined,
  contractorId: string
): void {
  if (principal?.kind === "api-token" && principal.contractorId !== contractorId) {
    throw new ForbiddenException({
      code: "FORBIDDEN",
      message: "API token is not valid for this contractor",
    })
  }
}
