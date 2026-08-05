import { createHash, randomBytes, randomUUID } from "node:crypto"

import { Injectable, UnauthorizedException } from "@nestjs/common"
import { ConfigService } from "@nestjs/config"
import { JwtService } from "@nestjs/jwt"
import { argon2id, hash, verify } from "argon2"

import { UserRole } from "@/database/entities/database.enums"

import { authConfiguration } from "./auth-configuration"

const JWT_AUDIENCE = "kic-fuel-ratio-web"
const JWT_ISSUER = "kic-fuel-ratio-server"

export interface AccessTokenClaims {
  sub: string
  role: UserRole
  jti: string
  iat: number
  exp: number
}

export interface IssuedAccessToken {
  token: string
  expiresIn: number
}

export interface IssuedRefreshToken {
  token: string
  tokenHash: string
  expiresAt: Date
}

export interface IssuedApiToken {
  token: string
  tokenHash: string
}

function accessTokenClaims(value: unknown): AccessTokenClaims {
  if (typeof value !== "object" || value === null) {
    throw new UnauthorizedException("Invalid access token")
  }
  const record = value as Record<string, unknown>
  const role = record.role
  if (
    typeof record.sub !== "string" ||
    typeof record.jti !== "string" ||
    typeof record.iat !== "number" ||
    typeof record.exp !== "number" ||
    (role !== UserRole.Admin && role !== UserRole.Operator)
  ) {
    throw new UnauthorizedException("Invalid access token")
  }
  return {
    sub: record.sub,
    role,
    jti: record.jti,
    iat: record.iat,
    exp: record.exp,
  }
}

@Injectable()
export class AuthCryptoService {
  private readonly config: ReturnType<typeof authConfiguration>
  private readonly dummyPasswordHash: Promise<string>

  constructor(
    configService: ConfigService,
    private readonly jwtService: JwtService
  ) {
    this.config = authConfiguration(configService)
    this.dummyPasswordHash = this.hashPassword(randomBytes(32).toString("base64url"))
  }

  hashPassword(password: string): Promise<string> {
    return hash(password, { type: argon2id })
  }

  verifyPassword(passwordHash: string, password: string): Promise<boolean> {
    return verify(passwordHash, password)
  }

  async verifyPasswordOrDummy(passwordHash: string | null, password: string): Promise<boolean> {
    return this.verifyPassword(passwordHash ?? (await this.dummyPasswordHash), password)
  }

  async issueAccessToken(userId: string, role: UserRole): Promise<IssuedAccessToken> {
    const token = await this.jwtService.signAsync(
      { sub: userId, role, jti: randomUUID() },
      {
        algorithm: "HS256",
        audience: JWT_AUDIENCE,
        issuer: JWT_ISSUER,
        expiresIn: this.config.accessTtlSeconds,
        secret: this.config.accessSecret,
      }
    )
    return { token, expiresIn: this.config.accessTtlSeconds }
  }

  async verifyAccessToken(token: string): Promise<AccessTokenClaims> {
    try {
      const payload: unknown = await this.jwtService.verifyAsync(token, {
        algorithms: ["HS256"],
        audience: JWT_AUDIENCE,
        issuer: JWT_ISSUER,
        secret: this.config.accessSecret,
      })
      return accessTokenClaims(payload)
    } catch {
      throw new UnauthorizedException("Invalid or expired access token")
    }
  }

  issueRefreshToken(now = new Date()): IssuedRefreshToken {
    const token = randomBytes(32).toString("base64url")
    return {
      token,
      tokenHash: this.hashRefreshToken(token),
      expiresAt: new Date(now.getTime() + this.config.refreshTtlSeconds * 1000),
    }
  }

  hashRefreshToken(token: string): string {
    return createHash("sha256").update(token, "utf8").digest("hex")
  }

  issueApiToken(): IssuedApiToken {
    const token = randomBytes(32).toString("base64url")
    return { token, tokenHash: this.hashApiToken(token) }
  }

  hashApiToken(token: string): string {
    return createHash("sha256").update(token, "utf8").digest("hex")
  }
}
