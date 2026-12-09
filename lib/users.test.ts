import { afterAll, beforeEach, describe, expect, it } from "vitest"

import { db } from "@/lib/db"
import { users } from "@/lib/db/schema"
import { findOrCreateUser } from "@/lib/users"

const tenzin = { uid: "uid-1", email: "tenzin@example.com", name: "Tenzin", picture: null }

beforeEach(async () => {
  await db().delete(users)
})

afterAll(async () => {
  await db().$client.end()
})

describe("findOrCreateUser", () => {
  it("creates a row on the first visit and returns the same row after", async () => {
    const first = await findOrCreateUser(db(), tenzin)
    const second = await findOrCreateUser(db(), tenzin)
    expect(second.id).toBe(first.id)
    expect(first.email).toBe("tenzin@example.com")
    expect(await db().$count(users)).toBe(1)
  })

  it("refreshes the name and picture Firebase reports", async () => {
    const first = await findOrCreateUser(db(), tenzin)
    const second = await findOrCreateUser(db(), { ...tenzin, name: "Tenzin D.", picture: "https://example.com/p.png" })
    expect(second.id).toBe(first.id)
    expect(second.name).toBe("Tenzin D.")
    expect(second.picture).toBe("https://example.com/p.png")
  })

  it("keeps one row when the same email arrives as another Firebase account", async () => {
    const google = await findOrCreateUser(db(), tenzin)
    const apple = await findOrCreateUser(db(), { ...tenzin, uid: "uid-9" })
    expect(apple.id).toBe(google.id)
    expect(apple.firebaseUid).toBe("uid-9")
    expect(await db().$count(users)).toBe(1)
  })

  it("hands a row made in the Auth0 days to its owner's first Firebase sign-in", async () => {
    const [old] = await db().insert(users).values({ auth0Sub: "google-oauth2|1", email: tenzin.email, name: "Tenzin" }).returning()
    const row = await findOrCreateUser(db(), tenzin)
    expect(row.id).toBe(old.id)
    expect(row.firebaseUid).toBe("uid-1")
    expect(row.auth0Sub).toBe("google-oauth2|1")
    expect(await db().$count(users)).toBe(1)
  })

  it("gives two people two rows", async () => {
    const a = await findOrCreateUser(db(), tenzin)
    const b = await findOrCreateUser(db(), { uid: "uid-2", email: "pema@example.com", name: null, picture: null })
    expect(b.id).not.toBe(a.id)
  })

  it("survives a first visit that arrives as several requests at once", async () => {
    const rows = await Promise.all(Array.from({ length: 5 }, () => findOrCreateUser(db(), tenzin)))
    expect(new Set(rows.map((row) => row.id)).size).toBe(1)
    expect(await db().$count(users)).toBe(1)
  })
})
