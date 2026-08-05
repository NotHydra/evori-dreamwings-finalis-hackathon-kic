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
    NODE_ENV: nodeEnv,
    PORT: parsePort(config.PORT),
  }
}
