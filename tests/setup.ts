import { TEST_DATABASE_URL, testDatabaseName } from "./database"

// lib/db reads DATABASE_URL when it is first used. In a test run that is
// always the test database, whatever the shell or .env.local says.
testDatabaseName()
process.env.DATABASE_URL = TEST_DATABASE_URL
// A fixed key, for tests only: 32 bytes of 0x07.
process.env.TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64")
// Tests never talk to AWS. Storage is pointed at tests/fake-s3.ts by the
// tests that need it, and is otherwise not configured.
for (const name of ["AWS_ACCESS_KEY", "AWS_SECRET_KEY", "AWS_REGION", "AWS_BUCKET_NAME", "AWS_BUCKET_OWNER", "AWS_ENDPOINT_URL"]) {
  delete process.env[name]
}
