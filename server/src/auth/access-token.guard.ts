import type { CanActivate, ExecutionContext } from "@nestjs/common"
import { ForbiddenException, Injectable, Optional, UnauthorizedException } from "@nestjs/common"
import { IsNull } from "typeorm"

import { DatabaseConnectionService } from "@/database/database-connection.service"
import { ApiTokenEntity } from "@/database/entities/api-token.entity"
import { UserEntity } from "@/database/entities/user.entity"
import { RateLimitService } from "@/database/rate-limit.service"

import { type AccessTokenClaims, AuthCryptoService } from "./auth-crypto.service"
import type { AuthenticatedRequest } from "./auth-request"

function unauthenticated(): UnauthorizedException {
  return new UnauthorizedException({
    code: "UNAUTHENTICATED",
    message: "Missing or invalid access token",
  })
}

function apiTokenForbidden(): ForbiddenException {
  return new ForbiddenException({
    code: "FORBIDDEN",
    message: "API tokens are restricted to the FMS ingest route",
  })
}

export function bearerToken(header: string | undefined): string {
  if (header === undefined) {
    throw unauthenticated()
  }
  const match = /^Bearer ([^\s]+)$/.exec(header)
  if (match?.[1] === undefined) {
    throw unauthenticated()
  }
  return match[1]
}

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    private readonly connection: DatabaseConnectionService,
    private readonly crypto: AuthCryptoService,
    @Optional() private readonly rateLimit?: RateLimitService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const rawToken = /^Bearer ([^\s]+)$/.exec(request.headers.authorization ?? "")?.[1]
    let claims: AccessTokenClaims
    try {
      claims = await this.crypto.verifyAccessToken(bearerToken(request.headers.authorization))
    } catch (error) {
      if (rawToken !== undefined && rawToken.split(".").length !== 3) {
        const dataSource = await this.connection.getDataSource()
        const apiToken = await dataSource.getRepository(ApiTokenEntity).findOneBy({
          revokedAt: IsNull(),
          tokenHash: this.crypto.hashApiToken(rawToken),
        })
        if (apiToken !== null) throw apiTokenForbidden()
      }
      throw error
    }
    const dataSource = await this.connection.getDataSource()
    const user = await dataSource.getRepository(UserEntity).findOneBy({ id: claims.sub })
    if (user === null || !user.isActive) {
      throw unauthenticated()
    }
    request.authUser = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    }
    request.authPrincipal = { kind: "human", user: request.authUser }
    request.authenticatedUserId = user.id
    await this.rateLimit?.consume(`human:${user.id}`, 100)
    return true
  }
}
