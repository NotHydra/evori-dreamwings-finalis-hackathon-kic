import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common"
import { FileInterceptor } from "@nestjs/platform-express"
import type { Response } from "express"

import { AccessTokenGuard } from "@/auth/access-token.guard"
import { ApiTokenGuard } from "@/auth/api-token.guard"
import type { AuthenticatedRequest, PrincipalRequest } from "@/auth/auth-request"
import {
  AllowAuthModes,
  AuthMode,
  Capability,
  FmsApiTokenRoute,
  RequireCapabilities,
} from "@/auth/authz"
import { CapabilityGuard } from "@/auth/capability.guard"
import { IngestSource, Shift } from "@/database/entities/database.enums"

import { IngestPayloadDto } from "./dto/ingest-payload.dto"
import { ExcelParserService } from "./excel-parser.service"
import { invalidIngest, missingIdempotencyKey } from "./ingest-errors"
import { IngestPipelineService } from "./ingest-pipeline.service"

interface UploadedIngestFile {
  buffer: Buffer
  originalname: string
}

@Controller("ingest")
export class IngestController {
  constructor(
    private readonly pipeline: IngestPipelineService,
    private readonly parser: ExcelParserService
  ) {}

  @Post("manual")
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(AccessTokenGuard, CapabilityGuard)
  @AllowAuthModes(AuthMode.Human)
  @RequireCapabilities(Capability.ImportData)
  async manual(@Body() payload: IngestPayloadDto, @Req() request: AuthenticatedRequest) {
    return this.pipeline.ingest(payload, IngestSource.Manual, {
      actorUserId: request.authenticatedUserId,
      principal: request.authPrincipal,
    })
  }

  @Post("fms")
  @UseGuards(ApiTokenGuard, CapabilityGuard)
  @FmsApiTokenRoute()
  @AllowAuthModes(AuthMode.ApiToken)
  @RequireCapabilities(Capability.SubmitFms)
  async fms(
    @Body() payload: IngestPayloadDto,
    @Req() request: PrincipalRequest,
    @Res({ passthrough: true }) response: Response
  ) {
    const idempotencyKey = request.headers["idempotency-key"]
    const key = Array.isArray(idempotencyKey) ? idempotencyKey[0] : idempotencyKey
    if (key === undefined || key.trim() === "") throw missingIdempotencyKey()
    const result = await this.pipeline.ingest(payload, IngestSource.ApiFms, {
      apiTokenId: request.authenticatedTokenId,
      idempotencyKey: key,
      principal: request.authPrincipal,
    })
    response.statusCode = result.replayed ? 200 : 202
    return result
  }

  @Post("excel")
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(AccessTokenGuard, CapabilityGuard)
  @AllowAuthModes(AuthMode.Human)
  @RequireCapabilities(Capability.ImportData)
  @UseInterceptors(FileInterceptor("file"))
  async excel(
    @UploadedFile() file: UploadedIngestFile | undefined,
    @Body("contractorId") contractorId: string,
    @Body("businessDate") businessDate: string,
    @Body("shift") shift: string,
    @Body("replaceExisting") replaceExisting: string | boolean | undefined,
    @Req() request: AuthenticatedRequest
  ) {
    if (file === undefined || file.buffer.length === 0)
      throw invalidIngest("A non-empty Excel or CSV file is required")
    if (
      contractorId.trim() === "" ||
      businessDate.trim() === "" ||
      ![Shift.One, Shift.Two].includes(shift as Shift)
    )
      throw invalidIngest("contractorId, businessDate, and shift are required")
    const rows = this.parser.parse(file.buffer)
    const payload: IngestPayloadDto = {
      businessDate,
      contractorCode: "",
      rows,
      shift: shift as Shift,
    }
    return this.pipeline.ingest(payload, IngestSource.ExcelImport, {
      actorUserId: request.authenticatedUserId,
      contractorId,
      fileName: file.originalname,
      principal: request.authPrincipal,
      replaceExisting: replaceExisting === true || replaceExisting === "true",
    })
  }
}
