import { describe, expect, it } from "vitest"

import { MAX_ATTEMPTS, retryDelayMs } from "@/lib/publish/backoff"
import { derivePostStatus } from "@/lib/publish/settle"

describe("derivePostStatus", () => {
  it.each([
    [["published", "published"], "published"],
    [["published", "failed"], "partial"],
    [["published", "uncertain"], "partial"],
    [["failed", "failed"], "failed"],
    [["failed", "uncertain"], "failed"],
    [["published", "queued"], "publishing"],
    [["failed", "processing"], "publishing"],
    [["publishing"], "publishing"],
    [["pending"], "publishing"],
    [[], "failed"],
  ] as const)("%j is %s", (targets, expected) => {
    expect(derivePostStatus([...targets])).toBe(expected)
  })
})

describe("retryDelayMs", () => {
  it("doubles from 30 seconds and stops at 15 minutes", () => {
    expect(retryDelayMs(1)).toBe(30_000)
    expect(retryDelayMs(2)).toBe(60_000)
    expect(retryDelayMs(3)).toBe(120_000)
    expect(retryDelayMs(MAX_ATTEMPTS + 10)).toBe(15 * 60_000)
  })

  it("uses the wait the network names", () => {
    expect(retryDelayMs(1, 5_000)).toBe(5_000)
    expect(retryDelayMs(4, 0)).toBe(0)
  })
})
