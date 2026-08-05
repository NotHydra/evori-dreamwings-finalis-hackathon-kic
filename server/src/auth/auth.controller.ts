import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, UseGuards } from "@nestjs/common"

import type { RequestWithId } from "@/common/http/request-with-id"

import { AccessTokenGuard } from "./access-token.guard"
import { AuthService } from "./auth.service"
import type { AuditRequestContext, AuthenticatedUser, AuthTokensResponse } from "./auth.types"
import type { AuthenticatedRequest } from "./auth-request"
import { LoginDto } from "./dto/login.dto"
import { RefreshTokenDto } from "./dto/refresh-token.dto"

function auditContext(request: RequestWithId): AuditRequestContext {
  return {
    ip: request.ip || null,
    requestId: request.requestId,
    userAgent: request.get("user-agent") ?? null,
  }
}

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("login")
  @HttpCode(HttpStatus.OK)
  login(@Body() body: LoginDto, @Req() request: RequestWithId): Promise<AuthTokensResponse> {
    return this.authService.login(body.email, body.password, auditContext(request))
  }

  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  refresh(
    @Body() body: RefreshTokenDto,
    @Req() request: RequestWithId
  ): Promise<AuthTokensResponse> {
    return this.authService.refresh(body.refreshToken, auditContext(request))
  }

  @Post("logout")
  @HttpCode(HttpStatus.OK)
  @UseGuards(AccessTokenGuard)
  logout(
    @Body() body: RefreshTokenDto,
    @Req() request: AuthenticatedRequest
  ): Promise<{ revoked: true }> {
    return this.authService.logout(request.authUser.id, body.refreshToken, auditContext(request))
  }

  @Get("me")
  @UseGuards(AccessTokenGuard)
  me(@Req() request: AuthenticatedRequest): AuthenticatedUser {
    return request.authUser
  }
}
