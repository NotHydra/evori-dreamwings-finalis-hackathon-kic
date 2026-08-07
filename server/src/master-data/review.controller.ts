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

import { BulkResolveReviewItemsDto } from "./dto/bulk-resolve-review-items.dto"
import { ListReviewItemsDto } from "./dto/list-review-items.dto"
import { ResolveReviewItemDto } from "./dto/resolve-review-item.dto"
import { ReviewService } from "./review.service"

function auditContext(request: RequestWithId) {
  return {
    ip: request.ip || null,
    requestId: request.requestId,
    userAgent: request.get("user-agent") ?? null,
  }
}

@Controller("review-items")
@UseGuards(AccessTokenGuard, CapabilityGuard)
export class ReviewController {
  constructor(private readonly reviews: ReviewService) {}

  @Get()
  @AllowAuthModes(AuthMode.Human)
  @RequireCapabilities(Capability.ReviewExceptions)
  list(@Query() query: ListReviewItemsDto) {
    return this.reviews.list(query.page, query.pageSize, query.status, query.sort)
  }

  @Post(":id/resolve")
  @HttpCode(HttpStatus.OK)
  @AllowAuthModes(AuthMode.Human)
  @RequireCapabilities(Capability.ManageMasterData)
  resolve(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() body: ResolveReviewItemDto,
    @Req() request: AuthenticatedRequest
  ) {
    return this.reviews.resolve(id, body, request.authUser.id, auditContext(request))
  }

  @Post("bulk-resolve")
  @HttpCode(HttpStatus.OK)
  @AllowAuthModes(AuthMode.Human)
  @RequireCapabilities(Capability.ManageMasterData)
  bulkResolve(@Body() body: BulkResolveReviewItemsDto, @Req() request: AuthenticatedRequest) {
    return this.reviews.bulkResolve(
      body.itemIds,
      body.decision,
      request.authUser.id,
      auditContext(request)
    )
  }
}
