import { ConfigService } from "@nestjs/config"

import { InferenceClient } from "./inference.client"

function client(): InferenceClient {
  return new InferenceClient(
    new ConfigService({
      INFERENCE_ENABLED: true,
      INFERENCE_SERVER_TIMEOUT_MS: 1000,
      INFERENCE_SERVER_TOKEN: "secret",
      INFERENCE_SERVER_URL: "http://inference:8001",
    })
  )
}

describe("InferenceClient", () => {
  afterEach(() => jest.restoreAllMocks())

  it("validates a successful alias response", async () => {
    jest.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              activity: "hauling",
              code: "HD785-7",
              id: "unit-1",
              normalized_name: "HD7857",
              rank: 1,
              score: 0.9,
            },
          ],
          model_version: "alias-v1",
          status: "ready",
        }),
        { status: 200 }
      )
    )

    await expect(
      client().rankAlias({
        candidates: [
          { activity: "hauling", code: "HD785-7", id: "unit-1", normalized_name: "HD7857" },
        ],
        raw_name: "HD7857OTD",
      })
    ).resolves.toMatchObject({ model_version: "alias-v1" })
  })

  it("keeps upstream client errors distinct from service outages", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(JSON.stringify({ detail: "Invalid inference token" }), { status: 401 })
      )

    await expect(client().readiness()).rejects.toMatchObject({
      response: { code: "INFERENCE_UNAUTHORIZED" },
      status: 401,
    })
  })

  it("rejects malformed successful payloads", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ status: "ready" }), { status: 200 }))

    await expect(client().readiness()).rejects.toMatchObject({
      response: { code: "INFERENCE_MALFORMED_RESPONSE" },
      status: 503,
    })
  })
})
