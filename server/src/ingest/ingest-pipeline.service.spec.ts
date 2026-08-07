import { IngestPipelineService } from "./ingest-pipeline.service"

describe("IngestPipelineService replacement boundary", () => {
  it("rejects replacement of an unknown batch", async () => {
    const connection = {
      getDataSource: jest.fn().mockResolvedValue({
        getRepository: jest.fn().mockReturnValue({
          findOneBy: jest.fn().mockResolvedValue(null),
        }),
      }),
    }
    const service = new IngestPipelineService(
      connection as never,
      {} as never,
      {} as never,
      {} as never
    )

    await expect(
      service.replaceBatch("00000000-0000-0000-0000-000000000000", {
        actorUserId: "00000000-0000-0000-0000-000000000000",
        fileBuffer: Buffer.from("file"),
        fileName: "file.csv",
        rawRows: [],
        rows: [],
      })
    ).rejects.toMatchObject({ response: { code: "NOT_FOUND" } })
  })
})
