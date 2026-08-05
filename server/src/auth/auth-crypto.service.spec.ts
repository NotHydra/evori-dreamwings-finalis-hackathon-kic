import { UnauthorizedException } from "@nestjs/common"
import { ConfigService } from "@nestjs/config"
import { JwtService } from "@nestjs/jwt"

import { UserRole } from "@/database/entities/database.enums"

import { AuthCryptoService } from "./auth-crypto.service"

describe("AuthCryptoService", () => {
  const config = new ConfigService({
    JWT_ACCESS_SECRET: "phase-two-test-access-secret",
    JWT_ACCESS_TTL: "15m",
    JWT_REFRESH_TTL: "7d",
  })
  const service = new AuthCryptoService(config, new JwtService())

  it("hashes and verifies passwords with Argon2id", async () => {
    const passwordHash = await service.hashPassword("correct horse battery staple")

    expect(passwordHash).toMatch(/^\$argon2id\$/)
    await expect(
      service.verifyPassword(passwordHash, "correct horse battery staple")
    ).resolves.toBe(true)
    await expect(service.verifyPassword(passwordHash, "wrong password")).resolves.toBe(false)
  })

  it("performs dummy verification when an account is absent", async () => {
    await expect(service.verifyPasswordOrDummy(null, "unknown account password")).resolves.toBe(
      false
    )
  })

  it("issues a short-lived access token with only identity claims", async () => {
    const issued = await service.issueAccessToken(
      "7d3e932e-4cfc-4ebf-b925-d3e685e85e64",
      UserRole.Operator
    )
    const claims = await service.verifyAccessToken(issued.token)

    expect(issued.expiresIn).toBe(900)
    expect(claims).toMatchObject({
      sub: "7d3e932e-4cfc-4ebf-b925-d3e685e85e64",
      role: UserRole.Operator,
    })
    expect(claims.jti).toEqual(expect.any(String))
  })

  it("rejects a token signed with another secret", async () => {
    const foreign = await new JwtService().signAsync(
      {
        sub: "7d3e932e-4cfc-4ebf-b925-d3e685e85e64",
        role: UserRole.Admin,
        jti: "foreign",
      },
      { secret: "another-secret", expiresIn: 900 }
    )

    await expect(service.verifyAccessToken(foreign)).rejects.toBeInstanceOf(UnauthorizedException)
  })

  it("issues an opaque refresh token and stores only its SHA-256 hash", () => {
    const issued = service.issueRefreshToken(new Date("2026-08-05T00:00:00.000Z"))

    expect(issued.token).not.toBe(issued.tokenHash)
    expect(issued.tokenHash).toMatch(/^[a-f0-9]{64}$/)
    expect(service.hashRefreshToken(issued.token)).toBe(issued.tokenHash)
    expect(issued.expiresAt.toISOString()).toBe("2026-08-12T00:00:00.000Z")
  })

  it("issues opaque API tokens and stores only their SHA-256 hash", () => {
    const issued = service.issueApiToken()

    expect(issued.token).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(issued.tokenHash).toMatch(/^[a-f0-9]{64}$/)
    expect(issued.token).not.toBe(issued.tokenHash)
    expect(service.hashApiToken(issued.token)).toBe(issued.tokenHash)
  })
})
