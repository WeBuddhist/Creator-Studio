import { drizzle } from "drizzle-orm/node-postgres"
import { migrate } from "drizzle-orm/node-postgres/migrator"
import { Pool } from "pg"

import { TEST_DATABASE_URL, testDatabaseName } from "./database"

/* Runs once before the tests: makes the test database if it is not there
   and brings it up to the current migrations. */
export default async function setup() {
  const name = testDatabaseName()

  const adminUrl = new URL(TEST_DATABASE_URL)
  adminUrl.pathname = "/postgres"
  const admin = new Pool({ connectionString: adminUrl.toString(), max: 1 })
  try {
    const { rowCount } = await admin.query("select 1 from pg_database where datname = $1", [name])
    // The name is checked above and quoted here; it cannot be a parameter.
    if (!rowCount) await admin.query(`create database "${name.replaceAll('"', '""')}"`)
  } finally {
    await admin.end()
  }

  const pool = new Pool({ connectionString: TEST_DATABASE_URL, max: 1 })
  try {
    await migrate(drizzle({ client: pool }), { migrationsFolder: "./drizzle" })
  } finally {
    await pool.end()
  }
}
