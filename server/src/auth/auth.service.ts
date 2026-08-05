import { Injectable, UnauthorizedException } from "@nestjs/common"
import type { DataSource, EntityManager } from "typeorm"

import { DatabaseConnectionService } from "@/database/database-connection.service"
import { AuditEventEntity } from "@/database/entities/audit-event.entity"
import { RefreshTokenEntity } from "@/database/entities/refresh-token.entity"
import { UserEntity } from "@/database/entities/user.entity"

import type { AuditRequestContext, AuthenticatedUser, AuthTokensResponse } from "./auth.types"
import { AuthCryptoService } from "./auth-crypto.service"

function unauthenticated(): UnauthorizedException {
  return new UnauthorizedException({
    code: "UNAUTHENTICATED",
    message: "Invalid or expired credentials",
  })
}

function profile(user: UserEntity): AuthenticatedUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
  }
}

@Injectable()
export class AuthService {
  constructor(
    private readonly connection: DatabaseConnectionService,
    private readonly crypto: AuthCryptoService
  ) {}

  async login(
    emailInput: string,
    password: string,
    context: AuditRequestContext
  ): Promise<AuthTokensResponse> {
    const dataSource = await this.connection.getDataSource()
    const email = emailInput.trim().toLowerCase()
    const user = await dataSource.getRepository(UserEntity).findOneBy({ email })
    const passwordValid = await this.crypto.verifyPasswordOrDummy(
      user?.passwordHash ?? null,
      password
    )

    if (user === null || !passwordValid || !user.isActive) {
      await this.auditLoginFailure(
        dataSource,
        email,
        context,
        this.loginFailureReason(user, passwordValid)
      )
      throw unauthenticated()
    }

    const result = await dataSource.transaction(async (manager) => {
      const lockedUser = await manager.getRepository(UserEntity).findOne({
        lock: { mode: "pessimistic_write" },
        where: { id: user.id },
      })
      if (lockedUser === null || !lockedUser.isActive) {
        await this.insertAudit(manager, {
          action: "auth.login_failed",
          actorUserId: lockedUser?.id ?? null,
          afterState: null,
          beforeState: null,
          context: { ...context, reason: "inactive_user" },
          entityId: email,
          entityType: "auth_identity",
        })
        return null
      }

      const previousLogin = lockedUser.lastLoginAt
      const now = new Date()
      const refresh = this.crypto.issueRefreshToken(now)
      const access = await this.crypto.issueAccessToken(lockedUser.id, lockedUser.role)
      await manager.getRepository(RefreshTokenEntity).insert({
        userId: lockedUser.id,
        tokenHash: refresh.tokenHash,
        expiresAt: refresh.expiresAt,
        revokedAt: null,
      })
      await manager.getRepository(UserEntity).update(lockedUser.id, { lastLoginAt: now })
      await this.insertAudit(manager, {
        action: "auth.login",
        actorUserId: lockedUser.id,
        beforeState: { lastLoginAt: previousLogin?.toISOString() ?? null },
        afterState: { lastLoginAt: now.toISOString() },
        context: { ...context },
        entityId: lockedUser.id,
        entityType: "user",
      })
      return this.tokenResponse(lockedUser, access, refresh.token)
    })

    if (result === null) {
      throw unauthenticated()
    }
    return result
  }

  async refresh(refreshToken: string, context: AuditRequestContext): Promise<AuthTokensResponse> {
    const dataSource = await this.connection.getDataSource()
    const tokenHash = this.crypto.hashRefreshToken(refreshToken)
    return dataSource.transaction(async (manager) => {
      const storedToken = await manager.getRepository(RefreshTokenEntity).findOne({
        lock: { mode: "pessimistic_write" },
        where: { tokenHash },
      })
      const now = new Date()
      if (
        storedToken === null ||
        storedToken.revokedAt !== null ||
        storedToken.expiresAt.getTime() <= now.getTime()
      ) {
        throw unauthenticated()
      }

      const user = await manager.getRepository(UserEntity).findOne({
        lock: { mode: "pessimistic_read" },
        where: { id: storedToken.userId },
      })
      if (user === null || !user.isActive) {
        throw unauthenticated()
      }

      const nextRefresh = this.crypto.issueRefreshToken(now)
      const access = await this.crypto.issueAccessToken(user.id, user.role)
      await manager.getRepository(RefreshTokenEntity).update(storedToken.id, { revokedAt: now })
      const inserted = await manager.getRepository(RefreshTokenEntity).save({
        userId: user.id,
        tokenHash: nextRefresh.tokenHash,
        expiresAt: nextRefresh.expiresAt,
        revokedAt: null,
      })
      await this.insertAudit(manager, {
        action: "auth.refresh",
        actorUserId: user.id,
        beforeState: { refreshTokenId: storedToken.id, revokedAt: null },
        afterState: {
          issuedRefreshTokenId: inserted.id,
          revokedAt: now.toISOString(),
          revokedRefreshTokenId: storedToken.id,
        },
        context: { ...context },
        entityId: user.id,
        entityType: "user",
      })
      return this.tokenResponse(user, access, nextRefresh.token)
    })
  }

  async logout(
    userId: string,
    refreshToken: string,
    context: AuditRequestContext
  ): Promise<{ revoked: true }> {
    const dataSource = await this.connection.getDataSource()
    const tokenHash = this.crypto.hashRefreshToken(refreshToken)
    await dataSource.transaction(async (manager) => {
      const storedToken = await manager.getRepository(RefreshTokenEntity).findOne({
        lock: { mode: "pessimistic_write" },
        where: { tokenHash, userId },
      })
      const now = new Date()
      const changed = storedToken !== null && storedToken.revokedAt === null
      if (changed) {
        await manager.getRepository(RefreshTokenEntity).update(storedToken.id, { revokedAt: now })
      }
      await this.insertAudit(manager, {
        action: "auth.logout",
        actorUserId: userId,
        beforeState: { active: changed },
        afterState: { active: false },
        context: { ...context, matchedCurrentUser: storedToken !== null },
        entityId: userId,
        entityType: "user",
      })
    })
    return { revoked: true }
  }

  private loginFailureReason(user: UserEntity | null, passwordValid: boolean): string {
    if (user === null) {
      return "unknown_user"
    }
    if (!user.isActive) {
      return "inactive_user"
    }
    return passwordValid ? "unknown" : "invalid_password"
  }

  private async auditLoginFailure(
    dataSource: DataSource,
    email: string,
    context: AuditRequestContext,
    reason: string
  ): Promise<void> {
    await dataSource.transaction(async (manager) => {
      await this.insertAudit(manager, {
        action: "auth.login_failed",
        actorUserId: null,
        afterState: null,
        beforeState: null,
        context: { ...context, reason },
        entityId: email,
        entityType: "auth_identity",
      })
    })
  }

  private async insertAudit(
    manager: EntityManager,
    event: Pick<
      AuditEventEntity,
      | "action"
      | "actorUserId"
      | "afterState"
      | "beforeState"
      | "context"
      | "entityId"
      | "entityType"
    >
  ): Promise<void> {
    await manager.query(
      `INSERT INTO audit_events
        (actor_user_id, actor_token_id, action, entity_type, entity_id,
         before_state, after_state, context)
       VALUES ($1, NULL, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb)`,
      [
        event.actorUserId,
        event.action,
        event.entityType,
        event.entityId,
        event.beforeState === null ? null : JSON.stringify(event.beforeState),
        event.afterState === null ? null : JSON.stringify(event.afterState),
        event.context === null ? null : JSON.stringify(event.context),
      ]
    )
  }

  private tokenResponse(
    user: UserEntity,
    access: { expiresIn: number; token: string },
    refreshToken: string
  ): AuthTokensResponse {
    const userProfile = profile(user)
    return {
      accessToken: access.token,
      refreshToken,
      expiresIn: access.expiresIn,
      user: {
        id: userProfile.id,
        fullName: userProfile.fullName,
        role: userProfile.role,
      },
    }
  }
}
