import { z } from "zod"

export const pageSchema = z.object({
  number: z.number().int(),
  size: z.number().int(),
  totalItems: z.number().int(),
  totalPages: z.number().int(),
})

/** What the figures were computed from. Mandatory on analytical responses. */
const rawProvenanceSchema = z.object({
  engineVersion: z.string(),
  spoVersion: z.string().nullish(),
  monthlyPlanId: z.string().nullish(),
  denominatorBcm: z.number().nullable().optional(),
  batchCoveragePct: z.number().nullable().optional(),
  openExceptions: z.number().int(),
  provisional: z.boolean(),
  spoVersionIds: z.array(z.string()).optional(),
  monthlyPlanIds: z.array(z.string()).optional(),
  targetIds: z.array(z.string()).optional(),
  denominator: z.number().nullable().optional(),
  coverage: z
    .object({
      expectedBatches: z.number().int(),
      presentBatches: z.number().int(),
      ratio: z.number(),
      floor: z.number(),
    })
    .nullable()
    .optional(),
})

export const provenanceSchema = rawProvenanceSchema.transform((value) => ({
  ...value,
  denominatorBcm: value.denominatorBcm ?? value.denominator ?? null,
  batchCoveragePct:
    value.batchCoveragePct ??
    (value.coverage === null || value.coverage?.ratio == null ? null : value.coverage.ratio * 100),
  spoVersion: value.spoVersion ?? value.spoVersionIds?.[0] ?? null,
  monthlyPlanId: value.monthlyPlanId ?? value.monthlyPlanIds?.[0] ?? null,
}))

export const metaSchema = z.object({
  requestId: z.string(),
  generatedAt: z.string(),
  page: pageSchema.optional(),
  provenance: provenanceSchema.optional(),
})

export const apiErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z.unknown().optional(),
})

export type Page = z.infer<typeof pageSchema>
export type Provenance = z.infer<typeof provenanceSchema>
export type Meta = z.infer<typeof metaSchema>
export type ApiErrorBody = z.infer<typeof apiErrorSchema>

/** The envelope shell. `data` is parsed separately so failures point at the payload, not the wrapper. */
export const envelopeShellSchema = z.object({
  data: z.unknown(),
  meta: metaSchema,
  error: z.null(),
})

export const errorEnvelopeSchema = z.object({
  data: z.null(),
  meta: metaSchema.partial().optional(),
  error: apiErrorSchema,
})

export const ERROR_CODES = [
  "VALIDATION_ERROR",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "BATCH_DUPLICATE",
  "BATCH_CONFLICT",
  "ALIAS_CONFLICT",
  "UNIT_UNKNOWN",
  "UNIT_AMBIGUOUS",
  "SPO_MISSING",
  "PLAN_MISSING",
  "PRICE_MISSING",
  "INSUFFICIENT_HISTORY",
  "RATE_LIMITED",
  "INTERNAL_ERROR",
  "LLM_UNAVAILABLE",
  "INSIGHT_NUMERIC_VIOLATION",
  "INFERENCE_UNAVAILABLE",
  "INFERENCE_TIMEOUT",
] as const

export type ErrorCode = (typeof ERROR_CODES)[number]

export function isErrorCode(value: string): value is ErrorCode {
  return (ERROR_CODES as readonly string[]).includes(value)
}
