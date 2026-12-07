import "server-only"
import { randomUUID } from "node:crypto"

import { FatalError, RetryableError, type NetworkAdapter, type PublishResult } from "@/lib/publish/types"

/* The pretend network. It keeps no state of its own: everything it needs
   to decide is in the job (the text, the attempt number, the handle it
   returned earlier), like a real adapter resuming after a restart. */

const published = (): PublishResult => ({
  status: "published",
  externalPostId: `sandbox-${randomUUID()}`,
  externalUrl: null,
})

export const sandboxAdapter: NetworkAdapter = {
  id: "sandbox",
  isConfigured: () => true,
  connect: { kind: "none" },

  async publish(job) {
    const text = job.body
    if (text.includes("[fail]")) {
      throw new FatalError("The sandbox rejected this post because it contains [fail].", { code: "sandbox_rejected" })
    }
    if (text.includes("[partial]") && job.account.externalId === "sandbox-b") {
      throw new FatalError("The second sandbox account rejected this post because it contains [partial].", {
        code: "sandbox_rejected",
      })
    }
    if (text.includes("[retry]") && job.attempt <= 2) {
      throw new RetryableError(`The sandbox is busy (attempt ${job.attempt} of a post containing [retry]).`, {
        code: "sandbox_busy",
        retryAfterMs: 3_000,
      })
    }
    if (text.includes("[unknown]")) {
      throw new Error("The sandbox connection dropped mid-request (the post contains [unknown]).")
    }
    if (text.includes("[processing]")) {
      return { status: "processing", handle: { checks: 0 }, checkAfterMs: 3_000 }
    }
    return published()
  },

  async checkStatus(_job, handle) {
    const checks = (handle as { checks?: number } | null)?.checks ?? 0
    if (checks < 1) return { status: "processing", handle: { checks: checks + 1 }, checkAfterMs: 3_000 }
    return published()
  },
}
