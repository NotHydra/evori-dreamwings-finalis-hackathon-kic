import { describe, expect, it } from "vitest"
import { z } from "zod"

import { ApiError, apiFetch, buildUrl, ContractError, setTransport } from "./client"

function transportReturning(status: number, payload: unknown) {
  setTransport(() => Promise.resolve({ status, payload }))
}

const schema = z.object({ frActual: z.number().nullable() })

describe("query string building", () => {
  it("resolves a relative API base against the browser origin", () => {
    expect(buildUrl("/api/v1", "/auth/login")).toBe(
      "http://localhost/api/v1/auth/login"
    )
  })

  it("drops absent parameters instead of sending empty ones", () => {
    const url = buildUrl("http://x/api/v1", "/fuel-ratio", {
      contractorId: "ctr-a",
      activity: undefined,
      from: null,
      to: "",
      page: 2,
    })
    expect(url).toBe("http://x/api/v1/fuel-ratio?contractorId=ctr-a&page=2")
  })
})

describe("successful responses", () => {
  it("returns the parsed payload and its meta", async () => {
    transportReturning(200, {
      data: { frActual: 1.677 },
      meta: { requestId: "r-1", generatedAt: "2026-08-05T00:00:00Z" },
      error: null,
    })
    const result = await apiFetch({ method: "GET", path: "/fuel-ratio" }, schema)
    expect(result.data.frActual).toBe(1.677)
    expect(result.meta.requestId).toBe("r-1")
  })

  it("keeps a null figure as null rather than coercing it", async () => {
    transportReturning(200, {
      data: { frActual: null },
      meta: { requestId: "r-2", generatedAt: "2026-08-05T00:00:00Z" },
      error: null,
    })
    const result = await apiFetch({ method: "GET", path: "/fuel-ratio" }, schema)
    expect(result.data.frActual).toBeNull()
  })

  it("carries provenance through when the server sends it", async () => {
    transportReturning(200, {
      data: { frActual: 1.677 },
      meta: {
        requestId: "r-3",
        generatedAt: "2026-08-05T00:00:00Z",
        provenance: {
          engineVersion: "1.0.0",
          denominatorBcm: 86930000,
          batchCoveragePct: 61,
          openExceptions: 4,
          provisional: true,
        },
      },
      error: null,
    })
    const result = await apiFetch({ method: "GET", path: "/fuel-ratio" }, schema)
    expect(result.meta.provenance?.provisional).toBe(true)
    expect(result.meta.provenance?.denominatorBcm).toBe(86930000)
  })
})

describe("failures", () => {
  it("raises a typed error carrying the code and request id", async () => {
    transportReturning(422, {
      data: null,
      meta: { requestId: "r-4" },
      error: { code: "PLAN_MISSING", message: "No monthly plan for the period" },
    })

    await expect(apiFetch({ method: "GET", path: "/fuel-ratio" }, schema)).rejects.toSatisfy(
      (error: unknown) =>
        error instanceof ApiError && error.is("PLAN_MISSING") && error.requestId === "r-4"
    )
  })

  it("still errors when the failure body is not a recognisable envelope", async () => {
    transportReturning(500, "<html>gateway</html>")
    await expect(apiFetch({ method: "GET", path: "/fuel-ratio" }, schema)).rejects.toBeInstanceOf(
      ApiError
    )
  })

  it("surfaces a contract mismatch with the offending path", async () => {
    transportReturning(200, {
      data: { frActual: "1.677" },
      meta: { requestId: "r-5", generatedAt: "2026-08-05T00:00:00Z" },
      error: null,
    })

    await expect(apiFetch({ method: "GET", path: "/fuel-ratio" }, schema)).rejects.toSatisfy(
      (error: unknown) =>
        error instanceof ContractError && error.issues.some((i) => i.startsWith("data.frActual"))
    )
  })

  it("does not let a missing envelope pass as data", async () => {
    transportReturning(200, { frActual: 1.677 })
    await expect(apiFetch({ method: "GET", path: "/fuel-ratio" }, schema)).rejects.toBeInstanceOf(
      ContractError
    )
  })
})
