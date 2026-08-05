import {
  BadRequestException,
  ConflictException,
  UnprocessableEntityException,
} from "@nestjs/common"

export const IngestErrorCode = {
  BatchConflict: "BATCH_CONFLICT",
  BatchDuplicate: "BATCH_DUPLICATE",
  ContractorUnknown: "CONTRACTOR_UNKNOWN",
  FileParse: "FILE_PARSE_FAILED",
} as const

export function batchConflict(message: string): ConflictException {
  return new ConflictException({ code: IngestErrorCode.BatchConflict, message })
}

export function batchDuplicate(): ConflictException {
  return new ConflictException({
    code: IngestErrorCode.BatchDuplicate,
    message: "An identical batch has already been imported",
  })
}

export function invalidIngest(message: string, details?: unknown): UnprocessableEntityException {
  return new UnprocessableEntityException({ code: "VALIDATION_ERROR", details, message })
}

export function missingIdempotencyKey(): BadRequestException {
  return new BadRequestException({
    code: "VALIDATION_ERROR",
    message: "Idempotency-Key header is required",
  })
}
