import { z } from "zod"

import {
  type ApiErrorBody,
  envelopeShellSchema,
  type ErrorCode,
  errorEnvelopeSchema,
  isErrorCode,
  type Meta,
} from "./envelope"

export type QueryValue = string | number | boolean | null | undefined

export interface ApiRequest {
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"
  path: string
  query?: Record<string, QueryValue>
  body?: unknown
  /** multipart/form-data bodies bypass JSON encoding. */
  formData?: FormData
  headers?: Record<string, string>
  signal?: AbortSignal
}

export interface RawResponse {
  status: number
  payload: unknown
}

export type Transport = (request: ApiRequest) => Promise<RawResponse>

export class ApiError extends Error {
  /** Usually an ErrorCode, but a server may introduce one this client does not know yet. */
  readonly code: string
  readonly status: number
  readonly requestId: string | undefined
  readonly details: ApiErrorBody["details"]

  constructor(args: {
    code: string
    message: string
    status: number
    requestId?: string
    details?: ApiErrorBody["details"]
  }) {
    super(args.message)
    this.name = "ApiError"
    this.code = args.code
    this.status = args.status
    this.requestId = args.requestId
    this.details = args.details
  }

  is(code: ErrorCode): boolean {
    return this.code === code
  }
}

/** A response that parsed as HTTP but not as the contract. Surfaced, never swallowed. */
export class ContractError extends Error {
  readonly path: string
  readonly issues: string[]

  constructor(path: string, issues: string[]) {
    super(`Response for ${path} does not match the API contract`)
    this.name = "ContractError"
    this.path = path
    this.issues = issues
  }
}

export interface ApiResult<T> {
  data: T
  meta: Meta
}

let accessToken: string | null = null
let refreshToken: string | null = null
let refreshInFlight: Promise<boolean> | null = null
let onRefresh: ((tokens: { accessToken: string; refreshToken: string }) => void) | null = null
let onRefreshFailure: (() => void) | null = null

export function setAccessToken(token: string | null): void {
  accessToken = token
}

export function getAccessToken(): string | null {
  return accessToken
}

export function setRefreshToken(token: string | null): void {
  refreshToken = token
}

export function setRefreshHandlers(
  success: ((tokens: { accessToken: string; refreshToken: string }) => void) | null,
  failure: (() => void) | null = null
): void {
  onRefresh = success
  onRefreshFailure = failure
}

function resolveBaseUrl(base: string): string {
  const trimmed = base.replace(/\/+$/, "")
  if (/^[a-z][a-z\d+.-]*:\/\//i.test(trimmed)) return trimmed
  const origin = typeof window === "undefined" ? "http://localhost" : window.location.origin
  return new URL(trimmed, origin).toString().replace(/\/+$/, "")
}

export function buildUrl(base: string, path: string, query?: Record<string, QueryValue>): string {
  const url = new URL(`${resolveBaseUrl(base)}${path}`)
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === null || value === undefined || value === "") continue
    url.searchParams.set(key, String(value))
  }
  return url.toString()
}

function createFetchTransport(baseUrl: string): Transport {
  const send = async (request: ApiRequest): Promise<RawResponse> => {
    const headers: Record<string, string> = { Accept: "application/json", ...request.headers }
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`

    let body: BodyInit | undefined
    if (request.formData) {
      body = request.formData
    } else if (request.body !== undefined) {
      headers["Content-Type"] = "application/json"
      body = JSON.stringify(request.body)
    }

    const response = await fetch(buildUrl(baseUrl, request.path, request.query), {
      method: request.method,
      headers,
      body,
      signal: request.signal,
    })

    const text = await response.text()
    const payload: unknown = (() => {
      if (!text) return null
      try {
        return JSON.parse(text) as unknown
      } catch {
        return text
      }
    })()
    return { status: response.status, payload }
  }

  const refresh = async (): Promise<boolean> => {
    if (refreshToken === null) return false
    if (refreshInFlight !== null) return refreshInFlight
    refreshInFlight = (async () => {
      try {
        const response = await fetch(buildUrl(baseUrl, "/auth/refresh"), {
          method: "POST",
          headers: { Accept: "application/json", "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken }),
        })
        const payload: unknown = await response.json()
        const data =
          typeof payload === "object" && payload !== null && "data" in payload
            ? (payload as { data?: unknown }).data
            : null
        if (
          response.ok &&
          typeof data === "object" &&
          data !== null &&
          typeof (data as { accessToken?: unknown }).accessToken === "string" &&
          typeof (data as { refreshToken?: unknown }).refreshToken === "string"
        ) {
          const tokens = data as { accessToken: string; refreshToken: string }
          accessToken = tokens.accessToken
          refreshToken = tokens.refreshToken
          onRefresh?.(tokens)
          return true
        }
      } catch {
        // A refresh failure is handled as a signed-out session below.
      }
      accessToken = null
      refreshToken = null
      onRefreshFailure?.()
      return false
    })().finally(() => {
      refreshInFlight = null
    })
    return refreshInFlight
  }

  return async (request) => {
    const response = await send(request)
    if (
      response.status !== 401 ||
      request.path === "/auth/login" ||
      request.path === "/auth/refresh" ||
      request.path === "/auth/logout"
    )
      return response
    if (!(await refresh())) return response
    return send(request)
  }
}

let transport: Transport | null = null

export function setTransport(next: Transport): void {
  transport = next
}

function resolveTransport(): Transport {
  if (!transport) {
    transport = createFetchTransport(
      (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "/api/v1"
    )
  }
  return transport
}

export function isMockMode(): boolean {
  return (import.meta.env.VITE_API_MODE as string | undefined) !== "live"
}

function issuesOf(error: z.ZodError, prefix: string): string[] {
  return error.issues.map((issue) => `${prefix}.${issue.path.join(".")}: ${issue.message}`)
}

export async function apiFetch<T extends z.ZodType>(
  request: ApiRequest,
  schema: T
): Promise<ApiResult<z.infer<T>>> {
  const { status, payload } = await resolveTransport()(request)

  if (status >= 400) {
    const parsed = errorEnvelopeSchema.safeParse(payload)
    if (parsed.success) {
      throw new ApiError({
        code: parsed.data.error.code,
        message: parsed.data.error.message,
        status,
        requestId: parsed.data.meta?.requestId,
        details: parsed.data.error.details,
      })
    }
    throw new ApiError({
      code: "INTERNAL_ERROR",
      message: `Request to ${request.path} failed with status ${String(status)}`,
      status,
    })
  }

  const shell = envelopeShellSchema.safeParse(payload)
  if (!shell.success) {
    throw new ContractError(request.path, issuesOf(shell.error, "envelope"))
  }

  const parsed = schema.safeParse(shell.data.data)
  if (!parsed.success) {
    throw new ContractError(request.path, issuesOf(parsed.error, "data"))
  }

  return { data: parsed.data, meta: shell.data.meta }
}

/** Parse a live response once, then validate the UI adapter's normalized shape. */
export async function apiFetchMapped<T extends z.ZodType>(
  request: ApiRequest,
  schema: T,
  map: (data: unknown, meta: Meta) => unknown
): Promise<ApiResult<z.infer<T>>> {
  const response = await apiFetch(request, z.unknown())
  const parsed = schema.safeParse(map(response.data, response.meta))
  if (!parsed.success) {
    throw new ContractError(
      request.path,
      parsed.error.issues.map((issue) => `data.${issue.path.join(".")}: ${issue.message}`)
    )
  }
  return { data: parsed.data, meta: response.meta }
}

export function errorCodeOf(error: unknown): ErrorCode | null {
  if (error instanceof ApiError && isErrorCode(error.code)) return error.code
  return null
}
