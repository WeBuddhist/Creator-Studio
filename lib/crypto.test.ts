import { describe, expect, it } from "vitest"

import { open, seal } from "@/lib/crypto"

describe("sealing", () => {
  it("opens what it sealed, and never produces the same text twice", () => {
    const a = seal("tokens", "secret-token", "account-1")
    const b = seal("tokens", "secret-token", "account-1")
    expect(a).not.toBe(b)
    expect(a).not.toContain("secret-token")
    expect(open("tokens", a, "account-1")).toBe("secret-token")
    expect(open("tokens", b, "account-1")).toBe("secret-token")
  })

  it("will not open under another context, another purpose, or once altered", () => {
    const sealed = seal("tokens", "secret-token", "account-1")
    expect(() => open("tokens", sealed, "account-2")).toThrow()
    expect(() => open("oauth-state", sealed, "account-1")).toThrow()
    const parts = sealed.split(".")
    parts[3] = Buffer.from("something-else").toString("base64url")
    expect(() => open("tokens", parts.join("."), "account-1")).toThrow()
    expect(() => open("tokens", "not sealed", "account-1")).toThrow()
  })
})
