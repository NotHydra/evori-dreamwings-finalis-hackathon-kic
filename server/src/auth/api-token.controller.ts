import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common"

import type { RequestWithId } from "@/common/http/request-with-id"

import { AccessTokenGuard } from "./access-token.guard"
import { ApiTokenService } from "./api-token.service"
import type { AuditRequestContext } from "./auth.types"
import type { AuthenticatedRequest } from "./auth-request"
import { AllowAuthModes, AuthMode, Capability, RequireCapabilities } from "./authz"
import { CapabilityGuard } from "./capability.guard"
import { CreateApiTokenDto } from "./dto/create-api-token.dto"
import { ListApiTokensDto } from "./dto/list-api-tokens.dto"

function auditContext(request: RequestWithId): AuditRequestContext {
  return {
    ip: request.ip || null,
    requestId: request.requestId,
    userAgent: request.get("user-agent") ?? null,
  }
}

@Controller("api-tokens")
@UseGuards(AccessTokenGuard, CapabilityGuard)
@AllowAuthModes(AuthMode.Human)
@RequireCapabilities(Capability.ManageApiTokens)
export class ApiTokenController {
  constructor(private readonly tokens: ApiTokenService) {}

  @Get()
  list(@Query() query: ListApiTokensDto) {
    return this.tokens.list(query.page, query.pageSize, query.sort)
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  issue(@Body() body: CreateApiTokenDto, @Req() request: AuthenticatedRequest) {
    return this.tokens.issue(
      body.contractorId,
      body.name,
      request.authUser.id,
      auditContext(request)
    )
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  async revoke(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Req() request: AuthenticatedRequest
  ): Promise<void> {
    await this.tokens.revoke(id, request.authUser.id, auditContext(request))
  }
}
