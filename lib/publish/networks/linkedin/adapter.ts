import "server-only"

import { toLittleText } from "@/lib/publish/networks/linkedin/little-text"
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

/* LinkedIn's versioned REST API, with no SDK. A member signs in with
   OpenID Connect and allows `w_member_social`, which lets the studio write
   posts as them and nothing else: it cannot read their posts back, or even
   ask how an uploaded image is getting on. So files are uploaded and the
   post is made straight after, without waiting to be told they are ready.

   Images are one PUT each. A video is sent in the parts LinkedIn lays out,
   each part's receipt (its ETag) collected, and the set handed back to
   finish the upload. Opening the video upload returns "processing" with
   LinkedIn's instructions as the handle, so an upload interrupted by a
   restart is sent again from the start rather than left in doubt. */

const AUTHORIZE = "https://www.linkedin.com/oauth/v2/authorization"
const TOKEN = "https://www.linkedin.com/oauth/v2/accessToken"
const USERINFO = "https://api.linkedin.com/v2/userinfo"
const REST = "https://api.linkedin.com/rest"
const SCOPES = ["openid", "profile", "w_member_social"]

const clientId = () => process.env.LINKEDIN_CLIENT_ID ?? ""
const clientSecret = () => process.env.LINKEDIN_CLIENT_SECRET ?? ""
/** LinkedIn retires each monthly version after about a year; this moves it on without a code change. */
const apiVersion = () => process.env.LINKEDIN_API_VERSION || "202611"

type RestError = { message?: string; code?: string; status?: number }

type Call = {
  method?: "GET" | "POST"
  json?: unknown
  /** True for the request that makes the post (see lib/publish/types.ts). */
  createsPost?: boolean
}

async function rest(path: string, token: string, call: Call = {}): Promise<Response> {
  let response: Response
  try {
    response = await fetch(`${REST}${path}`, {
      method: call.method ?? (call.json === undefined ? "GET" : "POST"),
      headers: {
        Authorization: `Bearer ${token}`,
        "Linkedin-Version": apiVersion(),
        "X-Restli-Protocol-Version": "2.0.0",
        ...(call.json === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: call.json === undefined ? undefined : JSON.stringify(call.json),
      signal: AbortSignal.timeout(60_000),
    })
  } catch (cause) {
    const message = `Could not reach LinkedIn (${cause instanceof Error ? cause.message : String(cause)}).`
    throw call.createsPost ? new UnknownOutcomeError(message) : new RetryableError(message, { code: "network" })
  }
  if (response.ok) return response

  const body = (await response.json().catch(() => ({}))) as RestError
  const said = body.message || body.code || `HTTP ${response.status}`
  if (response.status === 401) throw new ReauthError(`LinkedIn no longer accepts this account's sign-in (${said}).`)
  if (response.status === 429)
    throw new RetryableError("LinkedIn is limiting how fast this account can post.", { code: "rate_limited", retryAfterMs: 15 * 60_000 })
  if (response.status === 403) {
    throw new FatalError(`LinkedIn says the studio is not allowed to do this for the account (${said}). Connect the account again.`, {
      code: "permission",
    })
  }
  if (response.status === 422 && /duplicate/i.test(said)) {
    throw new FatalError("LinkedIn refused this post because it is the same as one you posted recently.", { code: "duplicate" })
  }
  if (response.status >= 500 || response.status === 409) {
    if (call.createsPost) throw new UnknownOutcomeError(`LinkedIn failed while taking the post (${said}).`)
    throw new RetryableError(`LinkedIn had an error (${said}).`, { code: "server_error" })
  }
  throw new FatalError(`LinkedIn refused: ${said}`, { code: body.code ?? "rejected" })
}

type TokenAnswer = { access_token: string; expires_in: number; refresh_token?: string; refresh_token_expires_in?: number; scope?: string }

async function tokenRequest(form: Record<string, string>): Promise<TokenSet> {
  let response: Response
  try {
    response = await fetch(TOKEN, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: clientId(), client_secret: clientSecret(), ...form }),
      signal: AbortSignal.timeout(30_000),
    })
  } catch (cause) {
    throw new RetryableError(`Could not reach LinkedIn (${cause instanceof Error ? cause.message : String(cause)}).`, { code: "network" })
  }
  const answer = (await response.json().catch(() => ({}))) as TokenAnswer & { error?: string; error_description?: string }
  if (!response.ok) {
    if (response.status >= 500) throw new RetryableError("LinkedIn's sign-in service had an error.", { code: "server_error" })
    // An invalid, expired or revoked grant or refresh token.
    throw new ReauthError(`LinkedIn did not accept the sign-in (${answer.error_description ?? answer.error ?? response.status}).`)
  }
  const at = (seconds: number | undefined) => (seconds ? new Date(Date.now() + seconds * 1000) : null)
  return {
    accessToken: answer.access_token,
    // Only some LinkedIn apps are given one; without it the member signs in again when the token runs out.
    refreshToken: answer.refresh_token ?? null,
    accessTokenExpiresAt: at(answer.expires_in),
    refreshTokenExpiresAt: at(answer.refresh_token_expires_in),
    scopes: answer.scope?.split(/[ ,]/).filter(Boolean),
  }
}

async function exchange({ code, redirectUri }: { code: string; redirectUri: string }): Promise<ConnectedAccount[]> {
  const tokens = await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri }).catch((error) => {
    throw error instanceof ReauthError ? new ConnectError("LinkedIn did not complete the sign-in. Try connecting again.") : error
  })
  if (tokens.scopes && !tokens.scopes.includes("w_member_social")) {
    throw new ConnectError("The studio needs permission to post for you. Connect again and allow it.", "permission_missing")
  }
  const response = await fetch(USERINFO, {
    headers: { Authorization: `Bearer ${tokens.accessToken}` },
    signal: AbortSignal.timeout(30_000),
  }).catch(() => null)
  const me = response?.ok ? ((await response.json()) as { sub?: string; name?: string; picture?: string }) : null
  if (!me?.sub) throw new ConnectError("LinkedIn did not say whose account this is. Try connecting again.")
  return [
    {
      externalId: me.sub,
      handle: null,
      displayName: me.name?.trim() || "LinkedIn member",
      avatarUrl: me.picture ?? null,
      profileUrl: null,
      meta: {},
      tokens,
    },
  ]
}

function need(token: string | null): string {
  if (!token) throw new ReauthError("This LinkedIn account has no sign-in stored.")
  return token
}

const authorOf = (job: PublishJob) => `urn:li:person:${job.account.externalId}`

/** Sends bytes to an address LinkedIn handed out. Safe to repeat. */
async function upload(url: string, bytes: Uint8Array, headers: Record<string, string>) {
  let response: Response
  try {
    response = await fetch(url, { method: "PUT", headers, body: bytes as BodyInit, signal: AbortSignal.timeout(10 * 60_000) })
  } catch (cause) {
    throw new RetryableError(`Could not send the file to LinkedIn (${cause instanceof Error ? cause.message : String(cause)}).`, {
      code: "network",
    })
  }
  if (!response.ok) {
    if (response.status >= 500 || response.status === 429)
      throw new RetryableError(`LinkedIn did not take the file (${response.status}).`, { code: "upload" })
    throw new FatalError(`LinkedIn refused the file (${response.status}).`, { code: "upload_rejected" })
  }
  return response
}

async function uploadImage(job: PublishJob, token: string, image: JobMedia) {
  const response = await rest("/images?action=initializeUpload", token, { json: { initializeUploadRequest: { owner: authorOf(job) } } })
  const { value } = (await response.json()) as { value: { uploadUrl: string; image: string } }
  await upload(value.uploadUrl, await image.read(), { Authorization: `Bearer ${token}`, "Content-Type": image.mime })
  return value.image
}

async function createPost(job: PublishJob, token: string, content?: Record<string, unknown>): Promise<PublishResult> {
  const response = await rest("/posts", token, {
    createsPost: true,
    json: {
      author: authorOf(job),
      commentary: toLittleText(job.body),
      visibility: "PUBLIC",
      distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] },
      ...(content ? { content } : {}),
      lifecycleState: "PUBLISHED",
      isReshareDisabledByAuthor: false,
    },
  })
  // The new post's id comes back in a header, not a body.
  const urn = response.headers.get("x-restli-id")
  if (!urn) throw new UnknownOutcomeError("LinkedIn accepted the post but did not say which one it was.")
  return { status: "published", externalPostId: urn, externalUrl: `https://www.linkedin.com/feed/update/${urn}/` }
}

type VideoUpload = { video: string; uploadToken: string; parts: { firstByte: number; lastByte: number; uploadUrl: string }[] }

async function publish(job: PublishJob): Promise<PublishResult> {
  const token = need(job.account.accessToken)
  const video = job.media.find((item) => item.kind === "video")

  if (video) {
    const response = await rest("/videos?action=initializeUpload", token, {
      json: {
        initializeUploadRequest: { owner: authorOf(job), fileSizeBytes: video.bytes, uploadCaptions: false, uploadThumbnail: false },
      },
    })
    const { value } = (await response.json()) as { value: { video: string; uploadToken: string; uploadInstructions: VideoUpload["parts"] } }
    const handle: VideoUpload = { video: value.video, uploadToken: value.uploadToken ?? "", parts: value.uploadInstructions }
    return { status: "processing", handle, checkAfterMs: 0 }
  }

  const images = job.media.filter((item) => item.kind === "image")
  if (images.length === 0) return createPost(job, token)

  const urns: { id: string; altText?: string }[] = []
  for (const image of images) {
    urns.push({ id: await uploadImage(job, token, image), ...(image.altText ? { altText: image.altText } : {}) })
    await job.heartbeat()
  }
  return createPost(job, token, urns.length === 1 ? { media: urns[0] } : { multiImage: { images: urns } })
}

/** The video upload was opened: send every part, close the upload, make the post. */
async function checkStatus(job: PublishJob, handle: unknown): Promise<PublishResult> {
  const token = need(job.account.accessToken)
  const plan = handle as VideoUpload | null
  const video = job.media.find((item) => item.kind === "video")
  if (!plan?.video || !Array.isArray(plan.parts) || !video)
    throw new FatalError("The video this post was uploading is no longer there.", { code: "missing" })

  const etags: string[] = []
  for (const part of plan.parts) {
    const bytes = await video.read({ start: part.firstByte, end: part.lastByte })
    // LinkedIn's own address for the part: no sign-in is sent with it.
    const response = await upload(part.uploadUrl, bytes, { "Content-Type": "application/octet-stream" })
    const etag = response.headers.get("etag")
    if (!etag) throw new RetryableError("LinkedIn did not confirm a part of the video.", { code: "upload" })
    etags.push(etag.replaceAll('"', ""))
    await job.heartbeat()
  }
  await rest("/videos?action=finalizeUpload", token, {
    json: { finalizeUploadRequest: { video: plan.video, uploadToken: plan.uploadToken, uploadedPartIds: etags } },
  })
  return createPost(job, token, { media: { id: plan.video, title: video.filename.replace(/\.[^.]+$/, "") } })
}

export const linkedinAdapter: NetworkAdapter = {
  id: "linkedin",
  isConfigured: () => !!(clientId() && clientSecret()),
  connect: {
    kind: "oauth",
    // LinkedIn documents no PKCE for a web app with a secret; the state alone ties the round trip together.
    authorizeUrl({ state, redirectUri }) {
      const url = new URL(AUTHORIZE)
      url.search = new URLSearchParams({
        response_type: "code",
        client_id: clientId(),
        redirect_uri: redirectUri,
        scope: SCOPES.join(" "),
        state,
      }).toString()
      return url.toString()
    },
    exchange,
  },
  // Where LinkedIn does give a refresh token, use it well before the 60 days are up.
  refreshAheadMs: 7 * 24 * 60 * 60_000,
  refresh: ({ refreshToken }) => tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken }),
  publish,
  checkStatus,
}
