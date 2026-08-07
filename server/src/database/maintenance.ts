import type { DataSource, EntityManager } from "typeorm"

export interface MaintenanceSummary {
  partitionsEnsured: string[]
  refreshTokensDeleted: number
  insightsDeleted: number
  forecastsDeleted: number
}

function monthStart(date: Date, offset: number): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1))
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function partitionName(date: Date): string {
  return `hourly_facts_${date.getUTCFullYear()}_${String(date.getUTCMonth() + 1).padStart(2, "0")}`
}

async function deleteExpired(manager: EntityManager, query: string, now: Date): Promise<number> {
  const result: unknown = await manager.query(query, [now])
  if (!Array.isArray(result) || typeof result[1] !== "number") {
    return 0
  }
  return result[1]
}

export async function runMaintenance(
  dataSource: DataSource,
  now = new Date()
): Promise<MaintenanceSummary> {
  return dataSource.transaction(async (manager) => {
    const partitionsEnsured: string[] = []
    for (const offset of [0, 1]) {
      const from = monthStart(now, offset)
      const to = monthStart(now, offset + 1)
      const name = partitionName(from)
      await manager.query(`
        CREATE TABLE IF NOT EXISTS "${name}" PARTITION OF hourly_facts
        FOR VALUES FROM ('${isoDate(from)}') TO ('${isoDate(to)}')
      `)
      partitionsEnsured.push(name)
    }

    const refreshTokensDeleted = await deleteExpired(
      manager,
      `DELETE FROM refresh_tokens
       WHERE expires_at < $1::timestamptz - INTERVAL '30 days'`,
      now
    )
    const insightsDeleted = await deleteExpired(
      manager,
      `DELETE FROM insights
       WHERE created_at < $1::timestamptz - INTERVAL '12 months'`,
      now
    )
    const forecastsDeleted = await deleteExpired(
      manager,
      `DELETE FROM forecasts
       WHERE generated_at < $1::timestamptz - INTERVAL '12 months'`,
      now
    )

    return {
      partitionsEnsured,
      refreshTokensDeleted,
      insightsDeleted,
      forecastsDeleted,
    }
  })
}
