"use client"

import Link from "next/link"
import { ImagesIcon } from "@phosphor-icons/react"

import { LocalTime } from "@/components/local-time"
import { MediaThumb } from "@/components/publish/media-thumb"
import { NetworkIcon } from "@/components/publish/network-icon"
import { PostStatusBadge, targetStatusLabel } from "@/components/publish/status"
import { usePostStatus } from "@/components/publish/use-post-status"
import type { PostView, TargetView } from "@/lib/posts"
import { networkName } from "@/lib/publish/registry"

export function PostList({ posts, workerOn }: { posts: PostView[]; workerOn: boolean }) {
  return (
    <ul className="flex flex-col border">
      {posts.map((post) => (
        <PostListRow key={post.id} post={post} workerOn={workerOn} />
      ))}
    </ul>
  )
}

/* One post in the list. A post that is being published keeps itself
   current, so the list can be left open and watched. */
function PostListRow({ post: initial, workerOn }: { post: PostView; workerOn: boolean }) {
  const { post } = usePostStatus(initial, workerOn)
  const text = post.body.trim()
  const settled = post.status !== "draft" && post.status !== "scheduled"
  return (
    <li className="border-b last:border-b-0">
      <Link
        href={`/studio/publish/${post.id}`}
        className="flex gap-3 p-4 -outline-offset-2 outline-primary hover:bg-muted/50 focus-visible:outline-2"
      >
        {post.media[0] ? <MediaThumb media={post.media[0]} className="size-14 shrink-0" /> : null}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex items-start gap-3">
            <p className={text ? "line-clamp-2 min-w-0 flex-1 text-sm" : "min-w-0 flex-1 text-sm text-muted-foreground"}>
              {text || (post.media.length > 0 ? "No text" : "Empty draft")}
            </p>
            <PostStatusBadge status={post.status} />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {post.status === "scheduled" && post.scheduledAt ? (
              <span>
                Goes out <LocalTime iso={post.scheduledAt} />
              </span>
            ) : (
              <LocalTime iso={post.updatedAt} />
            )}
            {post.media.length > 1 ? (
              <span className="flex items-center gap-1">
                <ImagesIcon aria-hidden className="size-3.5" />
                {post.media.length}
                <span className="sr-only">files</span>
              </span>
            ) : null}
            {post.targets.length > 0 ? (
              <span className="flex items-center gap-1.5">
                {post.targets.map((target) => (
                  <TargetMark key={target.id} target={target} settled={settled} />
                ))}
              </span>
            ) : null}
          </div>
        </div>
      </Link>
    </li>
  )
}

/* Where a post goes, as the network's mark alone; greyed once the account
   has been disconnected. Its words are for a screen reader and the
   pointer: the network, and how it went there once the post has been sent. */
function TargetMark({ target, settled }: { target: TargetView; settled: boolean }) {
  const label =
    networkName(target.network) +
    (target.accountConnected ? "" : " (disconnected)") +
    (settled ? `: ${targetStatusLabel(target.status)}` : "")
  return (
    <span title={label} className="flex">
      <NetworkIcon network={target.network} muted={!target.accountConnected} />
      <span className="sr-only">{label}</span>
    </span>
  )
}
