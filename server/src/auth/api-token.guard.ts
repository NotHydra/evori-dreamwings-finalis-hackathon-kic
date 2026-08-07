import type { CanActivate, ExecutionContext } from "@nestjs/common"
import { ForbiddenException, Injectable, Optional, UnauthorizedException } from "@nestjs/common"
import { Reflector } from "@nestjs/core"
import { IsNull } from "typeorm"

import { DatabaseConnectionService } from "@/database/database-connection.service"
import { ApiTokenEntity } from "@/database/entities/api-token.entity"
import { ContractorEntity } from "@/database/entities/contractor.entity"
import { RateLimitService } from "@/database/rate-limit.service"

import { bearerToken } from "./access-token.guard"
import { AuthCryptoService } from "./auth-crypto.service"
import type { PrincipalRequest } from "./auth-request"
import { FMS_API_TOKEN_ROUTE } from "./authz"

function unauthenticated(): UnauthorizedException {
  return new UnauthorizedException({
    code: "UNAUTHENTICATED",
    message: "Missing or invalid API token",
  })
}

function forbidden(): ForbiddenException {
  return new ForbiddenException({
    code: "FORBIDDEN",
    message: "API tokens are restricted to the FMS ingest route",
  })
}

@Injectable()
export class ApiTokenGuard implements CanActivate {
  constructor(
    private readonly connection: DatabaseConnectionService,
    private readonly crypto: AuthCryptoService,
    private readonly reflector: Reflector,
    @Optional() private readonly rateLimit?: RateLimitService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<PrincipalRequest>()
    const routeEnabled = this.reflector.getAllAndOverride<boolean>(FMS_API_TOKEN_ROUTE, [
      context.getHandler(),
      context.getClass(),
    ])
    if (
      routeEnabled !== true ||
      request.method !== "POST" ||
      !request.path.endsWith("/ingest/fms")
    ) {
      throw forbidden()
    }
    let rawToken: string
    try {
      rawToken = bearerToken(request.headers.authorization)
    } catch {
      throw unauthenticated()
    }
    const tokenHash = this.crypto.hashApiToken(rawToken)
    const dataSource = await this.connection.getDataSource()
    const token = await dataSource.getRepository(ApiTokenEntity).findOneBy({
      revokedAt: IsNull(),
      tokenHash,
    })
    if (token === null) {
      throw unauthenticated()
    }
    const contractor = await dataSource
      .getRepository(ContractorEntity)
      .findOneBy({ id: token.contractorId, isActive: true })
    if (contractor === null) {
      throw unauthenticated()
    }

    request.authPrincipal = {
      kind: "api-token",
      tokenId: token.id,
      contractorId: contractor.id,
    }
    request.authenticatedTokenId = token.id
    await this.rateLimit?.consume(`api-token:${token.id}`, 20)
    await dataSource.getRepository(ApiTokenEntity).update(token.id, { lastUsedAt: new Date() })
    return true
  }
}
