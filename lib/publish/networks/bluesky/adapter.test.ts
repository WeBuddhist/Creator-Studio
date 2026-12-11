import { afterEach, describe, expect, it, vi } from "vitest"

import { blueskyAdapter } from "@/lib/publish/networks/bluesky/adapter"
import { ConnectError, ReauthError, RetryableError, UnknownOutcomeError } from "@/lib/publish/types"
import { fakeJwt, job, json, memoryMedia, stubFetch } from "@/tests/http"

afterEach(() => vi.unstubAllGlobals())

const pds = "https://pds.example"
const account = { meta: { pds } }
const connect = (values: Record<string, string>) => {
  if (blueskyAdapter.connect.kind !== "credentials") throw new Error("expected credentials")
  return blueskyAdapter.connect.connect(values)
}

describe("connecting a Bluesky account", () => {
  it("will not take anything but an app password, and asks nobody", async () => {
    const seen = stubFetch([])
    await expect(connect({ handle: "tenzin", appPassword: "my-real-password" })).rejects.toThrow(ConnectError)
    expect(seen).toHaveLength(0)
  })

  it("signs in, finds the account's own server, and reads when the tokens run out", async () => {
    const access = fakeJwt(new Date("2030-01-01T00:00:00Z"))
    const seen = stubFetch([
      [
        "createSession",
        json({
          did: "did:plc:tenzin",
          handle: "tenzin.bsky.social",
          accessJwt: access,
          refreshJwt: fakeJwt(new Date("2030-03-01T00:00:00Z")),
          didDoc: { service: [{ id: "#atproto_pds", serviceEndpoint: pds }] },
        }),
      ],
      ["getProfile", json({ displayName: "Tenzin", avatar: "https://cdn.example/a.jpg" })],
    ])
    const connected = await connect({ handle: "@Tenzin", appPassword: "abcd-efgh-ijkl-mnop" })
    expect(seen[0].body).toEqual({ identifier: "tenzin.bsky.social", password: "abcd-efgh-ijkl-mnop" })
    expect(connected).toMatchObject({ externalId: "did:plc:tenzin", displayName: "Tenzin", meta: { pds } })
    expect(connected.tokens.accessTokenExpiresAt).toEqual(new Date("2030-01-01T00:00:00Z"))
  })

  it("says so plainly when Bluesky turns the password down", async () => {
    stubFetch([["createSession", json({ error: "AuthenticationRequired", message: "Invalid identifier or password" }, { status: 401 })]])
    await expect(connect({ handle: "tenzin.bsky.social", appPassword: "abcd-efgh-ijkl-mnop" })).rejects.toThrow(/did not accept/)
  })
})

describe("posting to Bluesky", () => {
  it("posts text to the account's server, with its links marked", async () => {
    const seen = stubFetch([["createRecord", json({ uri: "at://did:plc:tenzin/app.bsky.feed.post/3kabc", cid: "c" })]])
    const result = await blueskyAdapter.publish(job({ body: "See https://example.com", account }))
    expect(result).toEqual({
      status: "published",
      externalPostId: "at://did:plc:tenzin/app.bsky.feed.post/3kabc",
      externalUrl: "https://bsky.app/profile/tenzin.bsky.social/post/3kabc",
    })
    expect(seen[0].url.origin).toBe(pds)
    expect(seen[0].headers.get("authorization")).toBe("Bearer access")
    const { record } = seen[0].body as { record: { text: string; facets: unknown[]; embed?: unknown } }
    expect(record.text).toBe("See https://example.com")
    expect(record.facets).toHaveLength(1)
    expect(record.embed).toBeUndefined()
  })

  it("uploads each image, then posts them with their descriptions and shapes", async () => {
    const blob = (n: number) => ({ $type: "blob", ref: { $link: `cid${n}` }, mimeType: "image/png", size: 3 })
    let count = 0
    const seen = stubFetch([
      ["uploadBlob", () => json({ blob: blob(++count) })],
      ["createRecord", json({ uri: "at://did:plc:tenzin/app.bsky.feed.post/3kimg" })],
    ])
    const media = [
      memoryMedia(new Uint8Array([1, 2, 3]), { altText: "A stupa at dawn" }),
      memoryMedia(new Uint8Array([4, 5, 6]), { id: "media-2" }),
    ]
    await blueskyAdapter.publish(job({ media, account }))
    expect(seen.filter((request) => request.url.pathname.endsWith("uploadBlob"))).toHaveLength(2)
    const { record } = seen.at(-1)!.body as { record: { embed: { $type: string; images: { alt: string; aspectRatio: unknown }[] } } }
    expect(record.embed.$type).toBe("app.bsky.embed.images")
    expect(record.embed.images.map((image) => image.alt)).toEqual(["A stupa at dawn", ""])
    expect(record.embed.images[0].aspectRatio).toEqual({ width: 800, height: 600 })
  })

  it("sends a video to the video service first, and posts once it has been processed", async () => {
    const video = memoryMedia(new Uint8Array(10), { kind: "video", mime: "video/mp4", filename: "talk.mp4", width: 1080, height: 1920 })
    const seen = stubFetch([
      ["getServiceAuth", json({ token: "service-token" })],
      ["getUploadLimits", json({ canUpload: true, remainingDailyVideos: 24 })],
      ["uploadVideo", json({ jobStatus: { jobId: "job-1", state: "JOB_STATE_CREATED" } })],
      ["getJobStatus", json({ jobStatus: { jobId: "job-1", state: "JOB_STATE_ENCODING" } })],
    ])
    const started = await blueskyAdapter.publish(job({ media: [video], account }))
    expect(started).toEqual({ status: "processing", handle: { jobId: "job-1" }, checkAfterMs: 5_000 })
    // First it asks the video service whether the account may post video at all.
    expect(seen[0].url.searchParams.get("aud")).toBe("did:web:video.bsky.app")
    expect(seen[0].url.searchParams.get("lxm")).toBe("app.bsky.video.getUploadLimits")
    expect(seen[1].url.pathname).toBe("/xrpc/app.bsky.video.getUploadLimits")
    expect(seen[2].url.searchParams.get("aud")).toBe("did:web:pds.example")
    expect(seen[3].url.origin).toBe("https://video.bsky.app")
    expect(seen[3].headers.get("authorization")).toBe("Bearer service-token")
    expect(seen[3].headers.get("content-length")).toBe("10")
    expect((seen[3].body as Uint8Array).byteLength).toBe(10)

    // Still encoding: ask again later, and make no post.
    expect(await blueskyAdapter.checkStatus(job({ media: [video], account }), { jobId: "job-1" })).toMatchObject({ status: "processing" })

    vi.unstubAllGlobals()
    const later = stubFetch([
      [
        "getJobStatus",
        json({ jobStatus: { jobId: "job-1", state: "JOB_STATE_COMPLETED", blob: { $type: "blob", ref: { $link: "vid" } } } }),
      ],
      ["createRecord", json({ uri: "at://did:plc:tenzin/app.bsky.feed.post/3kvid" })],
    ])
    expect(await blueskyAdapter.checkStatus(job({ media: [video], account }), { jobId: "job-1" })).toMatchObject({ status: "published" })
    const { record } = later.at(-1)!.body as { record: { embed: { $type: string; aspectRatio: unknown } } }
    expect(record.embed).toMatchObject({ $type: "app.bsky.embed.video", aspectRatio: { width: 1080, height: 1920 } })
  })

  it("says why when Bluesky will not take video from the account, before sending the file", async () => {
    const video = memoryMedia(new Uint8Array(10), { kind: "video", mime: "video/mp4", filename: "talk.mp4" })
    const seen = stubFetch([
      ["getServiceAuth", json({ token: "service-token" })],
      ["getUploadLimits", json({ canUpload: false, message: "Confirm your email address to upload videos" })],
    ])
    const refused = await blueskyAdapter.publish(job({ media: [video], account })).catch((error) => error)
    expect(refused).toMatchObject({ name: "FatalError", code: "email_unconfirmed" })
    expect(refused.message).toMatch(/confirmed email address.*Settings, then Account/)
    expect(seen.some((request) => request.url.pathname.endsWith("uploadVideo"))).toBe(false)

    // The same reason given as a refusal, whatever status it comes with, is
    // about the video: the account's sign-in is not blamed for it.
    vi.unstubAllGlobals()
    stubFetch([
      ["getServiceAuth", json({ token: "service-token" })],
      ["getUploadLimits", json({ canUpload: true })],
      [
        "uploadVideo",
        json(
          { did: "", jobId: "", state: "", error: "unconfirmed_email", message: "Confirm your email address to upload videos" },
          { status: 401 },
        ),
      ],
    ])
    await expect(blueskyAdapter.publish(job({ media: [video], account }))).rejects.toMatchObject({
      name: "FatalError",
      code: "email_unconfirmed",
    })

    vi.unstubAllGlobals()
    stubFetch([
      ["getServiceAuth", json({ token: "service-token" })],
      ["getUploadLimits", json({ canUpload: false, message: "User has exceeded daily upload videos limit" })],
    ])
    await expect(blueskyAdapter.publish(job({ media: [video], account }))).rejects.toMatchObject({ code: "video_daily_limit" })
  })

  it("lets the upload go ahead when the question about limits is itself turned down", async () => {
    const video = memoryMedia(new Uint8Array(10), { kind: "video", mime: "video/mp4", filename: "talk.mp4" })
    stubFetch([
      ["getServiceAuth", json({ token: "service-token" })],
      ["getUploadLimits", json({ canUpload: false, error: "invalid token" }, { status: 401 })],
      ["uploadVideo", json({ jobStatus: { jobId: "job-2", state: "JOB_STATE_CREATED" } })],
    ])
    expect(await blueskyAdapter.publish(job({ media: [video], account }))).toMatchObject({
      status: "processing",
      handle: { jobId: "job-2" },
    })
  })

  it("tells the worker what kind of failure it was", async () => {
    stubFetch([["createRecord", json({ error: "InvalidToken", message: "Token has been revoked" }, { status: 400 })]])
    await expect(blueskyAdapter.publish(job({ account }))).rejects.toThrow(ReauthError)

    vi.unstubAllGlobals()
    stubFetch([["createRecord", json({ error: "ExpiredToken" }, { status: 400 })]])
    await expect(blueskyAdapter.publish(job({ account }))).rejects.toMatchObject({ name: "RetryableError", code: "token_expired" })

    vi.unstubAllGlobals()
    stubFetch([["createRecord", json({ error: "RateLimitExceeded" }, { status: 429 })]])
    await expect(blueskyAdapter.publish(job({ account }))).rejects.toThrow(RetryableError)

    // The request that makes the post breaking off is the one case nobody can call.
    vi.unstubAllGlobals()
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("socket hang up")))
    await expect(blueskyAdapter.publish(job({ account }))).rejects.toThrow(UnknownOutcomeError)
  })

  it("trades the refresh token for new ones, and gives up when it has run out", async () => {
    const access = fakeJwt(new Date("2031-01-01T00:00:00Z"))
    const seen = stubFetch([
      ["refreshSession", json({ did: "d", handle: "h", accessJwt: access, refreshJwt: fakeJwt(new Date("2031-03-01T00:00:00Z")) })],
    ])
    const tokens = await blueskyAdapter.refresh!({ refreshToken: "old-refresh", meta: { pds } })
    expect(seen[0].headers.get("authorization")).toBe("Bearer old-refresh")
    // Bluesky refuses this request outright if it carries a body, even "{}".
    expect(seen[0].method).toBe("POST")
    expect(seen[0].body).toBeUndefined()
    expect(seen[0].headers.has("content-type")).toBe(false)
    expect(tokens.accessToken).toBe(access)

    vi.unstubAllGlobals()
    stubFetch([["refreshSession", json({ error: "ExpiredToken" }, { status: 400 })]])
    await expect(blueskyAdapter.refresh!({ refreshToken: "old-refresh", meta: { pds } })).rejects.toThrow(ReauthError)
  })
})
