import "server-only"

import { detectFacets, mentionedHandles } from "@/lib/publish/networks/bluesky/richtext"
import {
  ConnectError,
  FatalError,
  ReauthError,
  RetryableError,
  UnknownOutcomeError,
  type ConnectedAccount,
  type JobMedia,
  type NetworkAdapter,
  type PublishJob,
  type PublishResult,
  type TokenSet,
} from "@/lib/publish/types"

/* Bluesky over its HTTP API (XRPC), with no SDK. An account signs in at
   the entryway with a handle and an app password; the answer says which
   server (PDS) holds the account, and everything after goes there. Video
   takes a detour through Bluesky's video service, which processes the file
   before the post is made. */

const ENTRYWAY = "https://bsky.social"
const VIDEO_SERVICE = "https://video.bsky.app"
const VIDEO_SERVICE_DID = "did:web:video.bsky.app"
const PUBLIC_API = "https://public.api.bsky.app"

type Call = {
  token?: string
  query?: Record<string, string>
  json?: unknown
  /** A request that changes something yet sends nothing (renewing the
      sign-in). Bluesky refuses a body, even an empty `{}`, where it expects none. */
  post?: boolean
  /** A raw body with its type and length, for uploads. */
  upload?: { body: BodyInit; type: string; length: number }
  /** Statuses to hand back as an answer instead of raising (a 409 that carries the job). */
  accept?: number[]
  /** True for the one request that creates the post: if it breaks off,
      nobody knows whether the post exists. Every other request is safe to
      make again. */
  createsPost?: boolean
}

type XrpcError = { error?: string; message?: string }

async function xrpc<T>(base: string, method: string, call: Call = {}): Promise<T> {
  const url = new URL(`/xrpc/${method}`, base)
  for (const [key, value] of Object.entries(call.query ?? {})) url.searchParams.set(key, value)
  const headers: Record<string, string> = {}
  if (call.token) headers.Authorization = `Bearer ${call.token}`
  if (call.json !== undefined) headers["Content-Type"] = "application/json"
  if (call.upload) {
    headers["Content-Type"] = call.upload.type
    headers["Content-Length"] = String(call.upload.length)
  }

  let response: Response
  try {
    response = await fetch(url, {
      method: call.json !== undefined || call.upload || call.post ? "POST" : "GET",
      headers,
      body: call.upload ? call.upload.body : call.json !== undefined ? JSON.stringify(call.json) : undefined,
      // Needed to send a stream as a body.
      ...(call.upload ? { duplex: "half" } : {}),
      signal: AbortSignal.timeout(call.upload ? 20 * 60_000 : 30_000),
    } as RequestInit)
  } catch (cause) {
    const message = `Could not reach Bluesky (${cause instanceof Error ? cause.message : String(cause)}).`
    throw call.createsPost ? new UnknownOutcomeError(message) : new RetryableError(message, { code: "network" })
  }

  if (response.ok || call.accept?.includes(response.status)) return (await response.json()) as T

  const detail = (await response.json().catch(() => ({}))) as XrpcError
  const said = detail.message || detail.error || `HTTP ${response.status}`
  // The video service is not the account's server: when it says no, that is
  // about the video or the account's standing, never the sign-in.
  if (base === VIDEO_SERVICE && response.status >= 400 && response.status < 500 && response.status !== 429) throw videoRefusal(said)
  if (detail.error === "ExpiredToken") throw new RetryableError("Bluesky sign-in had expired.", { code: "token_expired", retryAfterMs: 0 })
  if (
    detail.error === "InvalidToken" ||
    detail.error === "AccountTakedown" ||
    detail.error === "AccountDeactivated" ||
    response.status === 401
  ) {
    throw new ReauthError(`Bluesky no longer accepts this account's sign-in (${said}).`)
  }
  if (response.status === 429) {
    const reset = Number(response.headers.get("ratelimit-reset"))
    const wait = Number.isFinite(reset) && reset > 0 ? Math.max(0, reset * 1000 - Date.now()) : undefined
    throw new RetryableError("Bluesky is limiting how fast this account can post.", { code: "rate_limited", retryAfterMs: wait })
  }
  if (response.status === 502 || response.status === 503 || response.status === 504) {
    throw new RetryableError(`Bluesky is not answering just now (${response.status}).`, { code: "unavailable" })
  }
  if (response.status >= 500 && call.createsPost) throw new UnknownOutcomeError(`Bluesky failed while taking the post (${said}).`)
  if (response.status >= 500) throw new RetryableError(`Bluesky had an error (${said}).`, { code: "server_error" })
  throw new FatalError(`Bluesky refused: ${said}`, { code: detail.error ?? "rejected" })
}

/* Why Bluesky's video service turns an account away, in the words it uses
   (the list Bluesky's own app reads), and what the creator is told instead:
   the reason, and what to do about it. */
const VIDEO_REFUSALS: { says: RegExp; code: string; message: string }[] = [
  {
    says: /confirm your email/i,
    code: "email_unconfirmed",
    message:
      "Bluesky only takes video from accounts with a confirmed email address. Confirm yours in Bluesky (Settings, then Account), then try this post again.",
  },
  {
    says: /not old enough/i,
    code: "account_too_new",
    message: "Bluesky does not take video from an account this new. Try this post again in a few days.",
  },
  {
    says: /daily upload (bytes|videos) limit/i,
    code: "video_daily_limit",
    message: "This account has reached Bluesky's daily limit for video. Try this post again tomorrow.",
  },
  {
    says: /disabled at the moment/i,
    code: "video_disabled",
    message: "Bluesky is not taking video from this account at the moment. Try this post again later.",
  },
  { says: /not allowed to upload/i, code: "video_not_allowed", message: "Bluesky does not allow this account to post video." },
  { says: /larger than the maximum/i, code: "video_size", message: "Bluesky allows video up to 300 MB; this one is larger." },
]

function videoRefusal(said: string): FatalError | RetryableError {
  // The one answer that is about the service's own trouble, not the account.
  if (/upload stats/i.test(said))
    return new RetryableError("Bluesky could not tell whether this account may post video.", { code: "video_limits" })
  const known = VIDEO_REFUSALS.find((refusal) => refusal.says.test(said))
  return known
    ? new FatalError(known.message, { code: known.code })
    : new FatalError(`Bluesky would not take the video: ${said}`, { code: "video_refused" })
}

/** When a token says it stops working, read from the token itself. */
function expiryOf(jwt: string): Date | null {
  try {
    const payload = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString("utf8")) as { exp?: number }
    return typeof payload.exp === "number" ? new Date(payload.exp * 1000) : null
  } catch {
    return null
  }
}

type Session = {
  did: string
  handle: string
  accessJwt: string
  refreshJwt: string
  didDoc?: { service?: { id: string; serviceEndpoint: string }[] }
}

const tokensOf = (session: Session): TokenSet => ({
  accessToken: session.accessJwt,
  refreshToken: session.refreshJwt,
  accessTokenExpiresAt: expiryOf(session.accessJwt),
  refreshTokenExpiresAt: expiryOf(session.refreshJwt),
})

const APP_PASSWORD = /^[a-z0-9]{4}(-[a-z0-9]{4}){3}$/

async function connect(values: Record<string, string>): Promise<ConnectedAccount> {
  let identifier = (values.handle ?? "").trim().replace(/^@/, "").toLowerCase()
  const password = (values.appPassword ?? "").trim()
  if (!identifier) throw new ConnectError("Enter your Bluesky handle.")
  if (!identifier.includes(".")) identifier += ".bsky.social"
  // The studio should never hold an account's main password.
  if (!APP_PASSWORD.test(password)) {
    throw new ConnectError(
      "That is not an app password. Create one in Bluesky's settings (it looks like xxxx-xxxx-xxxx-xxxx) and paste it here; do not use your main password.",
    )
  }

  let session: Session
  try {
    session = await xrpc<Session>(ENTRYWAY, "com.atproto.server.createSession", { json: { identifier, password } })
  } catch (error) {
    if (error instanceof ReauthError || error instanceof FatalError) {
      throw new ConnectError("Bluesky did not accept that handle and app password. Check both and try again.")
    }
    if (error instanceof RetryableError) throw new ConnectError(`${error.message} Try again in a moment.`)
    throw error
  }

  const pds = session.didDoc?.service?.find((service) => service.id === "#atproto_pds")?.serviceEndpoint ?? ENTRYWAY
  // The name and picture are a nicety; connecting must not fail for want of them.
  const profile = await xrpc<{ displayName?: string; avatar?: string }>(PUBLIC_API, "app.bsky.actor.getProfile", {
    query: { actor: session.did },
  }).catch(() => ({ displayName: undefined, avatar: undefined }))

  return {
    externalId: session.did,
    handle: session.handle,
    displayName: profile.displayName?.trim() || session.handle,
    avatarUrl: profile.avatar ?? null,
    profileUrl: `https://bsky.app/profile/${session.handle}`,
    meta: { pds },
    tokens: tokensOf(session),
  }
}

const pdsOf = (meta: Record<string, unknown>) => (typeof meta.pds === "string" ? meta.pds : ENTRYWAY)

type Blob = { $type: "blob"; ref: { $link: string }; mimeType: string; size: number }
type JobStatus = { jobId: string; state: string; blob?: Blob; error?: string; message?: string }

const aspectRatio = (media: JobMedia) => (media.width && media.height ? { aspectRatio: { width: media.width, height: media.height } } : {})

function need(token: string | null): string {
  if (!token) throw new ReauthError("This Bluesky account has no sign-in stored.")
  return token
}

async function createPost(job: PublishJob, embed?: Record<string, unknown>): Promise<PublishResult> {
  const pds = pdsOf(job.account.meta)
  const token = need(job.account.accessToken)

  // Mentions need the mentioned account's id; one that cannot be found stays plain text.
  const dids: Record<string, string> = {}
  for (const handle of new Set(mentionedHandles(job.body))) {
    const found = await xrpc<{ did: string }>(PUBLIC_API, "com.atproto.identity.resolveHandle", { query: { handle } }).catch(() => null)
    if (found) dids[handle] = found.did
  }
  const facets = detectFacets(job.body, dids)

  const created = await xrpc<{ uri: string }>(pds, "com.atproto.repo.createRecord", {
    token,
    createsPost: true,
    json: {
      repo: job.account.externalId,
      collection: "app.bsky.feed.post",
      record: {
        $type: "app.bsky.feed.post",
        text: job.body,
        createdAt: new Date().toISOString(),
        ...(facets.length > 0 ? { facets } : {}),
        ...(embed ? { embed } : {}),
      },
    },
  })
  const rkey = created.uri.split("/").pop()
  return {
    status: "published",
    externalPostId: created.uri,
    externalUrl: `https://bsky.app/profile/${job.account.handle ?? job.account.externalId}/post/${rkey}`,
  }
}

/** A short-lived token that lets a service do one named thing for the account. */
async function serviceToken(pds: string, token: string, query: { aud: string; lxm: string; exp?: string }) {
  const service = await xrpc<{ token: string }>(pds, "com.atproto.server.getServiceAuth", { token, query })
  return service.token
}

/* Asks the video service whether it will take a video from this account,
   before the file is sent: an account with an unconfirmed email, or one
   that has used up its day's allowance, is told so in a second instead of
   after the whole upload. Bluesky's own app asks the same question first. */
async function assertMayPostVideo(pds: string, token: string) {
  let limits: { canUpload?: boolean; message?: string; error?: string }
  try {
    const service = await serviceToken(pds, token, { aud: VIDEO_SERVICE_DID, lxm: "app.bsky.video.getUploadLimits" })
    limits = await xrpc(VIDEO_SERVICE, "app.bsky.video.getUploadLimits", { token: service })
  } catch (error) {
    // The question itself was turned down for a reason we do not know: the
    // upload gets to speak for itself rather than be stopped by the asking.
    if (error instanceof FatalError && !VIDEO_REFUSALS.some((refusal) => refusal.code === error.code)) return
    throw error
  }
  if (limits.canUpload === false) throw videoRefusal(limits.message || limits.error || "no reason given")
}

async function publish(job: PublishJob): Promise<PublishResult> {
  const pds = pdsOf(job.account.meta)
  const token = need(job.account.accessToken)
  const video = job.media.find((item) => item.kind === "video")

  if (video) {
    await assertMayPostVideo(pds, token)
    // The video service uploads the processed file to the account's server
    // for us, so it needs a short-lived token that lets it do just that.
    const service = await serviceToken(pds, token, {
      aud: `did:web:${new URL(pds).host}`,
      lxm: "com.atproto.repo.uploadBlob",
      exp: String(Math.floor(Date.now() / 1000) + 30 * 60),
    })
    const answer = await xrpc<{ jobStatus?: JobStatus } & Partial<JobStatus>>(VIDEO_SERVICE, "app.bsky.video.uploadVideo", {
      token: service,
      query: { did: job.account.externalId, name: video.filename },
      upload: { body: await video.stream(), type: "video/mp4", length: video.bytes },
      // A file the service has seen before is answered with 409 and the job it already ran.
      accept: [409],
    })
    const status = answer.jobStatus ?? (answer as Partial<JobStatus>)
    if (status.blob) return createPost(job, videoEmbed(status.blob, video))
    if (!status.jobId) throw new RetryableError("Bluesky's video service did not say how the upload went.", { code: "video_upload" })
    return { status: "processing", handle: { jobId: status.jobId }, checkAfterMs: 5_000 }
  }

  const images = job.media.filter((item) => item.kind === "image")
  if (images.length === 0) return createPost(job)

  const uploaded = []
  for (const image of images) {
    const bytes = await image.read()
    const { blob } = await xrpc<{ blob: Blob }>(pds, "com.atproto.repo.uploadBlob", {
      token,
      upload: { body: bytes as BodyInit, type: image.mime, length: bytes.byteLength },
    })
    uploaded.push({ image: blob, alt: image.altText ?? "", ...aspectRatio(image) })
    await job.heartbeat()
  }
  return createPost(job, { $type: "app.bsky.embed.images", images: uploaded })
}

const videoEmbed = (blob: Blob, video: JobMedia) => ({
  $type: "app.bsky.embed.video",
  video: blob,
  ...(video.altText ? { alt: video.altText } : {}),
  ...aspectRatio(video),
})

/** The video is with the video service: ask whether it has finished, and
    make the post once it has. */
async function checkStatus(job: PublishJob, handle: unknown): Promise<PublishResult> {
  const jobId = (handle as { jobId?: string } | null)?.jobId
  const video = job.media.find((item) => item.kind === "video")
  if (!jobId || !video) throw new FatalError("The video this post was waiting for is no longer there.", { code: "missing" })

  const { jobStatus } = await xrpc<{ jobStatus: JobStatus }>(VIDEO_SERVICE, "app.bsky.video.getJobStatus", { query: { jobId } })
  if (jobStatus.blob) return createPost(job, videoEmbed(jobStatus.blob, video))
  if (jobStatus.state === "JOB_STATE_FAILED") {
    throw new FatalError(`Bluesky could not process the video: ${jobStatus.message || jobStatus.error || "no reason given"}.`, {
      code: "video_failed",
    })
  }
  return { status: "processing", handle: { jobId }, checkAfterMs: 5_000 }
}

export const blueskyAdapter: NetworkAdapter = {
  id: "bluesky",
  isConfigured: () => true,
  connect: { kind: "credentials", connect },
  async refresh({ refreshToken, meta }) {
    try {
      return tokensOf(await xrpc<Session>(pdsOf(meta), "com.atproto.server.refreshSession", { token: refreshToken, post: true }))
    } catch (error) {
      // An expired refresh token is the end of the line: only the creator can sign in again.
      if (error instanceof RetryableError && error.code === "token_expired")
        throw new ReauthError("Bluesky's sign-in for this account has run out.")
      throw error
    }
  },
  publish,
  checkStatus,
}
