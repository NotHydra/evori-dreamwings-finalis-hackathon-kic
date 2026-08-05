import type { ConfigService } from "@nestjs/config"

export interface AuthConfiguration {
  accessSecret: string
  refreshTtlSeconds: number
  accessTtlSeconds: number
}

function requiredString(config: ConfigService, key: string): string {
  const value = config.get<unknown>(key)
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`Environment variable ${key} is required`)
  }
  return value.trim()
}

export function durationSeconds(value: string, key: string): number {
  const match = /^(\d+)(s|m|h|d)$/.exec(value.trim())
  if (match === null) {
    throw new Error(`Environment variable ${key} must be a positive duration such as 15m or 7d`)
  }
  const amount = Number(match[1])
  const unit = match[2]
  const multiplier = unit === "s" ? 1 : unit === "m" ? 60 : unit === "h" ? 3600 : 86400
  const result = amount * multiplier
  if (!Number.isSafeInteger(result) || result <= 0) {
    throw new Error(`Environment variable ${key} must be a positive safe duration`)
  }
  return result
}

export function authConfiguration(config: ConfigService): AuthConfiguration {
  return {
    accessSecret: requiredString(config, "JWT_ACCESS_SECRET"),
    accessTtlSeconds: durationSeconds(
      config.get<string>("JWT_ACCESS_TTL") ?? "15m",
      "JWT_ACCESS_TTL"
    ),
    refreshTtlSeconds: durationSeconds(
      config.get<string>("JWT_REFRESH_TTL") ?? "7d",
      "JWT_REFRESH_TTL"
    ),
  }
}
