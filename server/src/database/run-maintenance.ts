import "reflect-metadata"
import "dotenv/config"

import AppDataSource from "./data-source"
import { runMaintenance } from "./maintenance"

async function run(): Promise<void> {
  await AppDataSource.initialize()
  try {
    const summary = await runMaintenance(AppDataSource)
    console.log(JSON.stringify({ event: "database_maintenance_completed", ...summary }))
  } finally {
    await AppDataSource.destroy()
  }
}

void run().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown database maintenance failure"
  console.error(JSON.stringify({ event: "database_maintenance_failed", message }))
  process.exitCode = 1
})
