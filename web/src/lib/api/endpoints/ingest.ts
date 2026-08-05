import { z } from "zod"

import type { ReviewDecision } from "@/lib/domain"

import { apiFetch, apiFetchMapped, isMockMode } from "../client"
import { batchSchema, ingestExceptionSchema, replayResultSchema, reviewItemSchema } from "../types"

export interface BatchFilters {
  contractorId?: string | null
  status?: string | null
  page?: number
  pageSize?: number
}

export function listBatches(filters: BatchFilters = {}) {
  return apiFetch(
    {
      method: "GET",
      path: "/batches",
      query: {
        contractorId: filters.contractorId ?? undefined,
        status: filters.status ?? undefined,
        page: filters.page,
        pageSize: filters.pageSize,
      },
    },
    z.array(batchSchema)
  )
}

export function getBatch(id: string) {
  return apiFetch({ method: "GET", path: `/batches/${id}` }, batchSchema)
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
      },
    },
    z.array(ingestExceptionSchema)
  )
}

export function acknowledgeException(id: number, status: "resolved" | "dismissed") {
  return apiFetch(
    { method: "PATCH", path: `/exceptions/${String(id)}`, body: { status } },
    ingestExceptionSchema
  )
}

export function listReviewItems(filters: { status?: string | null; page?: number } = {}) {
  const request = {
    method: "GET" as const,
    path: "/review-items",
    query: { status: filters.status ?? undefined, page: filters.page },
  }
  return isMockMode()
    ? apiFetch(request, z.array(reviewItemSchema))
    : apiFetchMapped(request, z.array(reviewItemSchema), (data) => {
        const value = data as { items?: unknown[] }
        return (value.items ?? []).map(reviewItemAdapter)
      })
}

function reviewItemAdapter(value: unknown): unknown {
  if (typeof value !== "object" || value === null) return value
  const item = value as Record<string, unknown>
  const rawCandidates: unknown[] = Array.isArray(item.candidates) ? item.candidates : []
  return {
    ...item,
    candidates: rawCandidates.map((candidate) => {
      if (typeof candidate !== "object" || candidate === null) return candidate
      const row = candidate as Record<string, unknown>
      return { ...row, unitTypeId: row.unitTypeId ?? row.id }
    }),
    contractors: item.contractors ?? [],
    qtyAtStake: item.qtyAtStake ?? null,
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
      : [],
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
    { method: "POST", path: "/review-items/bulk-resolve", body: { ids, ...decision } },
    replayResultSchema
  )
}
