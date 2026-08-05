import type { CanActivate, ExecutionContext } from "@nestjs/common"
import { Injectable, UnauthorizedException } from "@nestjs/common"

import { DatabaseConnectionService } from "@/database/database-connection.service"
import { UserEntity } from "@/database/entities/user.entity"

import { AuthCryptoService } from "./auth-crypto.service"
import type { AuthenticatedRequest } from "./auth-request"

function unauthenticated(): UnauthorizedException {
  return new UnauthorizedException({
    code: "UNAUTHENTICATED",
    message: "Missing or invalid access token",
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
    private readonly crypto: AuthCryptoService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const claims = await this.crypto.verifyAccessToken(bearerToken(request.headers.authorization))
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
    return true
  }
}
