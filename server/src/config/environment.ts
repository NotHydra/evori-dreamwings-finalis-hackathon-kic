const REQUIRED_KEYS = [
  "DATABASE_URL",
  "JWT_ACCESS_SECRET",
  "JWT_REFRESH_SECRET",
  "CORS_ORIGINS",
  "SEED_ADMIN_EMAIL",
  "SEED_ADMIN_PASSWORD",
] as const

const NODE_ENVIRONMENTS = new Set(["development", "test", "production"])

function requiredString(
  config: Record<string, unknown>,
  key: (typeof REQUIRED_KEYS)[number]
): string {
  const value = config[key]

  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`Environment variable ${key} is required`)
  }

  return value.trim()
}

function parsePort(value: unknown): number {
  const port = value === undefined || value === "" ? 3000 : Number(value)

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Environment variable PORT must be an integer between 1 and 65535")
  }

  return port
}

function parseCorsOrigins(value: string): string {
  const origins = value
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)

  if (origins.length === 0) {
    throw new Error("Environment variable CORS_ORIGINS must contain at least one origin")
  }

  for (const origin of origins) {
    const parsed = new URL(origin)
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Environment variable CORS_ORIGINS accepts only HTTP(S) origins")
    }
  }

  return origins.join(",")
}

function parseBoolean(value: unknown, key: string, fallback: boolean): boolean {
  if (value === undefined || value === "") return fallback
  if (value === true || value === "true") return true
  if (value === false || value === "false") return false
  throw new Error(`Environment variable ${key} must be true or false`)
}

function parseUrl(value: unknown, key: string, fallback: string): string {
  if (value !== undefined && value !== "" && typeof value !== "string") {
    throw new Error(`Environment variable ${key} must be a valid URL`)
  }
  const candidate = value === undefined || value === "" ? fallback : value.trim()
  let parsed: URL
  try {
    parsed = new URL(candidate)
  } catch {
    throw new Error(`Environment variable ${key} must be a valid URL`)
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Environment variable ${key} accepts only HTTP(S) URLs`)
  }
  return candidate.replace(/\/$/, "")
}

function parsePositiveInteger(value: unknown, key: string, fallback: number): number {
  if (value === undefined || value === "") return fallback
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`Environment variable ${key} must be a positive integer`)
  }
  return parsed
}

function parseNonNegativeInteger(value: unknown, key: string, fallback: number): number {
  if (value === undefined || value === "") return fallback
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 0)
    throw new Error(`Environment variable ${key} must be a non-negative integer`)
  return parsed
}

export function validateEnvironment(config: Record<string, unknown>): Record<string, unknown> {
  const nodeEnv = typeof config.NODE_ENV === "string" ? config.NODE_ENV : "development"
  if (!NODE_ENVIRONMENTS.has(nodeEnv)) {
    throw new Error("Environment variable NODE_ENV must be development, test, or production")
  }

  const required = Object.fromEntries(
    REQUIRED_KEYS.map((key) => [key, requiredString(config, key)])
  )

  return {
    ...config,
    ...required,
    CORS_ORIGINS: parseCorsOrigins(required.CORS_ORIGINS),
    LLM_ENABLED: parseBoolean(config.LLM_ENABLED, "LLM_ENABLED", false),
    LLM_MODEL:
      typeof config.LLM_MODEL === "string" && config.LLM_MODEL.trim() !== ""
        ? config.LLM_MODEL.trim()
        : "claude-sonnet-5",
    LLM_DAILY_CALL_CAP: parseNonNegativeInteger(
      config.LLM_DAILY_CALL_CAP,
      "LLM_DAILY_CALL_CAP",
      50
    ),
    INFERENCE_ENABLED: parseBoolean(config.INFERENCE_ENABLED, "INFERENCE_ENABLED", false),
    INFERENCE_SERVER_URL: parseUrl(
      config.INFERENCE_SERVER_URL,
      "INFERENCE_SERVER_URL",
      "http://localhost:8001"
    ),
    INFERENCE_SERVER_TOKEN:
      typeof config.INFERENCE_SERVER_TOKEN === "string" ? config.INFERENCE_SERVER_TOKEN.trim() : "",
    INFERENCE_SERVER_TIMEOUT_MS: parsePositiveInteger(
      config.INFERENCE_SERVER_TIMEOUT_MS,
      "INFERENCE_SERVER_TIMEOUT_MS",
      5000
    ),
    NODE_ENV: nodeEnv,
    PORT: parsePort(config.PORT),
  }
}
