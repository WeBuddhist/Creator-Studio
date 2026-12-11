import { redirect } from "next/navigation"
import { describe, expect, it } from "vitest"

import { unwrap } from "@/components/publish/unwrap"

/** What Next rejects an action's promise with when the action redirected. */
function redirected(): unknown {
  try {
    redirect("/studio/publish/gallery")
  } catch (error) {
    return error
  }
}

describe("unwrap", () => {
  it("passes an action that worked", async () => {
    await expect(unwrap(Promise.resolve({ ok: true }))).resolves.toBeUndefined()
  })

  it("throws a refusal with the action's message", async () => {
    await expect(unwrap(Promise.resolve({ ok: false, message: "Choose at least one account." }))).rejects.toThrow(
      "Choose at least one account.",
    )
  })

  it("takes a redirect as the action having worked", async () => {
    await expect(unwrap(Promise.reject(redirected()))).resolves.toBeUndefined()
  })

  it("passes on any other failure", async () => {
    await expect(unwrap(Promise.reject(new Error("offline")))).rejects.toThrow("offline")
  })
})
