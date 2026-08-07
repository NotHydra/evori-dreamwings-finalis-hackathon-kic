import { Injectable, NotFoundException } from "@nestjs/common"
import type { EntityManager } from "typeorm"

import { AuditService } from "@/audit/audit.service"
import { DatabaseConnectionService } from "@/database/database-connection.service"
import { ApiTokenEntity } from "@/database/entities/api-token.entity"
import { ContractorEntity } from "@/database/entities/contractor.entity"

import type { AuditRequestContext } from "./auth.types"
import { AuthCryptoService } from "./auth-crypto.service"

export interface ApiTokenMetadata {
  id: string
  contractorId: string
  contractorCode: string
  contractorName: string
  name: string
  lastUsedAt: Date | null
  revokedAt: Date | null
  createdAt: Date
}

export interface IssuedApiTokenResponse extends ApiTokenMetadata {
  token: string
}

export interface ApiTokenListResponse {
  items: ApiTokenMetadata[]
  page: number
  pageSize: number
  totalItems: number
}

interface ApiTokenRow {
  id: string
  contractor_id: string
  contractor_code: string
  contractor_name: string
  name: string
  last_used_at: Date | null
  revoked_at: Date | null
  created_at: Date
}

function tokenSort(value?: string): { column: string; direction: "ASC" | "DESC" } {
  const parts = value?.split(":") ?? []
  if (parts.length > 2) return { column: "t.created_at", direction: "DESC" }
  const [field, direction] = parts
  const columns: Record<string, string> = {
    contractorName: "c.name",
    createdAt: "t.created_at",
    lastUsedAt: "t.last_used_at",
    name: "t.name",
  }
  const column = field === undefined ? undefined : columns[field]
  if (
    column === undefined ||
    (direction !== undefined && direction !== "asc" && direction !== "desc")
  )
    return { column: "t.created_at", direction: "DESC" }
  return { column, direction: direction === "desc" ? "DESC" : "ASC" }
}

@Injectable()
export class ApiTokenService {
  constructor(
    private readonly connection: DatabaseConnectionService,
    private readonly crypto: AuthCryptoService,
    private readonly auditService: AuditService
  ) {}

  async list(page: number, pageSize: number, sort?: string): Promise<ApiTokenListResponse> {
    const dataSource = await this.connection.getDataSource()
    const offset = (page - 1) * pageSize
    const ordering = tokenSort(sort)
    const rows: ApiTokenRow[] = await dataSource.query(
      `SELECT t.id, t.contractor_id, c.code AS contractor_code, c.name AS contractor_name,
              t.name, t.last_used_at, t.revoked_at, t.created_at
         FROM api_tokens t
         JOIN contractors c ON c.id = t.contractor_id
        ORDER BY ${ordering.column} ${ordering.direction}, t.id DESC
        LIMIT $1 OFFSET $2`,
      [pageSize, offset]
    )
    const countRows: { count: number }[] = await dataSource.query(
      `SELECT COUNT(*)::int AS count FROM api_tokens`
    )
    return {
      items: rows.map((row) => this.metadata(row)),
      page,
      pageSize,
      totalItems: countRows[0]?.count ?? 0,
    }
  }

  async issue(
    contractorId: string,
    name: string,
    actorUserId: string,
    context: AuditRequestContext
  ): Promise<IssuedApiTokenResponse> {
    const dataSource = await this.connection.getDataSource()
    return dataSource.transaction(async (manager) => {
      const contractor = await manager.getRepository(ContractorEntity).findOneBy({
        id: contractorId,
        isActive: true,
      })
      if (contractor === null) {
        throw new NotFoundException({ code: "NOT_FOUND", message: "Contractor not found" })
      }
      const issued = this.crypto.issueApiToken()
      const token = await manager.getRepository(ApiTokenEntity).save({
        contractorId,
        createdBy: actorUserId,
        lastUsedAt: null,
        name: name.trim(),
        revokedAt: null,
        tokenHash: issued.tokenHash,
      })
      await this.insertAudit(manager, {
        action: "token.issue",
        actorUserId,
        afterState: { contractorId, name: token.name, tokenId: token.id },
        beforeState: null,
        context,
        entityId: token.id,
        entityType: "api_token",
      })
      return {
        ...this.metadata({
          contractor_code: contractor.code,
          contractor_id: contractor.id,
          contractor_name: contractor.name,
          created_at: token.createdAt,
          id: token.id,
          last_used_at: token.lastUsedAt,
          name: token.name,
          revoked_at: token.revokedAt,
        }),
        token: issued.token,
      }
    })
  }

  async revoke(id: string, actorUserId: string, context: AuditRequestContext): Promise<void> {
    const dataSource = await this.connection.getDataSource()
    await dataSource.transaction(async (manager) => {
      const token = await manager.getRepository(ApiTokenEntity).findOne({
        lock: { mode: "pessimistic_write" },
        where: { id },
      })
      if (token === null) {
        throw new NotFoundException({ code: "NOT_FOUND", message: "API token not found" })
      }
      const now = new Date()
      const previousRevokedAt = token.revokedAt
      if (previousRevokedAt === null) {
        await manager.getRepository(ApiTokenEntity).update(id, { revokedAt: now })
      }
      await this.insertAudit(manager, {
        action: "token.revoke",
        actorUserId,
        afterState: { revokedAt: previousRevokedAt?.toISOString() ?? now.toISOString() },
        beforeState: { revokedAt: previousRevokedAt?.toISOString() ?? null },
        context,
        entityId: id,
        entityType: "api_token",
      })
    })
  }

  private metadata(row: ApiTokenRow): ApiTokenMetadata {
    return {
      contractorCode: row.contractor_code,
      contractorId: row.contractor_id,
      contractorName: row.contractor_name,
      createdAt: row.created_at,
      id: row.id,
      lastUsedAt: row.last_used_at,
      name: row.name,
      revokedAt: row.revoked_at,
    }
  }

  private async insertAudit(
    manager: EntityManager,
    event: Parameters<AuditService["record"]>[1]
  ): Promise<void> {
    await this.auditService.record(manager, event)
  }
}
