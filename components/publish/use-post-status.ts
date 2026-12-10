"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import type { PostStatusResponse } from "@/app/api/publish/posts/[postId]/status/route"
import type { PostView } from "@/lib/posts"

const POLL_MS = 2_000

async function fetchStatus(postId: string, signal: AbortSignal): Promise<PostStatusResponse> {
  const response = await fetch(`/api/publish/posts/${postId}/status`, { signal, cache: "no-store" })
  if (!response.ok) throw new Error(`Could not read the post's status (${response.status})`)
  return response.json()
}

/* A post as the server rendered it, kept current while it is being
   published: the status route is asked every two seconds until every
   account has finished, then left alone. Whichever of the two is newer
   wins, so a page rendered after the last poll is not overwritten by it.
   When neither is newer the page wins: the tab holds an answer for some
   minutes after the post is left, and a post's time does not move when
   its account changes (disconnecting one), so on a later visit only the
   page knows the account as it now is.

   A file keeps the link it was first shown with. Every answer signs the
   links afresh, and a new link, though it leads to the same file, makes
   the browser drop the picture or video and load it again: a thumbnail
   that blinks grey every two seconds. */
export function usePostStatus(initial: PostView, initialWorkerOn: boolean) {
  const query = useQuery({
    queryKey: ["post-status", initial.id],
    queryFn: ({ signal }) => fetchStatus(initial.id, signal),
    enabled: initial.status === "publishing",
    refetchInterval: (current) => {
      const post = current.state.data?.post
      return !post || post.status === "publishing" ? POLL_MS : false
    },
  })
  const [links] = useState(() => new Map(initial.media.map((item) => [item.id, item.url])))
  const live = query.data
  const useLive = !!live && live.post.updatedAt > initial.updatedAt
  const post = useLive ? live.post : initial
  return {
    post: { ...post, media: post.media.map((item) => ({ ...item, url: links.get(item.id) ?? item.url })) },
    workerOn: useLive ? live.workerOn : initialWorkerOn,
  }
}
