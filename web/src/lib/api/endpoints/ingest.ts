import { z } from "zod"

import type { ReviewDecision } from "@/lib/domain"

import { apiFetch, apiFetchMapped, ContractError, isMockMode } from "../client"
import {
  batchRowSchema,
  batchSchema,
  ingestExceptionSchema,
  replayResultSchema,
  reviewItemSchema,
} from "../types"

export interface BatchFilters {
  contractorId?: string | null
  status?: string | null
  missingOnly?: boolean
  page?: number
  pageSize?: number
  sort?: string
}

export function listBatches(filters: BatchFilters = {}) {
  return apiFetch(
    {
      method: "GET",
      path: "/batches",
      query: {
        contractorId: filters.contractorId ?? undefined,
        missingOnly: filters.missingOnly,
        status: filters.status ?? undefined,
        page: filters.page,
        pageSize: filters.pageSize,
        sort: filters.sort,
      },
    },
    z.array(batchSchema)
  )
}

export function getBatch(id: string) {
  return apiFetch({ method: "GET", path: `/batches/${id}` }, batchSchema)
}

export function listBatchRows(
  id: string,
  filters: { page?: number; pageSize?: number; sort?: string } = {}
) {
  return apiFetch(
    { method: "GET", path: `/batches/${id}/rows`, query: filters },
    z.array(batchRowSchema)
  )
}

export function replaceBatch(input: {
  id: string
  file: File
  businessDate?: string
  shift?: "1" | "2"
}) {
  const formData = new FormData()
  formData.append("file", input.file)
  if (input.businessDate !== undefined) formData.append("businessDate", input.businessDate)
  if (input.shift !== undefined) formData.append("shift", input.shift)
  return apiFetchMapped(
    { method: "POST", path: `/batches/${input.id}/replace`, formData },
    batchSchema,
    batchResultAdapter
  )
}

export function uploadExcel(input: {
  file: File
  contractorId: string
  businessDate: string
  shift: "1" | "2"
  replaceExisting?: boolean
}) {
  const formData = new FormData()
  formData.append("file", input.file)
  formData.append("contractorId", input.contractorId)
  formData.append("businessDate", input.businessDate)
  formData.append("shift", input.shift)
  if (input.replaceExisting) formData.append("replaceExisting", "true")

  const request = { method: "POST" as const, path: "/ingest/excel", formData }
  return isMockMode()
    ? apiFetch(request, batchSchema)
    : apiFetchMapped(request, batchSchema, batchResultAdapter)
}

export interface ManualRow {
  hour: number
  unitType: string
  qtyUnits: number
  operatingHours: number
  fuelLiters: number
  productionBcm?: number | null
  ritCount?: number | null
  shortfallReason?: string | null
}

export function submitManual(input: {
  contractorCode: string
  businessDate: string
  shift: "1" | "2"
  rows: ManualRow[]
}) {
  const request = { method: "POST" as const, path: "/ingest/manual", body: input }
  return isMockMode()
    ? apiFetch(request, batchSchema)
    : apiFetchMapped(request, batchSchema, batchResultAdapter)
}

export interface ExceptionFilters {
  severity?: string | null
  status?: string | null
  contractorId?: string | null
  page?: number
  pageSize?: number
  sort?: string
}

export function listExceptions(filters: ExceptionFilters = {}) {
  return apiFetch(
    {
      method: "GET",
      path: "/exceptions",
      query: {
        severity: filters.severity ?? undefined,
        status: filters.status ?? undefined,
        contractorId: filters.contractorId ?? undefined,
        page: filters.page,
        pageSize: filters.pageSize,
        sort: filters.sort,
      },
    },
    z.array(ingestExceptionSchema)
  )
}

export function acknowledgeException(id: number, status: "resolved" | "dismissed") {
  return apiFetch(
    {
      method: "PATCH",
      path: `/exceptions/${String(id)}`,
      body: { decision: status === "resolved" ? "acknowledge" : "dismiss" },
    },
    ingestExceptionSchema
  )
}

export function listReviewItems(
  filters: { status?: string | null; page?: number; pageSize?: number; sort?: string } = {}
) {
  const request = {
    method: "GET" as const,
    path: "/review-items",
    query: {
      status: filters.status ?? undefined,
      page: filters.page,
      pageSize: filters.pageSize,
      sort: filters.sort,
    },
  }
  return isMockMode()
    ? apiFetch(request, z.array(reviewItemSchema))
    : apiFetchMapped(request, z.array(reviewItemSchema), (data) => {
        if (!Array.isArray(data)) throw new ContractError(request.path, ["data: expected an array"])
        return data.map(reviewItemAdapter)
      })
}

function reviewItemAdapter(value: unknown): unknown {
  if (typeof value !== "object" || value === null) return value
  const item = value as Record<string, unknown>
  if (!Array.isArray(item.candidates))
    throw new ContractError("/review-items", ["data.candidates: expected an array"])
  if (!Array.isArray(item.contractors))
    throw new ContractError("/review-items", ["data.contractors: expected an array"])
  if (!("qtyAtStake" in item))
    throw new ContractError("/review-items", ["data.qtyAtStake: expected a nullable value"])
  return {
    ...item,
    candidates: (item.candidates as unknown[]).map((candidate: unknown) => {
      if (typeof candidate !== "object" || candidate === null) return candidate
      const row = candidate as Record<string, unknown>
      return { ...row, unitTypeId: row.unitTypeId ?? row.id }
    }),
    contractors: item.contractors,
    qtyAtStake: item.qtyAtStake,
  }
}

function batchResultAdapter(value: unknown): unknown {
  if (typeof value !== "object" || value === null) return value
  const batch = value as Record<string, unknown>
  return {
    ...batch,
    contractorName: null,
    fileName: batch.fileName ?? null,
    importedBy: batch.importedBy ?? null,
    startedAt: batch.startedAt,
    completedAt: batch.completedAt ?? null,
    exceptions: Array.isArray(batch.exceptions)
      ? batch.exceptions.map((exception) => ({
          ...(exception as object),
          batchId: batch.id,
          contractorName: null,
        }))
      : (() => {
          throw new ContractError("ingest result", ["data.exceptions: expected an array"])
        })(),
  }
}

export interface ReviewDecisionInput {
  decision: ReviewDecision
  /** Required for merge and split. */
  unitTypeId?: string | null
}

export function resolveReviewItem(id: string, decision: ReviewDecisionInput) {
  return apiFetch(
    { method: "POST", path: `/review-items/${id}/resolve`, body: decision },
    replayResultSchema
  )
}

export function bulkResolveReviewItems(ids: string[], decision: ReviewDecisionInput) {
  return apiFetch(
    {
      method: "POST",
      path: "/review-items/bulk-resolve",
      body: { itemIds: ids, decision },
    },
    replayResultSchema
  )
}
