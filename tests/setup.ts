import { vi } from "vitest"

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

// The app knows only real networks. For a test run the pretend one
// (tests/sandbox-network.ts) is added to both halves of the registry, so
// posts can be validated for it and the worker can "send" them.
vi.mock("@/lib/publish/registry", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/publish/registry")>()
  const { sandboxRules } = await import("./sandbox-network")
  return { ...real, getRules: (network: string) => (network === sandboxRules.id ? sandboxRules : real.getRules(network)) }
})
vi.mock("@/lib/publish/adapters", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/publish/adapters")>()
  const { sandboxAdapter } = await import("./sandbox-network")
  return { ...real, getAdapter: (network: string) => (network === sandboxAdapter.id ? sandboxAdapter : real.getAdapter(network)) }
})
