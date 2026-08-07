/// <reference types="node" />

import { readFileSync } from "node:fs"
import { resolve } from "node:path"

import { describe, expect, it } from "vitest"

import { contractOperations, liveContractFixtures } from "./contract-fixtures"
import { envelopeShellSchema } from "./envelope"
import { batchSchema, reviewItemSchema } from "./types"

describe("live API contract fixtures", () => {
  it("tracks all 69 operations in the design contract exactly once", () => {
    expect(contractOperations).toHaveLength(69)
    expect(new Set(contractOperations.map((operation) => operation.id)).size).toBe(69)
    expect(
      new Set(contractOperations.map((operation) => `${operation.method} ${operation.path}`)).size
    ).toBe(69)
  })

  it("marks every list operation as an array response", () => {
    expect(contractOperations.filter((operation) => operation.response === "list")).toHaveLength(22)
  })

  it("provides a concrete response fixture for every operation", () => {
    const fixtures = liveContractFixtures.responseByOperation as Record<string, unknown>
    expect(Object.keys(fixtures)).toHaveLength(contractOperations.length)
    for (const operation of contractOperations) {
      expect(fixtures).toHaveProperty(operation.id)
      const fixture = fixtures[operation.id]
      if (operation.response === "list") expect(fixture).toEqual(expect.any(Array))
      if (operation.response === "empty") expect(fixture).toBeNull()
      if (operation.response === "object") expect(fixture).toEqual(expect.any(Object))
    }
  })

  it("keeps the client inventory synchronized with the OpenAPI path methods", () => {
    const document = readFileSync(
      resolve(process.cwd(), "../docs/system-design/09-api-contract.md"),
      "utf8"
    )
    const yamlBlock = document.match(/```yaml\n([\s\S]*?)```/)?.[1]
    if (yamlBlock === undefined) throw new Error("OpenAPI YAML block is missing")
    const pathsStart = yamlBlock.indexOf("\npaths:\n")
    const componentsStart = yamlBlock.indexOf("\ncomponents:\n", pathsStart)
    if (pathsStart === -1 || componentsStart === -1) {
      throw new Error("OpenAPI paths section is missing")
    }
    const pathsSection = yamlBlock.slice(pathsStart + "\npaths:\n".length, componentsStart)

    const operations = new Set<string>()
    let currentPath: string | undefined
    for (const line of pathsSection.split("\n")) {
      const path = line.match(/^\x20{2}(\/[^:]+):$/)?.[1]
      if (path !== undefined) {
        currentPath = path
        continue
      }
      const method = line.match(/^\x20{4}(get|post|put|patch|delete):$/)?.[1]
      if (currentPath !== undefined && method !== undefined) {
        operations.add(`${method.toUpperCase()} ${currentPath}`)
      }
    }

    expect(operations).toEqual(
      new Set(contractOperations.map((operation) => `${operation.method} ${operation.path}`))
    )
  })

  it("keeps canonical lists and pagination outside data", () => {
    const parsed = envelopeShellSchema.parse(liveContractFixtures.listEnvelope)
    expect(Array.isArray(parsed.data)).toBe(true)
    expect(parsed.meta.page).toMatchObject({ number: 1, size: 50 })
  })

  it("keeps batch post-processing public and review context enriched", () => {
    expect(batchSchema.parse(liveContractFixtures.batch).postProcess?.status).toBe("pending")
    expect(reviewItemSchema.parse(liveContractFixtures.reviewItem).qtyAtStake).toBeNull()
  })
})
