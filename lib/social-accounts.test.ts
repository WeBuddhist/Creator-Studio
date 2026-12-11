import { eq } from "drizzle-orm"
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { db } from "@/lib/db"
import { socialAccounts, users } from "@/lib/db/schema"
import { createDraft, disconnectAccount, getPost, publishNow } from "@/lib/posts"
import { blueskyAdapter } from "@/lib/publish/networks/bluesky/adapter"
import { threadsAdapter } from "@/lib/publish/networks/threads/adapter"
import { ReauthError, RetryableError, type ConnectedAccount } from "@/lib/publish/types"
import { runDueWork } from "@/lib/publish/worker"
import { getFreshAccessToken, listAccounts, refreshExpiringTokens, saveConnectedAccount } from "@/lib/social-accounts"
import { findOrCreateUser } from "@/lib/users"
import { json, stubFetch } from "@/tests/http"

let userId: string
const hour = 60 * 60_000
const now = new Date("2026-12-07T10:00:00Z")

const connected = (over: Partial<ConnectedAccount["tokens"]> = {}): ConnectedAccount => ({
  externalId: "did:plc:tenzin",
  handle: "tenzin.bsky.social",
  displayName: "Tenzin",
  avatarUrl: null,
  profileUrl: "https://bsky.app/profile/tenzin.bsky.social",
  meta: { pds: "https://pds.example" },
  tokens: {
    accessToken: "access-1",
    refreshToken: "refresh-1",
    accessTokenExpiresAt: new Date(now.getTime() + 2 * hour),
    refreshTokenExpiresAt: new Date(now.getTime() + 24 * hour),
    ...over,
  },
})

beforeEach(async () => {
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

const row = async (id: string) => (await db().select().from(socialAccounts).where(eq(socialAccounts.id, id)))[0]

describe("a connected account", () => {
  it("keeps its tokens sealed, and shows a page nothing of them", async () => {
    const id = await saveConnectedAccount(db(), userId, "bluesky", connected())
    const stored = await row(id)
    expect(stored.accessTokenEnc).toMatch(/^v1\./)
    expect(JSON.stringify(stored)).not.toContain("access-1")
    expect(JSON.stringify(stored)).not.toContain("refresh-1")
    const [view] = (await listAccounts(db(), userId)).filter((account) => account.network === "bluesky")
    expect(view).toMatchObject({ id, displayName: "Tenzin", status: "active" })
    expect(JSON.stringify(view)).not.toMatch(/token/i)
  })

  it("is renewed, not duplicated, when it is connected again", async () => {
    const first = await saveConnectedAccount(db(), userId, "bluesky", connected())
    await db().update(socialAccounts).set({ status: "needs_reauth", statusReason: "expired" }).where(eq(socialAccounts.id, first))
    const again = await saveConnectedAccount(db(), userId, "bluesky", connected({ accessToken: "access-2" }))
    expect(again).toBe(first)
    expect(await row(first)).toMatchObject({ status: "active", statusReason: null })
    expect(await getFreshAccessToken(db(), first, now)).toBe("access-2")
  })

  it("hands out its token as it is while there is time left on it", async () => {
    const refresh = vi.spyOn(blueskyAdapter, "refresh")
    const id = await saveConnectedAccount(db(), userId, "bluesky", connected())
    expect(await getFreshAccessToken(db(), id, now)).toBe("access-1")
    expect(refresh).not.toHaveBeenCalled()
  })

  it("renews a token that is about to run out, once, and stores the new pair", async () => {
    const refresh = vi.spyOn(blueskyAdapter, "refresh").mockResolvedValue({
      accessToken: "access-2",
      refreshToken: "refresh-2",
      accessTokenExpiresAt: new Date(now.getTime() + 4 * hour),
      refreshTokenExpiresAt: new Date(now.getTime() + 48 * hour),
    })
    const id = await saveConnectedAccount(db(), userId, "bluesky", connected({ accessTokenExpiresAt: new Date(now.getTime() + 60_000) }))
    const [a, b] = await Promise.all([getFreshAccessToken(db(), id, now), getFreshAccessToken(db(), id, now)])
    expect([a, b]).toEqual(["access-2", "access-2"])
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(refresh).toHaveBeenCalledWith({ refreshToken: "refresh-1", meta: { pds: "https://pds.example" } })
    expect(JSON.stringify(await row(id))).not.toContain("access-2")
  })

  it("is marked for reconnecting when the network will not renew it", async () => {
    vi.spyOn(blueskyAdapter, "refresh").mockRejectedValue(new ReauthError("Bluesky's sign-in for this account has run out."))
    const id = await saveConnectedAccount(db(), userId, "bluesky", connected({ accessTokenExpiresAt: new Date(now.getTime() - hour) }))
    await expect(getFreshAccessToken(db(), id, now)).rejects.toThrow(ReauthError)
    expect(await row(id)).toMatchObject({ status: "needs_reauth", statusReason: "Bluesky's sign-in for this account has run out." })
    expect((await listAccounts(db(), userId)).find((account) => account.id === id)?.status).toBe("needs_reauth")
  })

  it("forgets its tokens when disconnected, keeps its name, and only its owner can do that", async () => {
    const id = await saveConnectedAccount(db(), userId, "bluesky", connected())
    const other = await findOrCreateUser(db(), { uid: "google-oauth2|2", email: "pema@example.com", name: null, picture: null })
    await disconnectAccount(db(), other.id, id)
    expect((await row(id)).status).toBe("active")

    await disconnectAccount(db(), userId, id)
    expect(await row(id)).toMatchObject({
      status: "disconnected",
      accessTokenEnc: null,
      refreshTokenEnc: null,
      externalId: "did:plc:tenzin",
      displayName: "Tenzin",
      handle: "tenzin.bsky.social",
    })
    expect(await listAccounts(db(), userId)).toEqual([])
  })

  it("comes back as the same row when the same account is connected again after that", async () => {
    const first = await saveConnectedAccount(db(), userId, "bluesky", connected())
    await disconnectAccount(db(), userId, first)
    const second = await saveConnectedAccount(db(), userId, "bluesky", connected())
    expect(second).toBe(first)
    expect((await row(first)).status).toBe("active")
  })

  it("is forgotten, name and all, when it is a YouTube channel, and Google is told the access is over", async () => {
    const id = await saveConnectedAccount(db(), userId, "youtube", { ...connected(), externalId: "UC123", meta: { uploads: "UU123" } })
    const other = await findOrCreateUser(db(), { uid: "google-oauth2|2", email: "pema@example.com", name: null, picture: null })
    const seen = stubFetch([["POST https://oauth2.googleapis.com/revoke", new Response(null, { status: 200 })]])
    await disconnectAccount(db(), other.id, id)
    expect((await row(id)).status).toBe("active")
    expect(seen).toHaveLength(0)

    await disconnectAccount(db(), userId, id)
    expect(String(seen[0].body)).toBe("token=refresh-1")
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
      meta: {},
    })
    // Nothing YouTube said about the channel is left in the row.
    expect(JSON.stringify(left)).not.toMatch(/tenzin|UC123|UU123/i)
    expect(await listAccounts(db(), userId)).toEqual([])

    // Disconnecting it twice asks nothing more of Google.
    await disconnectAccount(db(), userId, id)
    expect(seen).toHaveLength(1)
    // Connecting the channel again starts afresh.
    const again = await saveConnectedAccount(db(), userId, "youtube", { ...connected(), externalId: "UC123", meta: {} })
    expect(again).not.toBe(id)
    expect((await row(id)).status).toBe("disconnected")
  })

  it("is forgotten all the same when Google cannot be told", async () => {
    const id = await saveConnectedAccount(db(), userId, "youtube", { ...connected(), externalId: "UC123", meta: {} })
    stubFetch([["oauth2.googleapis.com/revoke", new Response(null, { status: 503 })]])
    const logged = vi.spyOn(console, "error").mockImplementation(() => {})
    await disconnectAccount(db(), userId, id)
    expect(await row(id)).toMatchObject({ status: "disconnected", refreshTokenEnc: null, displayName: "Disconnected YouTube account" })
    expect(logged).toHaveBeenCalled()
  })
})

describe("keeping idle accounts signed in", () => {
  const day = 24 * hour
  const threads = (expiresIn: number): ConnectedAccount => ({
    ...connected({
      accessToken: "ig-1",
      refreshToken: "ig-1",
      accessTokenExpiresAt: new Date(now.getTime() + expiresIn),
      refreshTokenExpiresAt: new Date(now.getTime() + expiresIn),
    }),
    externalId: "178",
  })

  it("renews a 60-day token inside its last week, and leaves a newer one alone", async () => {
    const refresh = vi.spyOn(threadsAdapter, "refresh").mockResolvedValue({
      accessToken: "ig-2",
      refreshToken: "ig-2",
      accessTokenExpiresAt: new Date(now.getTime() + 60 * day),
      refreshTokenExpiresAt: new Date(now.getTime() + 60 * day),
    })
    const old = await saveConnectedAccount(db(), userId, "threads", threads(5 * day))
    const fresh = await saveConnectedAccount(db(), userId, "threads", { ...threads(50 * day), externalId: "179" })
    expect(await refreshExpiringTokens(db(), now)).toBe(1)
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(await getFreshAccessToken(db(), old, now)).toBe("ig-2")
    expect(await getFreshAccessToken(db(), fresh, now)).toBe("ig-1")
  })

  it("renews an account whose refresh token is about to die, though its access token is fine", async () => {
    const refresh = vi.spyOn(blueskyAdapter, "refresh").mockResolvedValue({
      accessToken: "access-2",
      refreshToken: "refresh-2",
      accessTokenExpiresAt: new Date(now.getTime() + 2 * hour),
      refreshTokenExpiresAt: new Date(now.getTime() + 60 * day),
    })
    await saveConnectedAccount(db(), userId, "bluesky", connected({ refreshTokenExpiresAt: new Date(now.getTime() + 3 * day) }))
    expect(await refreshExpiringTokens(db(), now)).toBe(1)
    expect(refresh).toHaveBeenCalledTimes(1)
    // Nothing is due any more.
    expect(await refreshExpiringTokens(db(), now)).toBe(0)
  })

  it("marks an account whose sign-in is over, and carries on with the rest", async () => {
    vi.spyOn(threadsAdapter, "refresh").mockRejectedValue(new ReauthError("Threads' sign-in for this account has run out."))
    const id = await saveConnectedAccount(db(), userId, "threads", threads(2 * day))
    expect(await refreshExpiringTokens(db(), now)).toBe(0)
    expect((await row(id)).status).toBe("needs_reauth")
  })

  it("uses a token that cannot be renewed until the moment it expires", async () => {
    // LinkedIn without a refresh token: nothing to renew with.
    const id = await saveConnectedAccount(db(), userId, "linkedin", {
      ...connected({ refreshToken: null, accessTokenExpiresAt: new Date(now.getTime() + 2 * day) }),
      externalId: "abc",
    })
    expect(await getFreshAccessToken(db(), id, now)).toBe("access-1")
    await expect(getFreshAccessToken(db(), id, new Date(now.getTime() + 3 * day))).rejects.toThrow(ReauthError)
  })

  it("keeps using a token it could not renew just now, while it has time left", async () => {
    vi.spyOn(threadsAdapter, "refresh").mockRejectedValue(new RetryableError("Threads had an error"))
    const id = await saveConnectedAccount(db(), userId, "threads", threads(3 * day))
    expect(await getFreshAccessToken(db(), id, now)).toBe("ig-1")
    expect((await row(id)).status).toBe("active")
  })
})

describe("the worker and a real network's sign-in", () => {
  const draft = (accountId: string) => ({ body: "Hello", accountIds: [accountId], media: [], overrides: {}, options: {} })

  it("posts with the account's token", async () => {
    const id = await saveConnectedAccount(db(), userId, "bluesky", connected({ accessTokenExpiresAt: null }))
    const seen = stubFetch([["createRecord", json({ uri: "at://did:plc:tenzin/app.bsky.feed.post/3k1" })]])
    const postId = await createDraft(db(), userId)
    await publishNow(db(), userId, postId, draft(id))
    await runDueWork(db())
    expect(seen[0].headers.get("authorization")).toBe("Bearer access-1")
    const post = await getPost(db(), userId, postId)
    expect(post).toMatchObject({
      status: "published",
      targets: [{ status: "published", externalUrl: "https://bsky.app/profile/tenzin.bsky.social/post/3k1" }],
    })
  })

  it("keeps a post, and the link to where it went, when its account is disconnected", async () => {
    const id = await saveConnectedAccount(db(), userId, "bluesky", connected({ accessTokenExpiresAt: null }))
    stubFetch([["createRecord", json({ uri: "at://did:plc:tenzin/app.bsky.feed.post/3k1" })]])
    const postId = await createDraft(db(), userId)
    await publishNow(db(), userId, postId, draft(id))
    await runDueWork(db())
    const before = await getPost(db(), userId, postId)

    await disconnectAccount(db(), userId, id)
    const after = await getPost(db(), userId, postId)
    expect(after).toMatchObject({
      status: "published",
      targets: [{ status: "published", accountName: "Tenzin", externalUrl: "https://bsky.app/profile/tenzin.bsky.social/post/3k1" }],
    })
    expect(after?.targets).toEqual(before?.targets.map((target) => ({ ...target, accountConnected: false })))
  })

  it("fails the post and marks the account when the network turns the token down", async () => {
    const id = await saveConnectedAccount(db(), userId, "bluesky", connected({ accessTokenExpiresAt: null }))
    stubFetch([["createRecord", json({ error: "InvalidToken", message: "Token has been revoked" }, { status: 400 })]])
    const postId = await createDraft(db(), userId)
    await publishNow(db(), userId, postId, draft(id))
    await runDueWork(db())
    const post = await getPost(db(), userId, postId)
    expect(post?.status).toBe("failed")
    expect(post?.targets[0].errorMessage).toMatch(/Connect the account again/)
    expect((await row(id)).status).toBe("needs_reauth")
  })

  it("renews the token and tries again when the network says it had expired", async () => {
    const id = await saveConnectedAccount(db(), userId, "bluesky", connected({ accessTokenExpiresAt: null }))
    vi.spyOn(blueskyAdapter, "refresh").mockResolvedValue({
      accessToken: "access-2",
      refreshToken: "refresh-2",
      accessTokenExpiresAt: null,
      refreshTokenExpiresAt: null,
    })
    let calls = 0
    const seen = stubFetch([
      [
        "createRecord",
        () =>
          ++calls === 1 ? json({ error: "ExpiredToken" }, { status: 400 }) : json({ uri: "at://did:plc:tenzin/app.bsky.feed.post/3k2" }),
      ],
    ])
    const postId = await createDraft(db(), userId)
    await publishNow(db(), userId, postId, draft(id))
    await runDueWork(db())
    await runDueWork(db())
    expect(seen.map((request) => request.headers.get("authorization"))).toEqual(["Bearer access-1", "Bearer access-2"])
    expect((await getPost(db(), userId, postId))?.status).toBe("published")
  })
})
