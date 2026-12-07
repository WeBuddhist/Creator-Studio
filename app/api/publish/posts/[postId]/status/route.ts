import { z } from "zod"

import { getCurrentUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { getPost, type PostView } from "@/lib/posts"
import { isWorkerOn } from "@/lib/publish/ticker"

/* How one post is getting on, for the page to ask every couple of seconds
   while it is being published. Reading the session first is also what
   makes this a request-time handler under Cache Components. */

export type PostStatusResponse = {
  post: PostView
  /** False where nothing is sending posts (PUBLISH_WORKER is not "on"). */
  workerOn: boolean
}

const noStore = { "Cache-Control": "no-store" }

export async function GET(_request: Request, ctx: RouteContext<"/api/publish/posts/[postId]/status">) {
  const user = await getCurrentUser()
  if (!user) return Response.json({ error: "unauthenticated" }, { status: 401, headers: noStore })

  const { postId } = await ctx.params
  const id = z.uuid().safeParse(postId)
  const post = id.success ? await getPost(db(), user.id, id.data) : null
  // Someone else's post and no post look the same from outside.
  if (!post) return Response.json({ error: "not_found" }, { status: 404, headers: noStore })

  return Response.json({ post, workerOn: isWorkerOn() } satisfies PostStatusResponse, { headers: noStore })
}
