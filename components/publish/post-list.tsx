"use client"

import Link from "next/link"
import { ImagesIcon } from "@phosphor-icons/react"

import { Badge } from "@/components/ui/badge"
import { LocalTime } from "@/components/local-time"
import { MediaThumb } from "@/components/publish/media-thumb"
import { NetworkIcon } from "@/components/publish/network-icon"
import { PostStatusBadge, targetStatusLabel } from "@/components/publish/status"
import { usePostStatus } from "@/components/publish/use-post-status"
import type { PostView, TargetView } from "@/lib/posts"
import { networkName } from "@/lib/publish/registry"
import { cn } from "@/lib/utils"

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
   current, so the list can be left open and watched.

   What it says and where it goes sit on the leading edge; how it stands
   and when sit on the trailing one, the time under the status. In a narrow
   row each of those two drops to a line of its own, still on that edge. */
function PostListRow({ post: initial, workerOn }: { post: PostView; workerOn: boolean }) {
  const { post } = usePostStatus(initial, workerOn)
  // A post with a title (a YouTube video) is known by it; its text is the description under it.
  const titled = post.targets.find((target) => titleOf(target) !== "")
  const title = titled ? titleOf(titled) : ""
  const text = post.body.trim() || titled?.bodyOverride?.trim() || ""
  const settled = post.status !== "draft" && post.status !== "scheduled"
  return (
    <li className="border-b last:border-b-0">
      <Link
        href={`/studio/publish/${post.id}`}
        className="flex gap-3 p-4 -outline-offset-2 outline-primary hover:bg-muted/50 focus-visible:outline-2"
      >
        {post.media[0] ? <MediaThumb media={post.media[0]} className="size-14 shrink-0" /> : null}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {/* The text keeps a readable width: where the status would squeeze it, the status takes the next line. */}
          <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
            {title ? (
              <div className="flex min-w-0 flex-1 basis-32 flex-col gap-0.5">
                <p className="line-clamp-2 text-sm font-medium">{title}</p>
                {text ? <p className="line-clamp-1 text-sm text-muted-foreground">{text}</p> : null}
              </div>
            ) : (
              <p className={cn("min-w-0 flex-1 basis-32 text-sm", text ? "line-clamp-2" : "text-muted-foreground")}>
                {text || (post.media.length > 0 ? "No text" : "Empty draft")}
              </p>
            )}
            <span className="ms-auto flex">
              <PostStatusBadge status={post.status} />
            </span>
          </div>
          {/* As tall as a cell even before the browser has written the time, so the row does not jump. */}
          <div className="flex min-h-5 flex-wrap items-center gap-x-4 gap-y-2">
            {post.targets.length > 0 ? (
              <span className="flex flex-wrap items-center gap-1.5">
                {post.targets.map((target) => (
                  <TargetCell key={target.id} target={target} settled={settled} />
                ))}
              </span>
            ) : null}
            <span className="ms-auto flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
              {post.media.length > 1 ? (
                <span className="flex items-center gap-1">
                  <ImagesIcon aria-hidden className="size-3.5" />
                  {post.media.length}
                  <span className="sr-only">files</span>
                </span>
              ) : null}
              {post.status === "scheduled" && post.scheduledAt ? (
                <span>
                  Goes out <LocalTime iso={post.scheduledAt} />
                </span>
              ) : (
                <LocalTime iso={post.updatedAt} />
              )}
            </span>
          </div>
        </div>
      </Link>
    </li>
  )
}

/** The title a post was given for a network that has one (NetworkRules.options), or nothing. */
function titleOf(target: TargetView) {
  return typeof target.options.title === "string" ? target.options.title.trim() : ""
}

/* Where a post goes: a cell with the network's mark and name, not the
   account's. Once the account has been disconnected the cell is greyed and
   its edge dashed. How the post went there, once it has been sent, is said
   to a screen reader and the pointer; the post's own page shows it. */
function TargetCell({ target, settled }: { target: TargetView; settled: boolean }) {
  const name = networkName(target.network)
  const more = (target.accountConnected ? "" : " (disconnected)") + (settled ? `: ${targetStatusLabel(target.status)}` : "")
  return (
    <Badge
      variant="outline"
      title={name + more}
      className={cn("gap-1 bg-background ps-1.5 font-normal [&>svg]:size-3.5!", !target.accountConnected && "border-dashed text-muted-foreground")}
    >
      <NetworkIcon network={target.network} muted={!target.accountConnected} />
      {name}
      {more ? <span className="sr-only">{more}</span> : null}
    </Badge>
  )
}
