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

/* Instagram, through Meta's "Unified login": the only Instagram sign-in a
   Meta app made after October 2026 is given. It is Facebook Login for
   Business with a saved "configuration" (INSTAGRAM_CONFIG_ID) in place of
   a list of permissions, and it belongs to the Meta app itself, so the id
   and secret are Facebook's. The sign-in hands back one token for the
   business the person chose, which reaches every Instagram account they
   shared; each becomes a connected account holding that token.

   A post is first a "container" that Instagram fills by fetching the
   files from the links it is given, and then that container is published.
   So publish() makes the container and returns "processing";
   checkStatus() publishes it once Instagram says it is ready. A container
   can be published only once, so asking again after a dropped connection
   cannot post twice: the status says PUBLISHED instead. */

const NAME = "Instagram"
const API = `https://graph.facebook.com/${GRAPH_VERSION}`
/** What the configuration must grant for the studio to post. It may grant more. */
const SCOPES = ["instagram_basic", "instagram_content_publish"]

const appId = () => process.env.FACEBOOK_APP_ID ?? ""
const appSecret = () => process.env.FACEBOOK_APP_SECRET ?? ""
const configId = () => process.env.INSTAGRAM_CONFIG_ID ?? ""

type Shared = { id: string; username?: string }
type Profile = { username?: string; name?: string; profile_picture_url?: string }

async function exchange({ code, redirectUri }: { code: string; redirectUri: string }): Promise<ConnectedAccount[]> {
  let token: string
  let shared: Shared[]
  try {
    // The token is for a "system user" Meta makes inside the person's business. With the
    // default configuration it does not expire, and there is nothing to renew it with.
    const answer = await graph<{ access_token?: string }>(NAME, `${API}/oauth/access_token`, {
      params: { client_id: appId(), client_secret: appSecret(), redirect_uri: redirectUri, code },
    })
    if (!answer.access_token) throw new ConnectError("Instagram did not complete the sign-in. Try connecting again.")
    token = answer.access_token
    // "/me" is that system user, not an Instagram account; the accounts are on this edge.
    const listed = await graph<{ data?: Shared[] }>(NAME, `${API}/me/assigned_instagram_accounts`, {
      token,
      params: { fields: "id,username", limit: "100" },
    })
    shared = listed.data ?? []
  } catch (error) {
    if (error instanceof ConnectError) throw error
    if (error instanceof FatalError || error instanceof ReauthError)
      throw new ConnectError("Instagram did not complete the sign-in. Try connecting again.")
    throw error
  }
  if (shared.length === 0) {
    throw new ConnectError(
      "No Instagram account was shared with the studio. Connect again and choose a professional account (Business or Creator).",
      "no_instagram",
    )
  }

  const accounts: ConnectedAccount[] = []
  for (const account of shared) {
    // The name and picture are niceties; the account is connected with or without them.
    const profile = await graph<Profile>(NAME, `${API}/${account.id}`, {
      token,
      params: { fields: "username,name,profile_picture_url" },
    }).catch((): Profile => ({}))
    const username = profile.username ?? account.username ?? null
    accounts.push({
      externalId: account.id,
      handle: username,
      displayName: profile.name?.trim() || username || "Instagram account",
      avatarUrl: profile.profile_picture_url ?? null,
      profileUrl: username ? `https://www.instagram.com/${username}/` : null,
      meta: {},
      tokens: { accessToken: token, refreshToken: null, accessTokenExpiresAt: null, refreshTokenExpiresAt: null, scopes: SCOPES },
    })
  }
  return accounts
}

function need(token: string | null): string {
  if (!token) throw new ReauthError("This Instagram account has no sign-in stored.")
  return token
}

const container = (job: PublishJob, params: Record<string, string | undefined>) =>
  graph<{ id: string }>(NAME, `${API}/${job.account.externalId}/media`, {
    method: "POST",
    token: need(job.account.accessToken),
    params,
  }).then((made) => made.id)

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
      children.push(
        await container(job, { image_url: await image.pullUrl(), is_carousel_item: "true", alt_text: image.altText ?? undefined }),
      )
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

  const { status_code: status } = await graph<{ status_code: string }>(NAME, `${API}/${containerId}`, {
    token,
    params: { fields: "status_code" },
  })
  if (status === "IN_PROGRESS") return { status: "processing", handle, checkAfterMs: 15_000 }
  if (status === "ERROR")
    throw new FatalError("Instagram could not process the files in this post. Check their format and size, then try again.", {
      code: "container_error",
    })
  if (status === "EXPIRED")
    throw new FatalError("Instagram gave up waiting on this post. Try again to start afresh.", { code: "container_expired" })
  // An earlier try got through after all, though its answer never reached us.
  if (status === "PUBLISHED") return { status: "published", externalPostId: containerId, externalUrl: null }

  const { id } = await graph<{ id: string }>(NAME, `${API}/${job.account.externalId}/media_publish`, {
    method: "POST",
    token,
    params: { creation_id: containerId },
  })
  // The link is a nicety; the post is out whether or not it can be read back.
  const link = await graph<{ permalink?: string }>(NAME, `${API}/${id}`, { token, params: { fields: "permalink" } }).catch(() => ({
    permalink: undefined,
  }))
  return { status: "published", externalPostId: id, externalUrl: link.permalink ?? null }
}

export const instagramAdapter: NetworkAdapter = {
  id: "instagram",
  isConfigured: () => !!(appId() && appSecret() && configId()),
  connect: {
    kind: "oauth",
    authorizeUrl({ state, redirectUri }) {
      const url = new URL(`https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth`)
      // The configuration stands in for "scope". Meta only answers with a code for a
      // system-user configuration when told to override its default.
      url.search = new URLSearchParams({
        client_id: appId(),
        redirect_uri: redirectUri,
        response_type: "code",
        override_default_response_type: "true",
        config_id: configId(),
        state,
      }).toString()
      return url.toString()
    },
    exchange,
  },
  publish,
  checkStatus,
}
