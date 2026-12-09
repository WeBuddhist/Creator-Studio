import { afterEach, describe, expect, it, vi } from "vitest"

import { isFromThisSite, readSession, sessionCookieOptions } from "@/lib/session"
import { loginUrl, safeReturnTo } from "@/lib/sign-in"

afterEach(() => {
  vi.unstubAllEnvs()
})

const post = (headers: Record<string, string>) => new Request("https://create.example/api/session", { method: "POST", headers })

describe("isFromThisSite", () => {
  it("lets in a request from our own pages and nobody else's", () => {
    vi.stubEnv("APP_BASE_URL", "https://create.example")
    expect(isFromThisSite(post({ origin: "https://create.example" }))).toBe(true)
    expect(isFromThisSite(post({ origin: "https://evil.example" }))).toBe(false)
    expect(isFromThisSite(post({ origin: "http://create.example" }))).toBe(false)
    expect(isFromThisSite(post({ origin: "null" }))).toBe(false)
  })

  it("refuses a request that names no page, unless the browser vouches for it", () => {
    vi.stubEnv("APP_BASE_URL", "https://create.example")
    expect(isFromThisSite(post({}))).toBe(false)
    expect(isFromThisSite(post({ "sec-fetch-site": "cross-site" }))).toBe(false)
    expect(isFromThisSite(post({ "sec-fetch-site": "same-origin" }))).toBe(true)
  })

  it("refuses everything when the site's own address is not set", () => {
    vi.stubEnv("APP_BASE_URL", "")
    expect(isFromThisSite(post({ origin: "https://create.example" }))).toBe(false)
  })
})

describe("readSession", () => {
  it("is nobody without a cookie", async () => {
    expect(await readSession(undefined)).toBeNull()
    expect(await readSession("")).toBeNull()
  })

  it("is nobody when Firebase is not configured, whatever the cookie says", async () => {
    vi.stubEnv("FIREBASE_PRIVATE_KEY", "")
    expect(await readSession("anything")).toBeNull()
  })
})

describe("sessionCookieOptions", () => {
  it("is Secure on https and not on a laptop's http", () => {
    vi.stubEnv("APP_BASE_URL", "https://create.example")
    expect(sessionCookieOptions(60)).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 })
    vi.stubEnv("APP_BASE_URL", "http://localhost:3000")
    expect(sessionCookieOptions(60).secure).toBe(false)
  })
})

describe("safeReturnTo", () => {
  it("keeps a path on this site", () => {
    expect(safeReturnTo("/studio/publish?tab=drafts")).toBe("/studio/publish?tab=drafts")
  })

  it("falls back to the studio for anything that could leave the site", () => {
    for (const value of [undefined, null, "", "https://evil.example", "//evil.example", "/\\evil.example", "studio", "/a\nb"]) {
      expect(safeReturnTo(value)).toBe("/studio")
    }
  })

  it("never leads back to the sign-in page", () => {
    expect(safeReturnTo("/login")).toBe("/studio")
    expect(safeReturnTo("/login?returnTo=/login")).toBe("/studio")
    expect(loginUrl("/login")).toBe("/login?returnTo=%2Fstudio")
  })
})
