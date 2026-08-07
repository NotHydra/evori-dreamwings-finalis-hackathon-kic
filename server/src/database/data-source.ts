import "reflect-metadata"
import "dotenv/config"

import path from "node:path"

import { DataSource } from "typeorm"

function databaseUrl(): string {
  const value = process.env.MIGRATOR_DATABASE_URL ?? process.env.DATABASE_URL
  if (value === undefined || value.trim() === "") {
    throw new Error("Environment variable DATABASE_URL is required")
  }

  return value.trim()
}

const sourceExtension = __filename.endsWith(".ts") ? "ts" : "js"

const AppDataSource = new DataSource({
  type: "postgres",
  url: databaseUrl(),
  synchronize: false,
  migrationsRun: false,
  migrationsTableName: "migrations",
  entities: [path.join(__dirname, "..", "**", `*.entity.${sourceExtension}`)],
  migrations: [path.join(__dirname, "migrations", `*.${sourceExtension}`)],
})

export default AppDataSource
