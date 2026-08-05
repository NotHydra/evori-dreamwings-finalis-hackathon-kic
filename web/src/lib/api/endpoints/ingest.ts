import { z } from "zod"

import type { ReviewDecision } from "@/lib/domain"

import { apiFetch } from "../client"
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

  return apiFetch({ method: "POST", path: "/ingest/excel", formData }, batchSchema)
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
  return apiFetch({ method: "POST", path: "/ingest/manual", body: input }, batchSchema)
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
  return apiFetch(
    {
      method: "GET",
      path: "/review-items",
      query: { status: filters.status ?? undefined, page: filters.page },
    },
    z.array(reviewItemSchema)
  )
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
