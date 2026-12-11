import "server-only"

import { graph, GRAPH_VERSION } from "@/lib/publish/networks/meta/graph"
import {
  ConnectError,
  FatalError,
  ReauthError,
  type ConnectedAccount,
  type NetworkAdapter,
  type PublishJob,
  type PublishResult,
} from "@/lib/publish/types"

/* Facebook Pages. The person signs in once and Facebook returns a token
   for each Page they chose; every Page becomes its own connected account,
   posting with its own token. A Page token made this way does not expire
   by date, so there is nothing to renew: it stops working only when the
   person removes the studio or loses the Page.

   Unlike Instagram, a post is made by one request, which cannot safely be
   repeated: those requests are marked `createsPost`. */

const NAME = "Facebook"
const API = `https://graph.facebook.com/${GRAPH_VERSION}`
const SCOPES = ["pages_show_list", "pages_read_engagement", "pages_manage_posts"]

const appId = () => process.env.FACEBOOK_APP_ID ?? ""
const appSecret = () => process.env.FACEBOOK_APP_SECRET ?? ""
/** Extra permissions to ask for (comma-separated), for when Meta's requirements change. */
const scopes = () => [
  ...SCOPES,
  ...(process.env.FACEBOOK_EXTRA_SCOPES ?? "")
    .split(",")
    .map((scope) => scope.trim())
    .filter(Boolean),
]

type Page = { id: string; name: string; access_token?: string; link?: string; tasks?: string[]; picture?: { data?: { url?: string } } }

async function exchange({ code, redirectUri }: { code: string; redirectUri: string }): Promise<ConnectedAccount[]> {
  let pages: Page[]
  try {
    const short = await graph<{ access_token: string }>(NAME, `${API}/oauth/access_token`, {
      params: { client_id: appId(), client_secret: appSecret(), redirect_uri: redirectUri, code },
    })
    // Page tokens taken from a long-lived user token are themselves long-lived.
    const long = await graph<{ access_token: string }>(NAME, `${API}/oauth/access_token`, {
      params: { grant_type: "fb_exchange_token", client_id: appId(), client_secret: appSecret(), fb_exchange_token: short.access_token },
    })
    const listed = await graph<{ data?: Page[] }>(NAME, `${API}/me/accounts`, {
      token: long.access_token,
      params: { fields: "id,name,access_token,link,tasks,picture{url}", limit: "100" },
    })
    pages = listed.data ?? []
  } catch (error) {
    if (error instanceof FatalError || error instanceof ReauthError)
      throw new ConnectError("Facebook did not complete the sign-in. Try connecting again.")
    throw error
  }

  // Only Pages the person may post to; where Facebook does not say, assume they may.
  const usable = pages.filter((page) => page.access_token && (!page.tasks || page.tasks.includes("CREATE_CONTENT")))
  if (usable.length === 0) {
    throw new ConnectError(
      "No Facebook Page was shared with the studio. Connect again and choose at least one Page you can post to.",
      "no_pages",
    )
  }
  return usable.map((page) => ({
    externalId: page.id,
    handle: null,
    displayName: page.name,
    avatarUrl: page.picture?.data?.url ?? null,
    profileUrl: page.link ?? `https://www.facebook.com/${page.id}`,
    meta: {},
    tokens: {
      accessToken: page.access_token!,
      refreshToken: null,
      accessTokenExpiresAt: null,
      refreshTokenExpiresAt: null,
      scopes: scopes(),
    },
  }))
}

function need(token: string | null): string {
  if (!token) throw new ReauthError("This Facebook Page has no sign-in stored.")
  return token
}

const postUrl = (id: string) => `https://www.facebook.com/${id}`

async function publish(job: PublishJob): Promise<PublishResult> {
  const token = need(job.account.accessToken)
  const page = `${API}/${job.account.externalId}`
  const message = job.body || undefined
  const video = job.media.find((item) => item.kind === "video")
  const images = job.media.filter((item) => item.kind === "image")

  if (video) {
    // Facebook takes the request, then fetches and converts the file in its own time.
    const { id } = await graph<{ id: string }>(NAME, `${page}/videos`, {
      method: "POST",
      token,
      createsPost: true,
      params: { file_url: await video.pullUrl(), description: message },
    })
    return { status: "processing", handle: { videoId: id }, checkAfterMs: 20_000 }
  }

  if (images.length === 1) {
    const made = await graph<{ id: string; post_id?: string }>(NAME, `${page}/photos`, {
      method: "POST",
      token,
      createsPost: true,
      params: { url: await images[0].pullUrl(), caption: message },
    })
    const id = made.post_id ?? made.id
    return { status: "published", externalPostId: id, externalUrl: postUrl(id) }
  }

  // Several photos: each is uploaded unseen, then one post gathers them.
  const attached: Record<string, string> = {}
  for (const [index, image] of images.entries()) {
    const { id } = await graph<{ id: string }>(NAME, `${page}/photos`, {
      method: "POST",
      token,
      params: { url: await image.pullUrl(), published: "false" },
    })
    attached[`attached_media[${index}]`] = JSON.stringify({ media_fbid: id })
    await job.heartbeat()
  }
  const { id } = await graph<{ id: string }>(NAME, `${page}/feed`, {
    method: "POST",
    token,
    createsPost: true,
    params: { message, ...attached },
  })
  return { status: "published", externalPostId: id, externalUrl: postUrl(id) }
}

/** The video is with Facebook: has it finished converting it? */
async function checkStatus(job: PublishJob, handle: unknown): Promise<PublishResult> {
  const token = need(job.account.accessToken)
  const videoId = (handle as { videoId?: string } | null)?.videoId
  if (!videoId) throw new FatalError("The video this post was waiting for is no longer there.", { code: "missing" })

  const video = await graph<{ status?: { video_status?: string }; permalink_url?: string }>(NAME, `${API}/${videoId}`, {
    token,
    params: { fields: "status,permalink_url" },
  })
  const state = video.status?.video_status
  if (state === "error")
    throw new FatalError("Facebook could not process the video. Check its format and size, then try again.", { code: "video_failed" })
  if (state === "processing" || state === "upload_complete") return { status: "processing", handle, checkAfterMs: 20_000 }
  // "ready", or a status Facebook did not spell out: the video was accepted, so the post exists.
  const link = video.permalink_url ? new URL(video.permalink_url, "https://www.facebook.com").toString() : postUrl(videoId)
  return { status: "published", externalPostId: videoId, externalUrl: link }
}

export const facebookAdapter: NetworkAdapter = {
  id: "facebook",
  isConfigured: () => !!(appId() && appSecret()),
  connect: {
    kind: "oauth",
    authorizeUrl({ state, redirectUri }) {
      const url = new URL(`https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth`)
      url.search = new URLSearchParams({
        client_id: appId(),
        redirect_uri: redirectUri,
        response_type: "code",
        scope: scopes().join(","),
        state,
      }).toString()
      return url.toString()
    },
    exchange,
  },
  publish,
  checkStatus,
}
