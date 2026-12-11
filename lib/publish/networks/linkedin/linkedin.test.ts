import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { linkedinAdapter } from "@/lib/publish/networks/linkedin/adapter"
import { toLittleText } from "@/lib/publish/networks/linkedin/little-text"
import { linkedinRules } from "@/lib/publish/networks/linkedin/rules"
import { ConnectError, ReauthError, RetryableError, UnknownOutcomeError } from "@/lib/publish/types"
import { job, json, memoryMedia, stubFetch } from "@/tests/http"

beforeEach(() => {
  process.env.LINKEDIN_CLIENT_ID = "client-id"
  process.env.LINKEDIN_CLIENT_SECRET = "client-secret"
  delete process.env.LINKEDIN_API_VERSION
})
afterEach(() => vi.unstubAllGlobals())

const oauth = () => {
  if (linkedinAdapter.connect.kind !== "oauth") throw new Error("expected oauth")
  return linkedinAdapter.connect
}
const account = { externalId: "abc123", accessToken: "token" }
const created = (urn = "urn:li:share:7001") => new Response(null, { status: 201, headers: { "x-restli-id": urn } })

describe("LinkedIn's text format", () => {
  it("escapes the characters that mean something there", () => {
    expect(toLittleText("Costs (about) 5* or [less] @ a_b ~ c|d {e} <f> \\")).toBe(
      "Costs \\(about\\) 5\\* or \\[less\\] \\@ a\\_b \\~ c\\|d \\{e\\} \\<f\\> \\\\",
    )
  })

  it("writes a hashtag as a hashtag, in any script, and leaves a stray # as a character", () => {
    expect(toLittleText("Joy #dharma and #བོད today")).toBe("Joy {hashtag|\\#|dharma} and {hashtag|\\#|བོད} today")
    expect(toLittleText("#first then C# and # alone")).toBe("{hashtag|\\#|first} then C\\# and \\# alone")
    expect(toLittleText("https://example.com/a_b#top")).toBe("https://example.com/a\\_b\\#top")
  })
})

describe("connecting LinkedIn", () => {
  it("asks for sign-in and posting, without the proof key LinkedIn does not document", () => {
    const url = new URL(oauth().authorizeUrl({ state: "s", codeChallenge: "c", redirectUri: "https://studio.example/cb" }))
    expect(url.origin + url.pathname).toBe("https://www.linkedin.com/oauth/v2/authorization")
    expect(url.searchParams.get("scope")).toBe("openid profile w_member_social")
    expect(url.searchParams.has("code_challenge")).toBe(false)
    expect(url.searchParams.get("state")).toBe("s")
  })

  it("reads who the member is, and copes with getting no refresh token", async () => {
    const seen = stubFetch([
      ["oauth/v2/accessToken", json({ access_token: "a", expires_in: 5_184_000, scope: "openid,profile,w_member_social" })],
      ["v2/userinfo", json({ sub: "abc123", name: "Tenzin Delek", picture: "https://media.example/p.jpg" })],
    ])
    const [member] = await oauth().exchange({ code: "code", codeVerifier: "v", redirectUri: "https://studio.example/cb" })
    expect(String(seen[0].body)).toContain("grant_type=authorization_code")
    expect(String(seen[0].body)).not.toContain("code_verifier")
    expect(member).toMatchObject({ externalId: "abc123", displayName: "Tenzin Delek", tokens: { accessToken: "a", refreshToken: null } })
    expect(member.tokens.accessTokenExpiresAt!.getTime()).toBeGreaterThan(Date.now() + 59 * 86_400_000)
  })

  it("refuses a sign-in that did not allow posting", async () => {
    stubFetch([["accessToken", json({ access_token: "a", expires_in: 100, scope: "openid profile" })]])
    await expect(oauth().exchange({ code: "c", codeVerifier: "v", redirectUri: "r" })).rejects.toThrow(ConnectError)
  })
})

describe("posting to LinkedIn", () => {
  it("posts text to the versioned API as the member", async () => {
    const seen = stubFetch([["/rest/posts", created()]])
    const result = await linkedinAdapter.publish(job({ body: "Joy (really) #dharma", account }))
    expect(result).toEqual({
      status: "published",
      externalPostId: "urn:li:share:7001",
      externalUrl: "https://www.linkedin.com/feed/update/urn:li:share:7001/",
    })
    expect(seen[0].headers.get("linkedin-version")).toBe("202611")
    expect(seen[0].headers.get("x-restli-protocol-version")).toBe("2.0.0")
    expect(seen[0].body).toMatchObject({
      author: "urn:li:person:abc123",
      commentary: "Joy \\(really\\) {hashtag|\\#|dharma}",
      visibility: "PUBLIC",
      lifecycleState: "PUBLISHED",
    })
    expect((seen[0].body as { content?: unknown }).content).toBeUndefined()
  })

  it("follows a newer API version when one is set", async () => {
    process.env.LINKEDIN_API_VERSION = "202704"
    const seen = stubFetch([["/rest/posts", created()]])
    await linkedinAdapter.publish(job({ account }))
    expect(seen[0].headers.get("linkedin-version")).toBe("202704")
  })

  it("uploads one image as media, several as a multi-image post", async () => {
    let n = 0
    const seen = stubFetch([
      [
        "images?action=initializeUpload",
        () => json({ value: { uploadUrl: `https://upload.example/i${++n}`, image: `urn:li:image:${n}` } }),
      ],
      ["PUT https://upload.example", new Response(null, { status: 201 })],
      ["/rest/posts", created()],
    ])
    const image = (over = {}) => memoryMedia(new Uint8Array([1, 2, 3]), { mime: "image/png", ...over })
    await linkedinAdapter.publish(job({ media: [image({ altText: "A stupa" })], account }))
    expect(seen[0].body).toEqual({ initializeUploadRequest: { owner: "urn:li:person:abc123" } })
    expect(seen[1].headers.get("authorization")).toBe("Bearer token")
    expect((seen[2].body as { content: unknown }).content).toEqual({ media: { id: "urn:li:image:1", altText: "A stupa" } })

    await linkedinAdapter.publish(job({ media: [image(), image({ id: "m2" })], account }))
    expect((seen.at(-1)!.body as { content: unknown }).content).toEqual({
      multiImage: { images: [{ id: "urn:li:image:2" }, { id: "urn:li:image:3" }] },
    })
  })

  it("sends a video in the parts LinkedIn lays out, hands back the receipts, then posts", async () => {
    const bytes = new Uint8Array(10).map((_, index) => index)
    const video = memoryMedia(bytes, { kind: "video", mime: "video/mp4", filename: "talk.mp4" })
    const plan = {
      video: "urn:li:video:9",
      uploadToken: "",
      uploadInstructions: [
        { firstByte: 0, lastByte: 5, uploadUrl: "https://upload.example/v-part1" },
        { firstByte: 6, lastByte: 9, uploadUrl: "https://upload.example/v-part2" },
      ],
    }
    stubFetch([["videos?action=initializeUpload", json({ value: plan })]])
    const opened = await linkedinAdapter.publish(job({ media: [video], account }))
    expect(opened).toEqual({
      status: "processing",
      handle: { video: plan.video, uploadToken: "", parts: plan.uploadInstructions },
      checkAfterMs: 0,
    })

    vi.unstubAllGlobals()
    const seen = stubFetch([
      ["v-part1", new Response(null, { status: 200, headers: { ETag: '"etag-1"' } })],
      ["v-part2", new Response(null, { status: 200, headers: { ETag: '"etag-2"' } })],
      ["videos?action=finalizeUpload", new Response(null, { status: 200 })],
      ["/rest/posts", created("urn:li:ugcPost:55")],
    ])
    const handle = (opened as { handle: unknown }).handle
    expect(await linkedinAdapter.checkStatus(job({ body: "Watch", media: [video], account }), handle)).toMatchObject({
      status: "published",
      externalUrl: "https://www.linkedin.com/feed/update/urn:li:ugcPost:55/",
    })
    expect([...(seen[0].body as Uint8Array)]).toEqual([0, 1, 2, 3, 4, 5])
    expect([...(seen[1].body as Uint8Array)]).toEqual([6, 7, 8, 9])
    // The part addresses are LinkedIn's own; the member's token is not sent to them.
    expect(seen[0].headers.has("authorization")).toBe(false)
    expect(seen[2].body).toEqual({
      finalizeUploadRequest: { video: "urn:li:video:9", uploadToken: "", uploadedPartIds: ["etag-1", "etag-2"] },
    })
    expect((seen[3].body as { content: unknown }).content).toEqual({ media: { id: "urn:li:video:9", title: "talk" } })
  })

  it("tells the worker what kind of failure it was", async () => {
    stubFetch([["/rest/posts", json({ message: "Empty or missing OAuth2 access token", status: 401 }, { status: 401 })]])
    await expect(linkedinAdapter.publish(job({ account }))).rejects.toThrow(ReauthError)
    vi.unstubAllGlobals()
    stubFetch([["/rest/posts", json({ code: "TOO_MANY_REQUESTS" }, { status: 429 })]])
    await expect(linkedinAdapter.publish(job({ account }))).rejects.toThrow(RetryableError)
    vi.unstubAllGlobals()
    stubFetch([["/rest/posts", json({ message: "Content is a duplicate of urn:li:share:1" }, { status: 422 })]])
    await expect(linkedinAdapter.publish(job({ account }))).rejects.toThrow(/same as one you posted recently/)
    vi.unstubAllGlobals()
    stubFetch([["/rest/posts", json({ message: "boom" }, { status: 500 })]])
    await expect(linkedinAdapter.publish(job({ account }))).rejects.toThrow(UnknownOutcomeError)
  })

  it("takes text alone, up to twenty images, or one MP4", () => {
    const codes = (over: object) => linkedinRules.validate({ body: "Hi", media: [], options: {}, ...over }).map((issue) => issue.code)
    expect(codes({})).toEqual([])
    expect(codes({ body: "x".repeat(3001) })).toContain("too_long")
    expect(codes({ media: [{ kind: "video", mime: "video/quicktime", bytes: 10, width: 1, height: 1, durationMs: 5000 }] })).toContain(
      "video_type",
    )
    expect(codes({ media: [{ kind: "video", mime: "video/mp4", bytes: 10, width: 1, height: 1, durationMs: 1000 }] })).toContain(
      "video_short",
    )
  })
})
