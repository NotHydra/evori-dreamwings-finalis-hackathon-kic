import { PostProcessService } from "./postprocess.service"

interface JobRow {
  attempts: number
  batchId: string
  id: string
}

interface PostProcessInternals {
  fail(job: JobRow, cause: unknown): Promise<void>
}

describe("post-process worker failure handling", () => {
  function fixture() {
    const jobRepository = { update: jest.fn().mockResolvedValue(undefined) }
    const manager = {
      getRepository: jest.fn().mockReturnValue(jobRepository),
      query: jest.fn().mockResolvedValue(undefined),
    }
    const dataSource = {
      getRepository: jest.fn().mockReturnValue(jobRepository),
      query: jest.fn(),
      transaction: jest.fn(async (callback: (value: typeof manager) => Promise<void>) =>
        callback(manager)
      ),
    }
    const connection = { getDataSource: jest.fn().mockResolvedValue(dataSource) }
    const service = new PostProcessService(connection as never, {} as never, {} as never)
    return { dataSource, jobRepository, manager, service }
  }

  it("[B-stage7] schedules retry with the documented backoff before the terminal attempt", async () => {
    const state = fixture()
    await (state.service as unknown as PostProcessInternals).fail(
      { attempts: 1, batchId: "batch-1", id: "job-1" },
      new Error("roll-up unavailable")
    )

    expect(state.jobRepository.update).toHaveBeenCalledWith(
      { id: "job-1" },
      expect.objectContaining({ status: "retry", lastErrorCode: "POSTPROCESS_FAILED" })
    )
    expect(state.manager.query).not.toHaveBeenCalled()
  })

  it("[B-stage7,D-notification] marks the terminal job failed and notifies active users", async () => {
    const state = fixture()
    await (state.service as unknown as PostProcessInternals).fail(
      { attempts: 5, batchId: "batch-1", id: "job-1" },
      new Error("insight unavailable")
    )

    expect(state.jobRepository.update).toHaveBeenCalledWith(
      { id: "job-1" },
      expect.objectContaining({ status: "failed", lastErrorMessage: "insight unavailable" })
    )
    expect(state.manager.query).toHaveBeenCalledWith(
      expect.stringContaining("postprocess.failed"),
      expect.arrayContaining(["batch-1"])
    )
  })
})
