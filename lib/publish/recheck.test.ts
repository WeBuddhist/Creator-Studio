import { eq } from "drizzle-orm"
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { db } from "@/lib/db"
import { posts, postTargetEvents, postTargets, socialAccounts, users } from "@/lib/db/schema"
import { createDraft, getPost, saveDraft } from "@/lib/posts"
import { FORGET_AFTER_MS, recheckAccounts } from "@/lib/publish/recheck"
import type { ConnectedAccount } from "@/lib/publish/types"
import { listAccounts, saveConnectedAccount } from "@/lib/social-accounts"
import { findOrCreateUser } from "@/lib/users"
import { json, stubFetch } from "@/tests/http"

/* What Google's reviewers ask of the studio's YouTube access (the YouTube
   API Services Developer Policies, III.D.2.3 and III.E.4.c), and what the
   privacy policy therefore promises: a channel is asked about every day,
   what the studio holds from YouTube is read again, and a channel the
   studio has lost its access to is forgotten without its owner doing
   anything in the studio. */

let userId: string
const hour = 60 * 60_000
const day = 24 * hour
const now = new Date("2026-12-11T10:00:00Z")
const ago = (ms: number) => new Date(now.getTime() - ms)

const channel = (over: Partial<ConnectedAccount> = {}): ConnectedAccount => ({
  externalId: "UC123",
  handle: "tenzin",
  displayName: "Tenzin",
  avatarUrl: "https://yt.example/old.jpg",
  profileUrl: "https://www.youtube.com/channel/UC123",
  meta: {},
  tokens: {
    accessToken: "access-1",
    refreshToken: "refresh-1",
    accessTokenExpiresAt: new Date(now.getTime() + hour),
    refreshTokenExpiresAt: null,
  },
  ...over,
})

/** A channel connected some time ago and last checked `checkedAgo` before now. */
async function connect(checkedAgo: number, network = "youtube") {
  const id = await saveConnectedAccount(db(), userId, network, channel())
  await db()
    .update(socialAccounts)
    .set({ checkedAt: ago(checkedAgo) })
    .where(eq(socialAccounts.id, id))
  return id
}

/** A post already sent to the channel, as the worker leaves it. */
async function sent(accountId: string, videoId: string) {
  const postId = await createDraft(db(), userId)
  await db().update(posts).set({ status: "published", body: "A talk" }).where(eq(posts.id, postId))
  const [target] = await db()
    .insert(postTargets)
    .values({
      postId,
      socialAccountId: accountId,
      network: "youtube",
      status: "published",
      externalPostId: videoId,
      externalUrl: `https://www.youtube.com/watch?v=${videoId}`,
      remoteHandle: { uploadUrl: "https://upload.example/session", total: 10 },
    })
    .returning({ id: postTargets.id })
  await db()
    .insert(postTargetEvents)
    .values({ postTargetId: target.id, fromStatus: "publishing", toStatus: "published", detail: { externalPostId: videoId } })
  return postId
}

const row = async (id: string) => (await db().select().from(socialAccounts).where(eq(socialAccounts.id, id)))[0]
const renewed = ["oauth2.googleapis.com/token", json({ access_token: "access-2", expires_in: 3600 })] as const
const revoked = ["oauth2.googleapis.com/revoke", new Response(null, { status: 200 })] as const

beforeEach(async () => {
  process.env.GOOGLE_CLIENT_ID = "client-id"
  process.env.GOOGLE_CLIENT_SECRET = "client-secret"
  await db().delete(users)
  userId = (await findOrCreateUser(db(), { uid: "google-oauth2|1", email: "tenzin@example.com", name: "Tenzin", picture: null })).id
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
afterAll(async () => {
  await db().$client.end()
})

describe("asking YouTube again about a connected channel", () => {
  it("renews the sign-in and reads the channel and its videos again, once a day", async () => {
    const id = await connect(25 * hour)
    const kept = await sent(id, "vidA")
    const deleted = await sent(id, "vidB")
    const seen = stubFetch([
      [...renewed],
      [
        "youtube/v3/channels",
        json({
          items: [
            {
              id: "UC123",
              snippet: { title: "Dharma Talks", customUrl: "@dharmatalks", thumbnails: { default: { url: "https://yt.example/new.jpg" } } },
            },
          ],
        }),
      ],
      ["youtube/v3/videos", json({ items: [{ id: "vidA" }] })],
    ])

    expect(await recheckAccounts(db(), now)).toEqual({ checked: 1, forgotten: 0 })
    // The grant is confirmed by renewing it, and the requests go out under the new token.
    expect(String(seen[0].body)).toContain("grant_type=refresh_token")
    expect(seen[1].url.searchParams.get("mine")).toBe("true")
    expect(seen[1].headers.get("authorization")).toBe("Bearer access-2")
    expect(seen[2].url.searchParams.get("id")?.split(",").sort()).toEqual(["vidA", "vidB"])

    expect(await row(id)).toMatchObject({
      status: "active",
      externalId: "UC123",
      displayName: "Dharma Talks",
      handle: "dharmatalks",
      avatarUrl: "https://yt.example/new.jpg",
      checkedAt: now,
    })
    // The video still on YouTube keeps its link; the one deleted there loses it, and the post stays.
    expect((await getPost(db(), userId, kept))?.targets).toMatchObject([
      { status: "published", externalUrl: "https://www.youtube.com/watch?v=vidA" },
    ])
    expect(await getPost(db(), userId, deleted)).toMatchObject({
      status: "published",
      body: "A talk",
      targets: [{ status: "published", externalUrl: null, accountConnected: true }],
    })
    const targets = await db().select().from(postTargets).where(eq(postTargets.socialAccountId, id))
    expect(targets.map((target) => target.externalPostId).filter(Boolean)).toEqual(["vidA"])
    // Nothing is left of an upload's address once the upload is over.
    for (const target of targets) expect(target.remoteHandle).toBeNull()
    expect(JSON.stringify(await db().select().from(postTargetEvents))).not.toContain("vidB")

    // Checked for today: nothing more is asked.
    expect(await recheckAccounts(db(), new Date(now.getTime() + hour))).toEqual({ checked: 0, forgotten: 0 })
    expect(seen).toHaveLength(3)
    // And asked again tomorrow.
    expect(await recheckAccounts(db(), new Date(now.getTime() + day))).toEqual({ checked: 1, forgotten: 0 })
  })

  it("asks nothing of a channel checked within the day, or of another network's account", async () => {
    await connect(hour)
    await connect(40 * day, "bluesky")
    const seen = stubFetch([])
    expect(await recheckAccounts(db(), now)).toEqual({ checked: 0, forgotten: 0 })
    expect(seen).toHaveLength(0)
    expect(await listAccounts(db(), userId)).toHaveLength(2)
  })
})

describe("a channel the studio has lost its access to", () => {
  it("is forgotten when its owner removed the studio in their Google account, with nothing asked of them", async () => {
    const id = await connect(25 * hour)
    const published = await sent(id, "vidA")
    const draft = await createDraft(db(), userId)
    await saveDraft(db(), userId, draft, { body: "Next week", accountIds: [id], media: [], overrides: {}, options: {} })
    const seen = stubFetch([
      [
        "oauth2.googleapis.com/token",
        json({ error: "invalid_grant", error_description: "Token has been expired or revoked." }, { status: 400 }),
      ],
      [...revoked],
    ])

    expect(await recheckAccounts(db(), now)).toEqual({ checked: 0, forgotten: 1 })
    const left = await row(id)
    expect(left).toMatchObject({
      status: "disconnected",
      displayName: "Disconnected YouTube account",
      accessTokenEnc: null,
      refreshTokenEnc: null,
      handle: null,
      avatarUrl: null,
      profileUrl: null,
      scopes: null,
    })
    // Nothing YouTube said about the channel or its videos is left.
    expect(JSON.stringify(left)).not.toMatch(/tenzin|UC123/i)
    expect(await getPost(db(), userId, published)).toMatchObject({
      status: "published",
      body: "A talk",
      targets: [{ accountConnected: false, externalUrl: null }],
    })
    expect(JSON.stringify([await db().select().from(postTargets), await db().select().from(postTargetEvents)])).not.toContain("vidA")
    // As with Disconnect: a draft that was going only there goes too.
    expect(await getPost(db(), userId, draft)).toBeNull()
    expect(await listAccounts(db(), userId)).toEqual([])
    // Google is asked nothing about the channel itself.
    expect(seen.map((request) => request.url.pathname)).toEqual(["/token", "/revoke"])

    // Done once.
    expect(await recheckAccounts(db(), new Date(now.getTime() + 2 * day))).toEqual({ checked: 0, forgotten: 0 })
  })

  it("is forgotten within the hour when a post had already found its sign-in refused", async () => {
    const id = await connect(hour)
    await db()
      .update(socialAccounts)
      .set({ status: "needs_reauth", statusReason: "Google no longer accepts this account's sign-in." })
      .where(eq(socialAccounts.id, id))
    const seen = stubFetch([[...revoked]])
    expect(await recheckAccounts(db(), now)).toEqual({ checked: 0, forgotten: 1 })
    expect((await row(id)).status).toBe("disconnected")
    expect(seen).toHaveLength(1)
  })

  it("is forgotten when YouTube no longer has the channel", async () => {
    const id = await connect(2 * day)
    stubFetch([[...renewed], ["youtube/v3/channels", json({ items: [] })], [...revoked]])
    expect(await recheckAccounts(db(), now)).toEqual({ checked: 0, forgotten: 1 })
    expect(await row(id)).toMatchObject({ status: "disconnected", displayName: "Disconnected YouTube account" })
  })

  it("is kept while Google cannot be asked, but not past the 30 days YouTube allows", async () => {
    const id = await connect(2 * day)
    const logged = vi.spyOn(console, "error").mockImplementation(() => {})
    vi.spyOn(console, "log").mockImplementation(() => {})
    stubFetch([
      ["oauth2.googleapis.com/token", new Response(null, { status: 503 })],
      ["youtube/v3/channels", new Response(null, { status: 503 })],
      [...revoked],
    ])
    expect(await recheckAccounts(db(), now)).toEqual({ checked: 0, forgotten: 0 })
    expect(await row(id)).toMatchObject({ status: "active", displayName: "Tenzin", checkedAt: ago(2 * day) })
    expect(logged).toHaveBeenCalled()

    // Still unanswered four weeks on: what cannot be read again may not be kept.
    expect(FORGET_AFTER_MS).toBeLessThan(30 * day)
    expect(await recheckAccounts(db(), new Date(ago(2 * day).getTime() + FORGET_AFTER_MS))).toEqual({ checked: 0, forgotten: 1 })
    expect(await row(id)).toMatchObject({ status: "disconnected", displayName: "Disconnected YouTube account" })
  })
})
