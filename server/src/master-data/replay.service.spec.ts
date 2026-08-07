import { ReplayService } from "./replay.service"

function fixture(overrides: Record<string, unknown> = {}) {
  const pipeline = { replayRawRow: jest.fn().mockResolvedValue(true) }
  const manager = {
    query: jest.fn().mockResolvedValue([
      {
        batch_id: "batch-1",
        batch_status: "needs_review",
        business_date: "2026-08-08",
        contractor_id: "contractor-1",
        context: null,
        exception_id: "exception-1",
        payload: { unit_type: "DREDGER 12/1" },
        raw_row_id: "raw-1",
        shift: "1",
        source: "manual",
      },
    ]),
  }
  Object.assign(manager, overrides)
  return { manager, pipeline, service: new ReplayService(pipeline as never) }
}

describe("ReplayService", () => {
  it("[A8] replays a quarantined spelling through the shared pipeline", async () => {
    const state = fixture()
    const result = await state.service.replay(
      state.manager as never,
      "DREDGER121",
      "unit-1",
      "user-1"
    )

    expect(result).toMatchObject({ batchesTouched: 1, factsCreated: 1, rowsReplayed: 1 })
    expect(state.pipeline.replayRawRow).toHaveBeenCalledWith(
      state.manager,
      expect.objectContaining({
        actorUserId: "user-1",
        batchId: "batch-1",
        exceptionId: "exception-1",
        rawRowId: "raw-1",
        unitTypeId: "unit-1",
      })
    )
  })

  it("[A10] returns the affected calculation period after a successful replay", async () => {
    const state = fixture()
    const result = await state.service.replay(
      state.manager as never,
      "DREDGER121",
      "unit-1",
      "user-1"
    )

    expect(result.recomputationPeriods).toEqual([
      { businessDate: "2026-08-08", contractorId: "contractor-1" },
    ])
  })

  it("[A11] skips a raw row marked replayed and creates no duplicate fact", async () => {
    const state = fixture({
      query: jest.fn().mockResolvedValue([
        {
          batch_id: "batch-1",
          business_date: "2026-08-08",
          contractor_id: "contractor-1",
          context: { replayed: true },
          exception_id: "exception-1",
          payload: { unit_type: "DREDGER 12/1" },
          raw_row_id: "raw-1",
        },
      ]),
    })

    const result = await state.service.replay(
      state.manager as never,
      "DREDGER121",
      "unit-1",
      "user-1"
    )

    expect(result).toMatchObject({ factsCreated: 0, rowsReplayed: 0 })
    expect(state.pipeline.replayRawRow).not.toHaveBeenCalled()
  })
})
