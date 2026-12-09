import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { youtubeAdapter } from "@/lib/publish/networks/youtube/adapter"
import { youtubeRules } from "@/lib/publish/networks/youtube/rules"
import { ConnectError, FatalError, ReauthError } from "@/lib/publish/types"
import { job, json, memoryMedia, stubFetch } from "@/tests/http"

beforeEach(() => {
  process.env.GOOGLE_CLIENT_ID = "client-id"
  process.env.GOOGLE_CLIENT_SECRET = "client-secret"
})
afterEach(() => vi.unstubAllGlobals())

const oauth = () => {
  if (youtubeAdapter.connect.kind !== "oauth") throw new Error("expected oauth")
  return youtubeAdapter.connect
}
const MIB = 1024 * 1024
const session = "https://upload.example/session-1"

describe("connecting a YouTube channel", () => {
  it("is only offered where the Google keys are set", () => {
    expect(youtubeAdapter.isConfigured()).toBe(true)
    delete process.env.GOOGLE_CLIENT_SECRET
    expect(youtubeAdapter.isConfigured()).toBe(false)
  })

  it("asks Google for upload access that outlives the visit", () => {
    const url = new URL(oauth().authorizeUrl({ state: "s", codeChallenge: "c", redirectUri: "https://studio.example/api/connect/youtube/callback" }))
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth")
    expect(url.searchParams.get("scope")).toContain("youtube.upload")
    expect(url.searchParams.get("access_type")).toBe("offline")
    expect(url.searchParams.get("code_challenge_method")).toBe("S256")
  })

  it("returns the account's channel with its tokens", async () => {
    const seen = stubFetch([
      ["oauth2.googleapis.com/token", json({ access_token: "a", refresh_token: "r", expires_in: 3600, scope: "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly" })],
      ["channels", json({ items: [{ id: "UC123", snippet: { title: "Dharma Talks", customUrl: "@dharmatalks" } }] })],
    ])
    const [channel] = await oauth().exchange({ code: "code", codeVerifier: "verifier", redirectUri: "https://studio.example/cb" })
    expect(String(seen[0].body)).toContain("code_verifier=verifier")
    expect(channel).toMatchObject({ externalId: "UC123", displayName: "Dharma Talks", handle: "dharmatalks" })
    expect(channel.tokens.refreshToken).toBe("r")
  })

  it("refuses a sign-in without ongoing access, and an account with no channel", async () => {
    stubFetch([["token", json({ access_token: "a", expires_in: 3600 })]])
    await expect(oauth().exchange({ code: "c", codeVerifier: "v", redirectUri: "r" })).rejects.toThrow(ConnectError)
    vi.unstubAllGlobals()
    stubFetch([
      ["token", json({ access_token: "a", refresh_token: "r", expires_in: 3600 })],
      ["channels", json({ items: [] })],
    ])
    await expect(oauth().exchange({ code: "c", codeVerifier: "v", redirectUri: "r" })).rejects.toThrow(/no YouTube channel/)
  })

  it("renews the access token, and gives up when Google has withdrawn the grant", async () => {
    stubFetch([["token", json({ access_token: "new", expires_in: 3600 })]])
    expect(await youtubeAdapter.refresh!({ refreshToken: "r", meta: {} })).toMatchObject({ accessToken: "new", refreshToken: null })
    vi.unstubAllGlobals()
    stubFetch([["token", json({ error: "invalid_grant" }, { status: 400 })]])
    await expect(youtubeAdapter.refresh!({ refreshToken: "r", meta: {} })).rejects.toThrow(ReauthError)
  })
})

describe("uploading to YouTube", () => {
  const video = (bytes: number) => memoryMedia(new Uint8Array(bytes), { kind: "video", mime: "video/mp4", filename: "talk.mp4" })
  const upload = (bytes: number) => job({ body: "About the talk", options: { title: "A talk", privacy: "unlisted" }, media: [video(bytes)] })

  it("first opens a session, saying what is coming, and uploads nothing yet", async () => {
    const seen = stubFetch([["uploadType=resumable", new Response(null, { status: 200, headers: { Location: session } })]])
    const result = await youtubeAdapter.publish(upload(1000))
    expect(result).toEqual({ status: "processing", handle: { uploadUrl: session, total: 1000 }, checkAfterMs: 0 })
    expect(seen[0].headers.get("x-upload-content-length")).toBe("1000")
    expect(seen[0].body).toEqual({
      snippet: { title: "A talk", description: "About the talk", categoryId: "22" },
      status: { privacyStatus: "unlisted", selfDeclaredMadeForKids: false },
    })
  })

  it("sends the file in pieces and reports the finished video", async () => {
    const total = 20 * MIB
    let received = 0
    const seen = stubFetch([
      [
        "PUT " + session,
        (request) => {
          const range = request.headers.get("content-range")!
          if (range.startsWith("bytes */")) return new Response(null, { status: 308, headers: received ? { Range: `bytes=0-${received - 1}` } : {} })
          received = Number(/-(\d+)\//.exec(range)![1]) + 1
          return received === total ? json({ id: "vid123" }, { status: 201 }) : new Response(null, { status: 308, headers: { Range: `bytes=0-${received - 1}` } })
        },
      ],
    ])
    const beats = vi.fn(async () => {})
    const result = await youtubeAdapter.checkStatus({ ...upload(total), heartbeat: beats }, { uploadUrl: session, total })
    expect(result).toEqual({ status: "published", externalPostId: "vid123", externalUrl: "https://www.youtube.com/watch?v=vid123" })
    expect(seen.map((request) => request.headers.get("content-range"))).toEqual([
      `bytes */${total}`,
      `bytes 0-${16 * MIB - 1}/${total}`,
      `bytes ${16 * MIB}-${total - 1}/${total}`,
    ])
    expect(beats).toHaveBeenCalledTimes(1)
  })

  it("carries on from where an interrupted upload stopped", async () => {
    const total = 20 * MIB
    const seen = stubFetch([
      [
        "PUT " + session,
        (request) =>
          request.headers.get("content-range")!.startsWith("bytes */")
            ? new Response(null, { status: 308, headers: { Range: `bytes=0-${16 * MIB - 1}` } })
            : json({ id: "vid123" }),
      ],
    ])
    await youtubeAdapter.checkStatus(upload(total), { uploadUrl: session, total })
    expect(seen[1].headers.get("content-range")).toBe(`bytes ${16 * MIB}-${total - 1}/${total}`)
  })

  it("makes no second video when the upload had in fact finished", async () => {
    const seen = stubFetch([["PUT " + session, json({ id: "vid123" })]])
    expect(await youtubeAdapter.checkStatus(upload(1000), { uploadUrl: session, total: 1000 })).toMatchObject({ status: "published", externalPostId: "vid123" })
    expect(seen).toHaveLength(1)
  })

  it("explains the daily allowance running out, and a session YouTube has closed", async () => {
    stubFetch([["uploadType=resumable", json({ error: { message: "quota", errors: [{ reason: "quotaExceeded" }] } }, { status: 403 })]])
    await expect(youtubeAdapter.publish(upload(1000))).rejects.toThrow(/today's YouTube upload allowance/)
    vi.unstubAllGlobals()
    stubFetch([["PUT " + session, new Response(null, { status: 404 })]])
    await expect(youtubeAdapter.checkStatus(upload(1000), { uploadUrl: session, total: 1000 })).rejects.toThrow(FatalError)
  })
})

describe("what YouTube accepts", () => {
  const draft = (over: object) => ({ body: "", media: [{ kind: "video" as const, mime: "video/mp4", bytes: 1000, width: 1, height: 1, durationMs: 1 }], options: { title: "A talk" }, ...over })
  const errors = (over: object) => youtubeRules.validate(draft(over)).map((issue) => issue.code)

  it("needs a video and a title, and takes no images or angle brackets", () => {
    expect(errors({})).toEqual([])
    expect(errors({ media: [] })).toContain("media_required")
    expect(errors({ options: {} })).toContain("option_title")
    expect(errors({ options: { title: "x".repeat(101) } })).toContain("option_title_long")
    expect(errors({ options: { title: "a <b>" } })).toContain("title_brackets")
    expect(errors({ media: [{ kind: "image", mime: "image/png", bytes: 1, width: 1, height: 1, durationMs: null }] })).toContain("no_images")
  })
})

describe("disconnecting a YouTube channel", () => {
  it("revokes the grant at Google, by the refresh token when there is one", async () => {
    const seen = stubFetch([["POST https://oauth2.googleapis.com/revoke", new Response(null, { status: 200 })]])
    await youtubeAdapter.revoke?.({ accessToken: "a", refreshToken: "r" })
    await youtubeAdapter.revoke?.({ accessToken: "a", refreshToken: null })
    expect(seen.map((request) => String(request.body))).toEqual(["token=r", "token=a"])
    expect(seen[0].headers.get("content-type")).toBe("application/x-www-form-urlencoded")
  })

  it("is content when Google had already forgotten the token, and asks nothing when there is none", async () => {
    const seen = stubFetch([["oauth2.googleapis.com/revoke", json({ error: "invalid_token" }, { status: 400 })]])
    await expect(youtubeAdapter.revoke?.({ accessToken: null, refreshToken: "r" })).resolves.toBeUndefined()
    await youtubeAdapter.revoke?.({ accessToken: null, refreshToken: null })
    expect(seen).toHaveLength(1)
  })

  it("says so when Google does not confirm", async () => {
    stubFetch([["oauth2.googleapis.com/revoke", new Response(null, { status: 503 })]])
    await expect(youtubeAdapter.revoke?.({ accessToken: "a", refreshToken: "r" })).rejects.toThrow(/did not confirm/)
  })
})
