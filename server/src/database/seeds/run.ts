import "reflect-metadata"
import "dotenv/config"

import AppDataSource from "../data-source"
import { seedDatabase } from "./seed-database"

async function run(): Promise<void> {
  await AppDataSource.initialize()
  try {
    const summary = await seedDatabase(AppDataSource)
    console.log(JSON.stringify({ event: "database_seed_completed", ...summary }))
  } finally {
    await AppDataSource.destroy()
  }
}

void run().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown database seed failure"
  console.error(JSON.stringify({ event: "database_seed_failed", message }))
  process.exitCode = 1
})
