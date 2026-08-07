import type { MigrationInterface, QueryRunner } from "typeorm"

function roleName(value: string | undefined, fallback: string): string {
  const candidate = value?.trim() || fallback
  if (!/^[a-z_][a-z0-9_]*$/.test(candidate)) throw new Error("Database role name is invalid")
  return candidate
}

function literal(value: string): string {
  return `'${value.replaceAll("'", "''")}'`
}

export class AddDatabaseRolePrivileges1785944400000 implements MigrationInterface {
  name = "AddDatabaseRolePrivileges1785944400000"

  async up(queryRunner: QueryRunner): Promise<void> {
    const appRole = roleName(process.env.DATABASE_APP_ROLE, "kideco_app")
    const migratorRole = roleName(process.env.DATABASE_MIGRATOR_ROLE, "kideco_migrator")
    const appPassword = process.env.DATABASE_APP_PASSWORD?.trim()
    const migratorPassword = process.env.DATABASE_MIGRATOR_PASSWORD?.trim()
    const appLogin = appPassword === undefined || appPassword === "" ? "NOLOGIN" : "LOGIN"
    const migratorLogin =
      migratorPassword === undefined || migratorPassword === "" ? "NOLOGIN" : "LOGIN"

    await queryRunner.query(`DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = ${literal(migratorRole)}) THEN
        CREATE ROLE "${migratorRole}" ${migratorLogin};
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = ${literal(appRole)}) THEN
        CREATE ROLE "${appRole}" ${appLogin};
      END IF;
    END $$;`)
    if (migratorPassword !== undefined && migratorPassword !== "")
      await queryRunner.query(`ALTER ROLE "${migratorRole}" PASSWORD ${literal(migratorPassword)}`)
    if (appPassword !== undefined && appPassword !== "")
      await queryRunner.query(`ALTER ROLE "${appRole}" PASSWORD ${literal(appPassword)}`)

    const databaseRows = (await queryRunner.query("SELECT current_database() AS name")) as Array<{
      name: string
    }>
    const databaseName = String(databaseRows[0]?.name)
    await queryRunner.query(`GRANT CONNECT ON DATABASE "${databaseName}" TO "${appRole}"`)
    await queryRunner.query(`GRANT USAGE ON SCHEMA public TO "${appRole}"`)
    await queryRunner.query(
      `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO "${appRole}"`
    )
    await queryRunner.query(`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO "${appRole}"`)
    await queryRunner.query(`REVOKE UPDATE, DELETE ON TABLE audit_events FROM "${appRole}"`)
    await queryRunner.query(`GRANT SELECT, INSERT ON TABLE audit_events TO "${appRole}"`)
    await queryRunner.query(
      `GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO "${migratorRole}"`
    )
    await queryRunner.query(
      `GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO "${migratorRole}"`
    )
    await queryRunner.query(
      `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO "${appRole}"`
    )
  }

  down(): Promise<void> {
    return Promise.reject(
      new Error("Forward-only migration: database roles and grants are retained")
    )
  }
}
