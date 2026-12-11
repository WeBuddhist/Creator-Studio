import { expect, it } from "vitest"

import { TEST_DATABASE_URL } from "@/tests/database"

/* What tests/setup.ts promises every other test file. */

it("a test's database is the test database, whatever the shell or .env.local says", () => {
  expect(process.env.DATABASE_URL).toBe(TEST_DATABASE_URL)
  expect(new URL(TEST_DATABASE_URL).pathname).toMatch(/_test$/)
})

it("a request no test stood in for never leaves the machine", async () => {
  await expect(fetch("https://bsky.social/xrpc/com.atproto.server.describeServer")).rejects.toThrow(
    /Tests never talk to a real network.*GET https:\/\/bsky\.social/,
  )
  await expect(fetch(new Request("https://graph.facebook.com/me", { method: "POST" }), { method: "POST" })).rejects.toThrow(
    /POST https:\/\/graph\.facebook\.com\/me/,
  )
})
