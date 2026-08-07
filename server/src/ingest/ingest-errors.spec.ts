import {
  batchConflict,
  batchDuplicate,
  invalidIngest,
  missingIdempotencyKey,
} from "./ingest-errors"

describe("ingest errors", () => {
  it("returns typed conflict errors", () => {
    expect(batchConflict("conflict").getResponse()).toMatchObject({
      code: "BATCH_CONFLICT",
      message: "conflict",
    })
    expect(batchDuplicate().getResponse()).toMatchObject({
      code: "BATCH_DUPLICATE",
    })
  })

  it("returns typed validation errors with details", () => {
    expect(invalidIngest("invalid", { field: "hour" }).getResponse()).toEqual({
      code: "VALIDATION_ERROR",
      details: { field: "hour" },
      message: "invalid",
    })
    expect(missingIdempotencyKey().getResponse()).toMatchObject({
      code: "VALIDATION_ERROR",
      message: "Idempotency-Key header is required",
    })
  })
})
