import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common"
import { FileInterceptor } from "@nestjs/platform-express"

import { AccessTokenGuard } from "@/auth/access-token.guard"
import type { AuthenticatedRequest } from "@/auth/auth-request"
import { AllowAuthModes, AuthMode, Capability, RequireCapabilities } from "@/auth/authz"
import { CapabilityGuard } from "@/auth/capability.guard"

import { ExcelParserService } from "./excel-parser.service"
import { invalidIngest } from "./ingest-errors"
import { IngestPipelineService } from "./ingest-pipeline.service"

interface UploadedFile {
  buffer: Buffer
  mimetype?: string
  originalname: string
}

@Controller("batches")
@UseGuards(AccessTokenGuard, CapabilityGuard)
@AllowAuthModes(AuthMode.Human)
export class BatchReplaceController {
  constructor(
    private readonly pipeline: IngestPipelineService,
    private readonly parser: ExcelParserService
  ) {}

  @Post(":id/replace")
  @HttpCode(HttpStatus.ACCEPTED)
  @RequireCapabilities(Capability.ImportData)
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 25 * 1024 * 1024 } }))
  async replace(
    @Param("id", new ParseUUIDPipe()) id: string,
    @UploadedFile() file: UploadedFile | undefined,
    @Body("businessDate") businessDate: string | undefined,
    @Body("shift") shift: string | undefined,
    @Req() request: AuthenticatedRequest
  ) {
    if (file === undefined || file.buffer.length === 0)
      throw invalidIngest("A non-empty Excel or CSV file is required")
    const extension = file.originalname.toLowerCase().split(".").pop()
    if (extension === undefined || !["xlsx", "xls", "csv"].includes(extension))
      throw invalidIngest("Only .xlsx, .xls, and .csv files are accepted")
    const parsed = this.parser.parse(file.buffer)
    return this.pipeline.replaceBatch(id, {
      businessDate,
      detectedMimeType: file.mimetype,
      fileBuffer: file.buffer,
      fileName: file.originalname,
      principal: request.authPrincipal,
      rawRows: parsed.rawRows,
      requestId: request.requestId,
      shift,
      rows: parsed.rows,
      actorUserId: request.authenticatedUserId,
    })
  }
}
