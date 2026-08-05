import { ConfigService } from "@nestjs/config"

import { authConfiguration, durationSeconds } from "./auth-configuration"

describe("auth configuration", () => {
  it("converts supported duration units to seconds", () => {
    expect(durationSeconds("15m", "TTL")).toBe(900)
    expect(durationSeconds("7d", "TTL")).toBe(604800)
  })

  it("rejects a duration without an explicit unit", () => {
    expect(() => durationSeconds("900", "TTL")).toThrow(
      "Environment variable TTL must be a positive duration"
    )
  })

  it("uses the documented TTL defaults", () => {
    const config = new ConfigService({ JWT_ACCESS_SECRET: "test-access-secret" })
    expect(authConfiguration(config)).toEqual({
      accessSecret: "test-access-secret",
      accessTtlSeconds: 900,
      refreshTtlSeconds: 604800,
    })
  })
})
