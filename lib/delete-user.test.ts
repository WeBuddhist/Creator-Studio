import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { eq } from "drizzle-orm"
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"

import { db } from "@/lib/db"
import { mediaAssets, posts, postTargets, socialAccounts, users } from "@/lib/db/schema"
import { completeUpload, createUpload } from "@/lib/media"
import { createDraft, saveDraft, schedulePost } from "@/lib/posts"
import { saveConnectedAccount } from "@/lib/social-accounts"
import { resetStorage } from "@/lib/storage"
import { findOrCreateUser } from "@/lib/users"
import { startFakeS3 } from "@/tests/fake-s3"

/* scripts/delete-user.mjs, run the way `npm run user:delete` runs it: as
   its own process, against the test database and the stand-in for S3. It
   is what the studio's deletion promise (/data-deletion) rests on, and it
   is run by hand on production, so it is tested from the outside. */

const run = promisify(execFile)
const script = (...args: string[]) =>
  run(process.execPath, ["scripts/delete-user.mjs", ...args], { env: process.env }).then(
    ({ stdout }) => ({ code: 0, out: stdout }),
    (error: { code: number; stdout: string; stderr: string }) => ({ code: error.code, out: error.stdout + error.stderr }),
  )

let s3: Awaited<ReturnType<typeof startFakeS3>>

const png = () => {
  const bytes = Buffer.alloc(64)
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(bytes)
  bytes.writeUInt32BE(800, 16)
  bytes.writeUInt32BE(600, 20)
  return bytes
}

/** Someone with a connected account, an uploaded file and a post that uses both. */
async function creator(email: string) {
  const user = await findOrCreateUser(db(), { uid: `uid-${email}`, email, name: "Tenzin", picture: null })
  const accountId = await saveConnectedAccount(db(), user.id, "bluesky", {
    externalId: `did:plc:${email}`,
    handle: "tenzin.bsky.social",
    displayName: "Tenzin",
    avatarUrl: null,
    profileUrl: null,
    meta: {},
    tokens: { accessToken: "a", refreshToken: "r", accessTokenExpiresAt: null, refreshTokenExpiresAt: null },
  })
  const file = png()
  const plan = await createUpload(db(), user.id, { filename: "stupa.png", mime: "image/png", bytes: file.length, width: 800, height: 600 })
  if (plan.upload.type !== "single") throw new Error("expected a single upload")
  await fetch(plan.upload.url, { method: "PUT", body: file as BodyInit, headers: { "Content-Type": "image/png" } })
  await completeUpload(db(), user.id, plan.assetId)
  const postId = await createDraft(db(), user.id)
  const draft = { body: "Hello", accountIds: [accountId], media: [{ id: plan.assetId, altText: null }], overrides: {}, options: {} }
  await saveDraft(db(), user.id, postId, draft)
  return { id: user.id, postId, draft }
}

const count = async (table: typeof users | typeof posts | typeof socialAccounts | typeof mediaAssets) =>
  (await db().select().from(table)).length

beforeAll(async () => {
  s3 = await startFakeS3()
  s3.use()
  resetStorage()
})
afterAll(async () => {
  await s3.stop()
  await db().$client.end()
})
beforeEach(async () => {
  await db().delete(users)
  s3.objects.clear()
})

describe("deleting a person's data", () => {
  it("only says what would go until it is told to", async () => {
    await creator("tenzin@example.com")
    const { code, out } = await script("tenzin@example.com")
    expect(code).toBe(0)
    expect(out).toMatch(/connected accounts: 1/)
    expect(out).toMatch(/posts:\s+1/)
    expect(out).toMatch(/files:\s+1/)
    expect(out).toMatch(/Nothing was deleted/)
    expect(await count(users)).toBe(1)
    expect(s3.objects.size).toBe(1)
  })

  it("removes their files, posts, accounts and row, and nobody else's", async () => {
    await creator("tenzin@example.com")
    const other = await creator("pema@example.com")
    expect(s3.objects.size).toBe(2)

    // The address is matched whatever its capitals.
    const { code, out } = await script("Tenzin@Example.com", "--confirm")
    expect(out).toMatch(/Deleted/)
    expect(code).toBe(0)

    expect((await db().select().from(users)).map((user) => user.email)).toEqual(["pema@example.com"])
    for (const table of [posts, socialAccounts, mediaAssets]) expect(await count(table)).toBe(1)
    expect(await db().select().from(posts).where(eq(posts.userId, other.id))).toHaveLength(1)
    expect([...s3.objects.keys()]).toEqual([expect.stringContaining(`/media/${other.id}/`)])
  })

  it("refuses while one of their posts is being sent", async () => {
    const { id, postId, draft } = await creator("tenzin@example.com")
    await schedulePost(db(), id, postId, draft, { at: new Date(Date.now() + 60 * 60_000), timezone: null })
    await db().update(postTargets).set({ status: "publishing" }).where(eq(postTargets.postId, postId))

    const { code, out } = await script("tenzin@example.com", "--confirm")
    expect(code).toBe(1)
    expect(out).toMatch(/being sent right now/)
    expect(await count(users)).toBe(1)
    expect(s3.objects.size).toBe(1)
  })

  it("deletes nothing from the database when the bucket cannot be reached", async () => {
    await creator("tenzin@example.com")
    const { code, out } = await run(process.execPath, ["scripts/delete-user.mjs", "tenzin@example.com", "--confirm"], {
      env: { ...process.env, AWS_ENDPOINT_URL: "http://127.0.0.1:1" },
    }).then(
      ({ stdout }) => ({ code: 0, out: stdout }),
      (error: { code: number; stdout: string; stderr: string }) => ({ code: error.code, out: error.stdout + error.stderr }),
    )
    expect(code).toBe(1)
    expect(out).toMatch(/Nothing was deleted from the database/)
    expect(await count(users)).toBe(1)
    expect(await count(posts)).toBe(1)
  })

  it("says so when nobody has that address", async () => {
    const { code, out } = await script("nobody@example.com", "--confirm")
    expect(code).toBe(1)
    expect(out).toMatch(/Nobody with the address/)
  })
})
