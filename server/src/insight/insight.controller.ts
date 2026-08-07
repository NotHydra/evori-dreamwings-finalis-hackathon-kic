import {
  Body,
  Controller,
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

import { AccessTokenGuard } from "@/auth/access-token.guard"
import type { AuthenticatedRequest } from "@/auth/auth-request"
import { AllowAuthModes, AuthMode, Capability, RequireCapabilities } from "@/auth/authz"
import { CapabilityGuard } from "@/auth/capability.guard"
import type { RequestWithId } from "@/common/http/request-with-id"

import { GenerateInsightDto } from "./dto/generate-insight.dto"
import { ListInsightsDto } from "./dto/list-insights.dto"
import { ListNotificationsDto } from "./dto/list-notifications.dto"
import { InsightService } from "./insight.service"

function auditContext(request: RequestWithId) {
  return {
    ip: request.ip || null,
    requestId: request.requestId,
    userAgent: request.get("user-agent") ?? null,
  }
}

@Controller()
@UseGuards(AccessTokenGuard, CapabilityGuard)
@AllowAuthModes(AuthMode.Human)
@RequireCapabilities(Capability.ViewAnalytics)
export class InsightController {
  constructor(private readonly insights: InsightService) {}

  @Get("insights")
  list(@Query() query: ListInsightsDto) {
    return this.insights.list(query.page, query.pageSize, query.layer, query.scopeRef, query.sort)
  }

  @Post("insights/generate")
  @HttpCode(HttpStatus.OK)
  generate(@Body() body: GenerateInsightDto, @Req() request: AuthenticatedRequest) {
    return this.insights.generate(body.layer, body.scopeRef, request.authUser.id, body.force)
  }

  @Get("notifications")
  notifications(@Query() query: ListNotificationsDto, @Req() request: AuthenticatedRequest) {
    return this.insights.notifications(
      request.authUser.id,
      query.page,
      query.pageSize,
      query.unreadOnly,
      query.sort
    )
  }

  @Post("notifications/:id/read")
  @HttpCode(HttpStatus.OK)
  markRead(@Param("id", new ParseUUIDPipe()) id: string, @Req() request: AuthenticatedRequest) {
    return this.insights.markNotificationRead(id, request.authUser.id, auditContext(request))
  }
}
