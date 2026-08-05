import type { ExecutionContext } from "@nestjs/common"
import { ForbiddenException } from "@nestjs/common"
import { Reflector } from "@nestjs/core"

import { UserRole } from "@/database/entities/database.enums"

import type { PrincipalRequest } from "./auth-request"
import {
  AllowAuthModes,
  assertContractorScope,
  AuthMode,
  Capability,
  RequireCapabilities,
} from "./authz"
import { CapabilityGuard } from "./capability.guard"

function context(request: PrincipalRequest): ExecutionContext {
  return {
    getClass: () => class TestController {},
    getHandler: () => function testHandler() {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext
}

describe("CapabilityGuard", () => {
  it("denies routes without explicit capability and mode metadata", () => {
    const reflector = new Reflector()
    const guard = new CapabilityGuard(reflector)
    const request: PrincipalRequest = {
      authPrincipal: {
        kind: "human",
        user: {
          email: "admin@example.test",
          fullName: "Admin",
          id: "user-id",
          role: UserRole.Admin,
        },
      },
      headers: {},
      method: "GET",
      path: "/api/v1/private",
      requestId: "request-id",
    } as PrincipalRequest

    expect(() => guard.canActivate(context(request))).toThrow(ForbiddenException)
  })

  it("allows an admin and denies an operator for admin capabilities", () => {
    const reflector = new Reflector()
    const handler = function testHandler() {}
    RequireCapabilities(Capability.ManageApiTokens)(handler)
    AllowAuthModes(AuthMode.Human)(handler)
    const request: PrincipalRequest = {
      authPrincipal: {
        kind: "human",
        user: {
          email: "admin@example.test",
          fullName: "Admin",
          id: "user-id",
          role: UserRole.Admin,
        },
      },
      requestId: "request-id",
    } as PrincipalRequest
    const executionContext = context(request)
    jest.spyOn(executionContext, "getHandler").mockReturnValue(handler)
    const guard = new CapabilityGuard(reflector)
    expect(guard.canActivate(executionContext)).toBe(true)

    const adminPrincipal = request.authPrincipal
    if (adminPrincipal?.kind !== "human") {
      throw new Error("Expected a human principal")
    }
    request.authPrincipal = {
      kind: "human",
      user: { ...adminPrincipal.user, role: UserRole.Operator },
    }
    expect(() => guard.canActivate(executionContext)).toThrow(ForbiddenException)
  })

  it("allows the FMS capability only to an API-token principal", () => {
    const reflector = new Reflector()
    const handler = function testHandler() {}
    RequireCapabilities(Capability.SubmitFms)(handler)
    AllowAuthModes(AuthMode.ApiToken)(handler)
    const request: PrincipalRequest = {
      authPrincipal: { contractorId: "contractor-id", kind: "api-token", tokenId: "token-id" },
      requestId: "request-id",
    } as PrincipalRequest
    const executionContext = context(request)
    jest.spyOn(executionContext, "getHandler").mockReturnValue(handler)

    expect(new CapabilityGuard(reflector).canActivate(executionContext)).toBe(true)
  })

  it("rejects an API token when an ingest payload resolves to another contractor", () => {
    expect(() =>
      assertContractorScope(
        { contractorId: "contractor-a", kind: "api-token", tokenId: "token-id" },
        "contractor-b"
      )
    ).toThrow(ForbiddenException)
    expect(() =>
      assertContractorScope(
        { contractorId: "contractor-a", kind: "api-token", tokenId: "token-id" },
        "contractor-a"
      )
    ).not.toThrow()
  })
})
