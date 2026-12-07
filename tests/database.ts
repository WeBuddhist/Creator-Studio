/* The database the tests run against: their own, never the one `next dev`
   uses. Its name must end in `_test`, because the tests empty tables. */
export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://localhost:5432/studio_creator_test"

export function testDatabaseName() {
  const name = new URL(TEST_DATABASE_URL).pathname.slice(1)
  if (!name.endsWith("_test")) {
    throw new Error(`Refusing to run tests against "${name}": the database name must end in _test`)
  }
  return name
}
