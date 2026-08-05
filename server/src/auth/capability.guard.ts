import type { CanActivate, ExecutionContext } from "@nestjs/common"
import { ForbiddenException, Injectable } from "@nestjs/common"
import { Reflector } from "@nestjs/core"

import { UserRole } from "@/database/entities/database.enums"

import type { PrincipalRequest } from "./auth-request"
import { ALLOWED_AUTH_MODES, AuthMode, Capability, REQUIRED_CAPABILITIES } from "./authz"

const adminCapabilities = new Set(Object.values(Capability))
const operatorCapabilities = new Set([
  Capability.ViewAnalytics,
  Capability.ImportData,
  Capability.ReviewExceptions,
])

function forbidden(): ForbiddenException {
  return new ForbiddenException({
    code: "FORBIDDEN",
    message: "You are not permitted to access this resource",
  })
}

@Injectable()
export class CapabilityGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Capability[]>(REQUIRED_CAPABILITIES, [
      context.getHandler(),
      context.getClass(),
    ])
    const modes = this.reflector.getAllAndOverride<AuthMode[]>(ALLOWED_AUTH_MODES, [
      context.getHandler(),
      context.getClass(),
    ])
    if (
      required === undefined ||
      required.length === 0 ||
      modes === undefined ||
      modes.length === 0
    ) {
      throw forbidden()
    }

    const request = context.switchToHttp().getRequest<PrincipalRequest>()
    const principal = request.authPrincipal
    if (principal === undefined) {
      throw forbidden()
    }
    const mode = principal.kind === "human" ? AuthMode.Human : AuthMode.ApiToken
    if (!modes.includes(mode)) {
      throw forbidden()
    }

    const available =
      principal.kind === "api-token"
        ? new Set([Capability.SubmitFms])
        : principal.user.role === UserRole.Admin
          ? adminCapabilities
          : operatorCapabilities
    if (!required.every((capability) => available.has(capability))) {
      throw forbidden()
    }
    return true
  }
}
