import "server-only"

import { expiresIn, graph, SIXTY_DAY_REFRESH_AHEAD_MS } from "@/lib/publish/networks/meta/graph"
import {
  ConnectError,
  FatalError,
  ReauthError,
  type ConnectedAccount,
  type NetworkAdapter,
  type PublishJob,
  type PublishResult,
  type TokenSet,
} from "@/lib/publish/types"

/* Threads works as Instagram does (see ../instagram/adapter.ts): make a
   container, wait until Threads has fetched the files, publish it. A text
   post goes through the same two steps, with nothing to wait for. */

const NAME = "Threads"
const API = "https://graph.threads.com/v1.0"
const SCOPES = ["threads_basic", "threads_content_publish"]

const appId = () => process.env.THREADS_APP_ID ?? ""
const appSecret = () => process.env.THREADS_APP_SECRET ?? ""

type LongLived = { access_token: string; expires_in?: number }

const tokensOf = (answer: LongLived): TokenSet => ({
  accessToken: answer.access_token,
  refreshToken: answer.access_token,
  accessTokenExpiresAt: expiresIn(answer.expires_in),
  refreshTokenExpiresAt: expiresIn(answer.expires_in),
  scopes: SCOPES,
})

async function exchange({ code, redirectUri }: { code: string; redirectUri: string }): Promise<ConnectedAccount[]> {
  try {
    const short = await graph<{ access_token: string; user_id: string | number }>(NAME, "https://graph.threads.com/oauth/access_token", {
      method: "POST",
      params: { client_id: appId(), client_secret: appSecret(), grant_type: "authorization_code", redirect_uri: redirectUri, code },
    })
    const long = await graph<LongLived>(NAME, "https://graph.threads.com/access_token", {
      params: { grant_type: "th_exchange_token", client_secret: appSecret(), access_token: short.access_token },
    })
    // The name and picture are a nicety; the id from the sign-in is enough to post.
    const me = await graph<{ id?: string; username?: string; name?: string; threads_profile_picture_url?: string }>(NAME, `${API}/me`, {
      token: long.access_token,
      params: { fields: "id,username,name,threads_profile_picture_url" },
    }).catch(() => ({}) as { id?: string; username?: string; name?: string; threads_profile_picture_url?: string })
    const id = String(me.id ?? short.user_id)
    return [
      {
        externalId: id,
        handle: me.username ?? null,
        displayName: me.name?.trim() || me.username || "Threads account",
        avatarUrl: me.threads_profile_picture_url ?? null,
        profileUrl: me.username ? `https://www.threads.com/@${me.username}` : null,
        meta: {},
        tokens: tokensOf(long),
      },
    ]
  } catch (error) {
    if (error instanceof FatalError || error instanceof ReauthError)
      throw new ConnectError("Threads did not complete the sign-in. Try connecting again.")
    throw error
  }
}

function need(token: string | null): string {
  if (!token) throw new ReauthError("This Threads account has no sign-in stored.")
  return token
}

const container = (job: PublishJob, params: Record<string, string | undefined>) =>
  graph<{ id: string }>(NAME, `${API}/${job.account.externalId}/threads`, {
    method: "POST",
    token: need(job.account.accessToken),
    params,
  }).then((made) => made.id)

async function publish(job: PublishJob): Promise<PublishResult> {
  const video = job.media.find((item) => item.kind === "video")
  const images = job.media.filter((item) => item.kind === "image")
  const text = job.body || undefined

  let id: string
  if (video) {
    id = await container(job, { media_type: "VIDEO", video_url: await video.pullUrl(), text })
  } else if (images.length === 1) {
    id = await container(job, { media_type: "IMAGE", image_url: await images[0].pullUrl(), text })
  } else if (images.length > 1) {
    const children: string[] = []
    for (const image of images) {
      children.push(await container(job, { media_type: "IMAGE", image_url: await image.pullUrl(), is_carousel_item: "true" }))
      await job.heartbeat()
    }
    id = await container(job, { media_type: "CAROUSEL", children: children.join(","), text })
  } else {
    id = await container(job, { media_type: "TEXT", text })
  }
  // Threads asks for about half a minute before a post with files is published.
  return { status: "processing", handle: { containerId: id }, checkAfterMs: job.media.length > 0 ? 30_000 : 1_000 }
}

async function checkStatus(job: PublishJob, handle: unknown): Promise<PublishResult> {
  const token = need(job.account.accessToken)
  const containerId = (handle as { containerId?: string } | null)?.containerId
  if (!containerId) throw new FatalError("The post Threads was preparing is no longer there.", { code: "missing" })

  const state = await graph<{ status: string; error_message?: string }>(NAME, `${API}/${containerId}`, {
    token,
    params: { fields: "status,error_message" },
  })
  if (state.status === "IN_PROGRESS") return { status: "processing", handle, checkAfterMs: 15_000 }
  if (state.status === "ERROR") {
    throw new FatalError(`Threads could not process the files in this post (${state.error_message ?? "no reason given"}).`, {
      code: "container_error",
    })
  }
  if (state.status === "EXPIRED")
    throw new FatalError("Threads gave up waiting on this post. Try again to start afresh.", { code: "container_expired" })
  if (state.status === "PUBLISHED") return { status: "published", externalPostId: containerId, externalUrl: null }

  const { id } = await graph<{ id: string }>(NAME, `${API}/${job.account.externalId}/threads_publish`, {
    method: "POST",
    token,
    params: { creation_id: containerId },
  })
  const link = await graph<{ permalink?: string }>(NAME, `${API}/${id}`, { token, params: { fields: "permalink" } }).catch(() => ({
    permalink: undefined,
  }))
  return { status: "published", externalPostId: id, externalUrl: link.permalink ?? null }
}

export const threadsAdapter: NetworkAdapter = {
  id: "threads",
  isConfigured: () => !!(appId() && appSecret()),
  connect: {
    kind: "oauth",
    authorizeUrl({ state, redirectUri }) {
      const url = new URL("https://threads.com/oauth/authorize")
      url.search = new URLSearchParams({
        client_id: appId(),
        redirect_uri: redirectUri,
        response_type: "code",
        scope: SCOPES.join(","),
        state,
      }).toString()
      return url.toString()
    },
    exchange,
  },
  refreshAheadMs: SIXTY_DAY_REFRESH_AHEAD_MS,
  async refresh({ refreshToken }) {
    try {
      return tokensOf(
        await graph<LongLived>(NAME, "https://graph.threads.com/refresh_access_token", {
          params: { grant_type: "th_refresh_token", access_token: refreshToken },
        }),
      )
    } catch (error) {
      if (error instanceof FatalError) throw new ReauthError("Threads' sign-in for this account has run out.")
      throw error
    }
  },
  publish,
  checkStatus,
}
