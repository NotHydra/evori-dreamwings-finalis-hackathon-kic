import { DataSource } from "typeorm"

import { AppSettingEntity } from "@/database/entities/app-setting.entity"
import { ReviewStatus } from "@/database/entities/database.enums"
import { ReviewItemEntity } from "@/database/entities/review-item.entity"
import { UnitAliasEntity } from "@/database/entities/unit-alias.entity"
import { InferenceClient } from "@/inference/inference.client"

import { AliasResolutionService } from "./alias-resolution.service"

interface RepositoryMocks {
  alias: {
    findOneBy: jest.Mock
    insert: jest.Mock
  }
  review: {
    findOne: jest.Mock
    findOneBy: jest.Mock
    create: jest.Mock
    save: jest.Mock
  }
  settings: {
    find: jest.Mock
  }
  units: {
    find: jest.Mock
    findOneBy: jest.Mock
  }
}

function fixture(overrides: Partial<RepositoryMocks> = {}) {
  const repositories: RepositoryMocks = {
    alias: {
      findOneBy: jest.fn().mockResolvedValue(null),
      insert: jest.fn().mockResolvedValue(undefined),
    },
    review: {
      findOne: jest.fn().mockResolvedValue(null),
      findOneBy: jest.fn().mockResolvedValue(null),
      create: jest.fn((value: unknown) => value),
      save: jest.fn((value: unknown) => Promise.resolve(Object.assign({ id: "review-1" }, value))),
    },
    settings: {
      find: jest.fn().mockResolvedValue([]),
    },
    units: {
      find: jest.fn().mockResolvedValue([]),
      findOneBy: jest.fn().mockResolvedValue(null),
    },
    ...overrides,
  }
  const manager = {
    getRepository: (entity: unknown) => {
      if (entity === UnitAliasEntity) return repositories.alias
      if (entity === ReviewItemEntity) return repositories.review
      return repositories.units
    },
    query: jest.fn().mockResolvedValue([]),
  }
  const dataSource = {
    getRepository: (entity: unknown) => {
      if (entity === AppSettingEntity) return repositories.settings
      if (entity === UnitAliasEntity) return repositories.alias
      if (entity === ReviewItemEntity) return repositories.review
      return repositories.units
    },
    transaction: jest.fn(async (callback: (value: typeof manager) => Promise<unknown>) =>
      callback(manager)
    ),
  } as unknown as DataSource
  const connection = { getDataSource: jest.fn().mockResolvedValue(dataSource) }
  const inference = {
    rankAlias: jest.fn().mockResolvedValue({
      candidates: [{ id: "unit-1", rank: 1, score: 0.91 }],
      model_version: "alias-test-v1",
    }),
  } as unknown as InferenceClient
  const auditService = { record: jest.fn().mockResolvedValue(undefined) }
  return {
    auditService,
    connection,
    dataSource,
    inference,
    repositories,
    service: new AliasResolutionService(connection as never, inference, auditService),
  }
}

describe("AliasResolutionService", () => {
  it("[A1-A4,A15] auto-creates an alias for an exact canonical spelling", async () => {
    const unit = { activity: "hauling", code: "HD7857", id: "unit-1", isActive: true }
    const state = fixture({
      units: {
        find: jest.fn().mockResolvedValue([unit]),
        findOneBy: jest.fn().mockResolvedValue(null),
      },
    })

    await expect(state.service.resolve("HD7857", { actorUserId: "user-1" })).resolves.toMatchObject(
      {
        aliasCreated: true,
        code: "HD7857",
        status: "resolved",
        unitTypeId: "unit-1",
      }
    )
    expect(state.repositories.alias.insert).toHaveBeenCalled()
  })

  it("[A6-A7,D2] enriches a review candidate with inference metadata and audits the queue", async () => {
    const unit = { activity: "hauling", code: "HD7857", id: "unit-1", isActive: true }
    const state = fixture({
      units: {
        find: jest.fn().mockResolvedValue([unit]),
        findOneBy: jest.fn().mockResolvedValue(null),
      },
    })

    const result = await state.service.resolve("HD785", {
      actorUserId: "user-1",
      audit: { ip: null, requestId: "request-1", userAgent: null },
      declaredActivity: "hauling",
    })

    expect(result.status).toBe("needs_review")
    if (result.status === "needs_review") {
      expect(result.candidates[0]).toMatchObject({
        inferenceStatus: "available",
        mlModelVersion: "alias-test-v1",
        mlRank: 1,
        mlScore: 0.91,
      })
    }
    expect(state.repositories.review.save).toHaveBeenCalled()
  })

  it("[A6] increments an existing pending review item", async () => {
    const pending = {
      candidates: [],
      id: "review-pending",
      occurrenceCount: 2,
      status: ReviewStatus.Pending,
    }
    const unit = { activity: "hauling", code: "OTHER", id: "unit-1", isActive: true }
    const state = fixture({
      review: {
        findOne: jest.fn().mockResolvedValue(pending),
        findOneBy: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        save: jest.fn((value: unknown) => Promise.resolve(value)),
      },
      units: {
        find: jest.fn().mockResolvedValue([unit]),
        findOneBy: jest.fn().mockResolvedValue(null),
      },
    })

    await state.service.resolve("UNKNOWN", { declaredActivity: "hauling" })

    expect(pending.occurrenceCount).toBe(3)
    expect(state.repositories.review.save).toHaveBeenCalledWith(pending)
  })

  it("[A6] increments a dismissed review item without creating a new one", async () => {
    const dismissed = {
      candidates: [],
      id: "review-dismissed",
      occurrenceCount: 4,
      status: ReviewStatus.Dismissed,
    }
    const unit = { activity: "hauling", code: "OTHER", id: "unit-1", isActive: true }
    const state = fixture({
      review: {
        findOne: jest.fn().mockResolvedValue(null),
        findOneBy: jest.fn().mockResolvedValue(dismissed),
        create: jest.fn(),
        save: jest.fn((value: unknown) => Promise.resolve(value)),
      },
      units: {
        find: jest.fn().mockResolvedValue([unit]),
        findOneBy: jest.fn().mockResolvedValue(null),
      },
    })

    await state.service.resolve("UNKNOWN", { declaredActivity: "hauling" })

    expect(dismissed.occurrenceCount).toBe(5)
    expect(state.repositories.review.save).toHaveBeenCalledWith(dismissed)
  })

  it("[A15] audits an automatic alias decision as reversible automation", async () => {
    const state = fixture({
      units: {
        find: jest
          .fn()
          .mockResolvedValue([
            { activity: "hauling", code: "RF85MW", id: "unit-1", isActive: true },
          ]),
        findOneBy: jest.fn().mockResolvedValue(null),
      },
    })

    await state.service.resolve("RF-85MW", { actorUserId: "user-1" })

    expect(state.auditService.record).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ action: "alias.auto_map" })
    )
    const auditCalls = state.auditService.record.mock.calls as unknown[][]
    const auditInput = auditCalls[0]?.[1] as { afterState?: { auto?: boolean } } | undefined
    expect(auditInput?.afterState?.auto).toBe(true)
  })
})
