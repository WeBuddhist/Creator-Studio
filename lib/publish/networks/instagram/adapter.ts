import "server-only"

import { expiresIn, graph, GRAPH_VERSION, SIXTY_DAY_REFRESH_AHEAD_MS } from "@/lib/publish/networks/meta/graph"
import {
  ConnectError,
  FatalError,
  ReauthError,
  RetryableError,
  type ConnectedAccount,
  type NetworkAdapter,
  type PublishJob,
  type PublishResult,
  type TokenSet,
} from "@/lib/publish/types"

/* Instagram: a post is first a "container" that Instagram fills by
   fetching the files from the links it is given, and then that container
   is published. So publish() makes the container and returns "processing";
   checkStatus() publishes it once Instagram says it is ready. A container
   can be published only once, so asking again after a dropped connection
   cannot post twice: the status says PUBLISHED instead. */

const NAME = "Instagram"
const API = `https://graph.instagram.com/${GRAPH_VERSION}`
const SCOPES = ["instagram_business_basic", "instagram_business_content_publish"]

const appId = () => process.env.INSTAGRAM_APP_ID ?? ""
const appSecret = () => process.env.INSTAGRAM_APP_SECRET ?? ""

type LongLived = { access_token: string; expires_in?: number }

/** One 60-day token does both jobs: it is used to post and presented to get its successor. */
const tokensOf = (answer: LongLived): TokenSet => ({
  accessToken: answer.access_token,
  refreshToken: answer.access_token,
  accessTokenExpiresAt: expiresIn(answer.expires_in),
  refreshTokenExpiresAt: expiresIn(answer.expires_in),
  scopes: SCOPES,
})

async function exchange({ code, redirectUri }: { code: string; redirectUri: string }): Promise<ConnectedAccount[]> {
  try {
    // The short-lived token comes either bare or wrapped in a one-item list.
    type Short = { access_token?: string; data?: { access_token: string }[] }
    const short = await graph<Short>(NAME, "https://api.instagram.com/oauth/access_token", {
      method: "POST",
      params: { client_id: appId(), client_secret: appSecret(), grant_type: "authorization_code", redirect_uri: redirectUri, code },
    })
    const shortToken = short.access_token ?? short.data?.[0]?.access_token
    if (!shortToken) throw new ConnectError("Instagram did not complete the sign-in. Try connecting again.")
    const long = await graph<LongLived>(NAME, "https://graph.instagram.com/access_token", {
      params: { grant_type: "ig_exchange_token", client_secret: appSecret(), access_token: shortToken },
    })
    const me = await graph<{ user_id: string; username: string; name?: string; profile_picture_url?: string }>(NAME, `${API}/me`, {
      token: long.access_token,
      params: { fields: "user_id,username,name,profile_picture_url,account_type" },
    })
    return [
      {
        externalId: String(me.user_id),
        handle: me.username,
        displayName: me.name?.trim() || me.username,
        avatarUrl: me.profile_picture_url ?? null,
        profileUrl: `https://www.instagram.com/${me.username}/`,
        meta: {},
        tokens: tokensOf(long),
      },
    ]
  } catch (error) {
    if (error instanceof ConnectError) throw error
    if (error instanceof FatalError || error instanceof ReauthError) {
      throw new ConnectError("Instagram did not complete the sign-in. The account must be a professional one (Business or Creator).", "not_professional")
    }
    throw error
  }
}

function need(token: string | null): string {
  if (!token) throw new ReauthError("This Instagram account has no sign-in stored.")
  return token
}

const container = (job: PublishJob, params: Record<string, string | undefined>) =>
  graph<{ id: string }>(NAME, `${API}/${job.account.externalId}/media`, { method: "POST", token: need(job.account.accessToken), params }).then(
    (made) => made.id,
  )

async function publish(job: PublishJob): Promise<PublishResult> {
  const video = job.media.find((item) => item.kind === "video")
  const images = job.media.filter((item) => item.kind === "image")
  const caption = job.body || undefined

  let id: string
  if (video) {
    id = await container(job, { media_type: "REELS", video_url: await video.pullUrl(), caption })
  } else if (images.length === 1) {
    id = await container(job, { image_url: await images[0].pullUrl(), caption, alt_text: images[0].altText ?? undefined })
  } else if (images.length > 1) {
    const children: string[] = []
    for (const image of images) {
      children.push(await container(job, { image_url: await image.pullUrl(), is_carousel_item: "true", alt_text: image.altText ?? undefined }))
      await job.heartbeat()
    }
    id = await container(job, { media_type: "CAROUSEL", children: children.join(","), caption })
  } else {
    throw new FatalError("An Instagram post needs an image or a video.", { code: "media_required" })
  }
  // A video takes Instagram a while to fetch and convert; an image is quick.
  return { status: "processing", handle: { containerId: id }, checkAfterMs: video ? 20_000 : 3_000 }
}

async function checkStatus(job: PublishJob, handle: unknown): Promise<PublishResult> {
  const token = need(job.account.accessToken)
  const containerId = (handle as { containerId?: string } | null)?.containerId
  if (!containerId) throw new FatalError("The post Instagram was preparing is no longer there.", { code: "missing" })

  const { status_code: status } = await graph<{ status_code: string }>(NAME, `${API}/${containerId}`, { token, params: { fields: "status_code" } })
  if (status === "IN_PROGRESS") return { status: "processing", handle, checkAfterMs: 15_000 }
  if (status === "ERROR") throw new FatalError("Instagram could not process the files in this post. Check their format and size, then try again.", { code: "container_error" })
  if (status === "EXPIRED") throw new FatalError("Instagram gave up waiting on this post. Try again to start afresh.", { code: "container_expired" })
  // An earlier try got through after all, though its answer never reached us.
  if (status === "PUBLISHED") return { status: "published", externalPostId: containerId, externalUrl: null }

  const { id } = await graph<{ id: string }>(NAME, `${API}/${job.account.externalId}/media_publish`, {
    method: "POST",
    token,
    params: { creation_id: containerId },
  })
  // The link is a nicety; the post is out whether or not it can be read back.
  const link = await graph<{ permalink?: string }>(NAME, `${API}/${id}`, { token, params: { fields: "permalink" } }).catch(() => ({ permalink: undefined }))
  return { status: "published", externalPostId: id, externalUrl: link.permalink ?? null }
}

export const instagramAdapter: NetworkAdapter = {
  id: "instagram",
  isConfigured: () => !!(appId() && appSecret()),
  connect: {
    kind: "oauth",
    authorizeUrl({ state, redirectUri }) {
      const url = new URL("https://www.instagram.com/oauth/authorize")
      url.search = new URLSearchParams({ client_id: appId(), redirect_uri: redirectUri, response_type: "code", scope: SCOPES.join(","), state }).toString()
      return url.toString()
    },
    exchange,
  },
  refreshAheadMs: SIXTY_DAY_REFRESH_AHEAD_MS,
  async refresh({ refreshToken }) {
    try {
      return tokensOf(
        await graph<LongLived>(NAME, "https://graph.instagram.com/refresh_access_token", {
          params: { grant_type: "ig_refresh_token", access_token: refreshToken },
        }),
      )
    } catch (error) {
      // A token too old to renew is refused like any bad request.
      if (error instanceof FatalError) throw new ReauthError("Instagram's sign-in for this account has run out.")
      if (error instanceof RetryableError) throw error
      throw error
    }
  },
  publish,
  checkStatus,
}
