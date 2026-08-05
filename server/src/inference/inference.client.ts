import { HttpException, Injectable, ServiceUnavailableException } from "@nestjs/common"
import { ConfigService } from "@nestjs/config"

import type {
  InferenceAliasRequest,
  InferenceAliasResponse,
  InferenceForecastRequest,
  InferenceForecastResponse,
  InferenceReadinessResponse,
} from "./inference.types"

interface InferenceErrorPayload {
  code: string
  message: string
  details?: unknown
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function isAliasResponse(value: unknown): value is InferenceAliasResponse {
  return (
    isRecord(value) &&
    value.status === "ready" &&
    typeof value.model_version === "string" &&
    Array.isArray(value.candidates) &&
    value.candidates.every(
      (candidate) =>
        isRecord(candidate) &&
        typeof candidate.id === "string" &&
        typeof candidate.code === "string" &&
        typeof candidate.activity === "string" &&
        typeof candidate.normalized_name === "string" &&
        Number.isInteger(candidate.rank) &&
        typeof candidate.score === "number" &&
        Number.isFinite(candidate.score)
    )
  )
}

function isForecastResponse(value: unknown): value is InferenceForecastResponse {
  return (
    isRecord(value) &&
    value.status === "ready" &&
    typeof value.model_version === "string" &&
    Array.isArray(value.t) &&
    Array.isArray(value.yhat) &&
    Array.isArray(value.lower) &&
    Array.isArray(value.upper) &&
    value.t.length === value.yhat.length &&
    value.t.length === value.lower.length &&
    value.t.length === value.upper.length &&
    value.t.every((item) => typeof item === "string") &&
    [value.yhat, value.lower, value.upper].every((items) =>
      items.every((item) => typeof item === "number" && Number.isFinite(item))
    ) &&
    typeof value.method === "string" &&
    isRecord(value.params) &&
    typeof value.fit_from === "string" &&
    typeof value.fit_to === "string" &&
    isRecord(value.quality) &&
    typeof value.quality.mape === "number" &&
    typeof value.quality.rmse === "number" &&
    isRecord(value.provenance)
  )
}

function isReadinessResponse(value: unknown): value is InferenceReadinessResponse {
  if (!isRecord(value) || value.status !== "ready") return false
  const models = value.models
  if (!isRecord(models)) return false
  return ["alias", "forecast"].every((key) => {
    const model: unknown = models[key]
    return (
      isRecord(model) &&
      typeof model.model_version === "string" &&
      typeof model.artifact_hash === "string"
    )
  })
}

function unavailable(
  code: string,
  message: string,
  details?: unknown
): ServiceUnavailableException {
  return new ServiceUnavailableException({ code, details, message })
}

@Injectable()
export class InferenceClient {
  private readonly enabled: boolean
  private readonly baseUrl: string
  private readonly token: string
  private readonly timeoutMs: number

  constructor(config: ConfigService) {
    this.enabled = config.get<boolean>("INFERENCE_ENABLED") ?? false
    this.baseUrl = (config.get<string>("INFERENCE_SERVER_URL") ?? "http://localhost:8001").replace(
      /\/$/,
      ""
    )
    this.token = config.get<string>("INFERENCE_SERVER_TOKEN") ?? ""
    this.timeoutMs = config.get<number>("INFERENCE_SERVER_TIMEOUT_MS") ?? 5000
  }

  isEnabled(): boolean {
    return this.enabled
  }

  async rankAlias(request: InferenceAliasRequest): Promise<InferenceAliasResponse> {
    return this.post("/v1/alias/rank", request, isAliasResponse)
  }

  async forecast(request: InferenceForecastRequest): Promise<InferenceForecastResponse> {
    return this.post("/v1/forecast", request, isForecastResponse)
  }

  async readiness(): Promise<InferenceReadinessResponse> {
    return this.get("/health/ready", isReadinessResponse)
  }

  private async get<T>(path: string, validate: (value: unknown) => value is T): Promise<T> {
    return this.request(path, { method: "GET" }, validate)
  }

  private async post<TRequest, TResponse>(
    path: string,
    body: TRequest,
    validate: (value: unknown) => value is TResponse
  ): Promise<TResponse> {
    return this.request(
      path,
      {
        body: JSON.stringify(body),
        headers: { "content-type": "application/json" },
        method: "POST",
      },
      validate
    )
  }

  private async request<T>(
    path: string,
    init: RequestInit,
    validate: (value: unknown) => value is T
  ): Promise<T> {
    if (!this.enabled) {
      throw unavailable("INFERENCE_DISABLED", "Inference service is disabled")
    }
    if (this.token === "") {
      throw unavailable("INFERENCE_NOT_CONFIGURED", "Inference service token is not configured")
    }

    const headers = new Headers(init.headers)
    headers.set("authorization", `Bearer ${this.token}`)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), this.timeoutMs)
    let response: Response
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers,
        signal: controller.signal,
      })
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw unavailable("INFERENCE_TIMEOUT", "Inference service request timed out")
      }
      throw unavailable("INFERENCE_UNAVAILABLE", "Inference service is unavailable", {
        cause: error instanceof Error ? error.message : "unknown",
      })
    } finally {
      clearTimeout(timer)
    }

    let payload: unknown
    try {
      payload = await response.json()
    } catch {
      throw unavailable("INFERENCE_MALFORMED_RESPONSE", "Inference service returned invalid JSON")
    }
    if (!response.ok) {
      const errorPayload = this.errorPayload(payload)
      if (response.status >= 500) {
        throw unavailable("INFERENCE_SERVICE_UNAVAILABLE", errorPayload.message, {
          upstreamCode: errorPayload.code,
          upstreamDetails: errorPayload.details,
        })
      }
      throw new HttpException(
        {
          code: response.status === 401 ? "INFERENCE_UNAUTHORIZED" : "INFERENCE_CLIENT_ERROR",
          details: errorPayload.details,
          message: errorPayload.message,
        },
        response.status
      )
    }
    if (!validate(payload)) {
      throw unavailable(
        "INFERENCE_MALFORMED_RESPONSE",
        "Inference service returned an invalid payload"
      )
    }
    return payload
  }

  private errorPayload(payload: unknown): InferenceErrorPayload {
    if (isRecord(payload) && typeof payload.code === "string") {
      return {
        code: payload.code,
        details: payload.details,
        message: typeof payload.message === "string" ? payload.message : "Inference request failed",
      }
    }
    return { code: "INFERENCE_SERVICE_ERROR", message: "Inference request failed" }
  }
}
