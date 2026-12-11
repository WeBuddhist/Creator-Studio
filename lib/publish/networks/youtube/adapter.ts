import "server-only"

import {
  ConnectError,
  FatalError,
  ReauthError,
  RetryableError,
  type AccountCheck,
  type ConnectedAccount,
  type NetworkAdapter,
  type PublishJob,
  type PublishResult,
  type TokenSet,
} from "@/lib/publish/types"

/* YouTube through Google's OAuth and the YouTube Data API, with no SDK.

   An upload is "resumable": first YouTube is told what is coming and
   answers with a session address; then the file is sent to that address
   in pieces, read from the studio's bucket one piece at a time. The
   session remembers how much it has, so an upload interrupted by a
   restart carries on where it stopped, and one that had in fact finished
   answers with the finished video instead of making a second. That is why
   the first step returns "processing" with the session as the handle and
   the sending happens in checkStatus. */

const AUTHORIZE = "https://accounts.google.com/o/oauth2/v2/auth"
const TOKEN = "https://oauth2.googleapis.com/token"
const REVOKE = "https://oauth2.googleapis.com/revoke"
const API = "https://www.googleapis.com/youtube/v3"
const UPLOAD = "https://www.googleapis.com/upload/youtube/v3/videos"
const SCOPES = ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly"]
/** Pieces must be a multiple of 256 KiB; this is 16 MiB. */
const CHUNK = 16 * 1024 * 1024

const clientId = () => process.env.GOOGLE_CLIENT_ID ?? ""
const clientSecret = () => process.env.GOOGLE_CLIENT_SECRET ?? ""

type TokenAnswer = { access_token: string; expires_in: number; refresh_token?: string; scope?: string }
type GoogleError = { error?: string | { message?: string; errors?: { reason?: string }[] }; error_description?: string }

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
    throw new RetryableError(`Could not reach Google (${cause instanceof Error ? cause.message : String(cause)}).`, { code: "network" })
  }
  const answer = (await response.json().catch(() => ({}))) as TokenAnswer & GoogleError
  if (!response.ok) {
    // The refresh token was revoked, expired, or the consent was withdrawn.
    if (answer.error === "invalid_grant") throw new ReauthError("Google no longer accepts this account's sign-in.")
    if (response.status >= 500) throw new RetryableError("Google's sign-in service had an error.", { code: "server_error" })
    throw new FatalError(`Google refused the sign-in: ${answer.error_description ?? String(answer.error ?? response.status)}`, {
      code: "oauth",
    })
  }
  return {
    accessToken: answer.access_token,
    refreshToken: answer.refresh_token ?? null,
    accessTokenExpiresAt: new Date(Date.now() + answer.expires_in * 1000),
    // Google does not say; a refresh token lasts until it is revoked.
    refreshTokenExpiresAt: null,
    scopes: answer.scope?.split(" "),
  }
}

/** Turns a failed API answer into what the worker should do about it. */
async function fail(response: Response): Promise<never> {
  const body = (await response.json().catch(() => ({}))) as GoogleError
  const detail = typeof body.error === "object" ? body.error : undefined
  const reason = detail?.errors?.[0]?.reason ?? ""
  const said = detail?.message ?? `HTTP ${response.status}`
  if (response.status === 401) throw new RetryableError("Google's sign-in had expired.", { code: "token_expired", retryAfterMs: 0 })
  if (reason === "quotaExceeded" || reason === "dailyLimitExceeded") {
    throw new FatalError(
      "The studio has used up today's YouTube upload allowance. It resets at midnight Pacific time; try again after that.",
      { code: "quota" },
    )
  }
  if (reason === "uploadLimitExceeded")
    throw new FatalError("This channel has reached YouTube's limit on uploads for now. Try again tomorrow.", { code: "upload_limit" })
  if (reason === "youtubeSignupRequired")
    throw new FatalError("This Google account has no YouTube channel yet. Create one on YouTube, then try again.", { code: "no_channel" })
  if (response.status === 429 || reason === "rateLimitExceeded" || reason === "userRateLimitExceeded") {
    throw new RetryableError("YouTube is limiting how fast the studio can upload.", { code: "rate_limited" })
  }
  if (response.status >= 500) throw new RetryableError(`YouTube had an error (${said}).`, { code: "server_error" })
  throw new FatalError(`YouTube refused: ${said}`, { code: reason || "rejected" })
}

async function send(input: string, init: RequestInit, timeoutMs = 30_000): Promise<Response> {
  try {
    return await fetch(input, { ...init, signal: AbortSignal.timeout(timeoutMs) })
  } catch (cause) {
    throw new RetryableError(`Could not reach YouTube (${cause instanceof Error ? cause.message : String(cause)}).`, { code: "network" })
  }
}

type Channel = { id: string; snippet: { title: string; customUrl?: string; thumbnails?: { default?: { url?: string } } } }

/** What the studio keeps of a channel. */
const describe = (channel: Channel) => ({
  handle: channel.snippet.customUrl?.replace(/^@/, "") ?? null,
  displayName: channel.snippet.title,
  avatarUrl: channel.snippet.thumbnails?.default?.url ?? null,
  profileUrl: `https://www.youtube.com/channel/${channel.id}`,
})

async function exchange(finish: { code: string; codeVerifier: string; redirectUri: string }): Promise<ConnectedAccount[]> {
  const tokens = await tokenRequest({
    grant_type: "authorization_code",
    code: finish.code,
    code_verifier: finish.codeVerifier,
    redirect_uri: finish.redirectUri,
  }).catch((error) => {
    throw error instanceof FatalError || error instanceof ReauthError
      ? new ConnectError("Google did not complete the sign-in. Try connecting again.")
      : error
  })
  if (!tokens.refreshToken) {
    throw new ConnectError(
      "Google did not grant ongoing access. Remove the studio under your Google account's third-party access, then connect again.",
      "no_ongoing_access",
    )
  }
  if (tokens.scopes && !tokens.scopes.includes(SCOPES[0])) {
    throw new ConnectError("The studio needs permission to upload videos. Connect again and leave that box ticked.", "permission_missing")
  }

  const response = await send(`${API}/channels?part=snippet&mine=true`, { headers: { Authorization: `Bearer ${tokens.accessToken}` } })
  if (!response.ok)
    await fail(response).catch((error) => {
      throw new ConnectError(error instanceof Error ? error.message : "YouTube did not answer.")
    })
  const { items = [] } = (await response.json()) as { items?: Channel[] }
  if (items.length === 0)
    throw new ConnectError("That Google account has no YouTube channel. Create one on YouTube, then connect again.", "no_channel")

  return items.map((channel) => ({ externalId: channel.id, ...describe(channel), meta: {}, tokens }))
}

/** videos.list takes this many ids in one request. */
const IDS_PER_REQUEST = 50

/* Reads again what the studio keeps from YouTube: the channel, and which
   of the videos it uploaded are still there. YouTube's developer policies
   let that be stored for 30 days at most unless it is read again
   (III.E.4.c), and ask the studio to keep confirming that its access
   stands (III.D.2.3); lib/publish/recheck.ts calls this daily, with a
   token it has just renewed. Each request costs one unit of quota. */
async function recheck({
  accessToken,
  externalId,
  postIds,
}: {
  accessToken: string | null
  externalId: string
  postIds: string[]
}): Promise<AccountCheck> {
  const headers = { Authorization: `Bearer ${need(accessToken)}` }
  const response = await send(`${API}/channels?part=snippet&mine=true`, { headers })
  if (!response.ok) await fail(response)
  const { items = [] } = (await response.json()) as { items?: Channel[] }
  const channel = items.find((item) => item.id === externalId)
  if (!channel) return { account: null, postIds: [] }

  const still: string[] = []
  for (let from = 0; from < postIds.length; from += IDS_PER_REQUEST) {
    const ids = postIds.slice(from, from + IDS_PER_REQUEST)
    const query = new URLSearchParams({ part: "id", id: ids.join(","), maxResults: String(IDS_PER_REQUEST) })
    const answer = await send(`${API}/videos?${query}`, { headers })
    if (!answer.ok) await fail(answer)
    const { items: videos = [] } = (await answer.json()) as { items?: { id: string }[] }
    still.push(...videos.map((video) => video.id))
  }
  return { account: describe(channel), postIds: still }
}

/* Ends the studio's access at Google when a creator disconnects a channel.
   YouTube's developer policies ask for this "right away" (III.D.2.3).
   Revoking either token ends the whole grant, so the refresh token is sent
   when there is one. A 400 means Google had already forgotten the token,
   which is the result wanted. */
async function revoke({ accessToken, refreshToken }: { accessToken: string | null; refreshToken: string | null }) {
  const token = refreshToken ?? accessToken
  if (!token) return
  const response = await send(
    REVOKE,
    { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token }) },
    15_000,
  )
  if (!response.ok && response.status !== 400)
    throw new RetryableError(`Google did not confirm that access was revoked (HTTP ${response.status}).`)
}

function need(token: string | null): string {
  if (!token) throw new ReauthError("This YouTube channel has no sign-in stored.")
  return token
}

type Session = { uploadUrl: string; total: number }

/** Step one: tell YouTube what is coming. No video exists yet. */
async function publish(job: PublishJob): Promise<PublishResult> {
  const token = need(job.account.accessToken)
  const video = job.media.find((item) => item.kind === "video")
  if (!video) throw new FatalError("A YouTube post needs a video.", { code: "media_required" })
  const title = typeof job.options.title === "string" ? job.options.title.trim() : ""
  const privacy = ["public", "unlisted", "private"].includes(String(job.options.privacy)) ? String(job.options.privacy) : "public"

  const response = await send(`${UPLOAD}?uploadType=resumable&part=snippet,status`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Length": String(video.bytes),
      "X-Upload-Content-Type": video.mime,
    },
    body: JSON.stringify({
      snippet: { title, description: job.body, categoryId: "22" },
      status: { privacyStatus: privacy, selfDeclaredMadeForKids: false },
    }),
  })
  if (!response.ok) await fail(response)
  const uploadUrl = response.headers.get("location")
  if (!uploadUrl) throw new RetryableError("YouTube did not open an upload session.", { code: "no_session" })
  return { status: "processing", handle: { uploadUrl, total: video.bytes } satisfies Session, checkAfterMs: 0 }
}

const finished = async (response: Response): Promise<PublishResult> => {
  const { id } = (await response.json()) as { id: string }
  return { status: "published", externalPostId: id, externalUrl: `https://www.youtube.com/watch?v=${id}` }
}

/** How far the session has got: the next byte it wants, or the finished video. */
async function progress(session: Session, token: string): Promise<{ next: number } | { done: Response }> {
  const response = await send(session.uploadUrl, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Length": "0", "Content-Range": `bytes */${session.total}` },
  })
  if (response.status === 200 || response.status === 201) return { done: response }
  if (response.status === 308) {
    const range = response.headers.get("range")
    return { next: range ? Number(range.split("-")[1]) + 1 : 0 }
  }
  if (response.status === 404 || response.status === 410) {
    throw new FatalError("YouTube closed the upload before it finished. Try again to start a new one.", { code: "session_expired" })
  }
  return fail(response)
}

/** Step two: send the file, from wherever the session says it has got to. */
async function checkStatus(job: PublishJob, handle: unknown): Promise<PublishResult> {
  const token = need(job.account.accessToken)
  const session = handle as Session
  const video = job.media.find((item) => item.kind === "video")
  if (!session?.uploadUrl || !video) throw new FatalError("The video this post was uploading is no longer there.", { code: "missing" })

  let state = await progress(session, token)
  while (!("done" in state)) {
    const start = state.next
    const end = Math.min(start + CHUNK, session.total) - 1
    const bytes = await video.read({ start, end })
    const response = await send(
      session.uploadUrl,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Length": String(bytes.byteLength),
          "Content-Range": `bytes ${start}-${end}/${session.total}`,
        },
        body: bytes as BodyInit,
      },
      10 * 60_000,
    )
    if (response.status === 200 || response.status === 201) return finished(response)
    if (response.status !== 308) await fail(response)
    await job.heartbeat()
    const range = response.headers.get("range")
    state = { next: range ? Number(range.split("-")[1]) + 1 : start }
  }
  return finished(state.done)
}

export const youtubeAdapter: NetworkAdapter = {
  id: "youtube",
  isConfigured: () => !!(clientId() && clientSecret()),
  connect: {
    kind: "oauth",
    authorizeUrl({ state, codeChallenge, redirectUri }) {
      const url = new URL(AUTHORIZE)
      url.search = new URLSearchParams({
        client_id: clientId(),
        redirect_uri: redirectUri,
        response_type: "code",
        scope: SCOPES.join(" "),
        state,
        code_challenge: codeChallenge,
        code_challenge_method: "S256",
        // "offline" and "consent" together are what make Google send a refresh token.
        access_type: "offline",
        prompt: "consent",
      }).toString()
      return url.toString()
    },
    exchange,
  },
  refresh: ({ refreshToken }) => tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken }),
  revoke,
  recheck,
  publish,
  checkStatus,
}
