import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { PaperPlaneTiltIcon, PlugsIcon } from "@phosphor-icons/react/dist/ssr"

import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { NewPostButton } from "@/components/publish/new-post-button"
import { PostList } from "@/components/publish/post-list"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { listPosts, type PostFilter } from "@/lib/posts"
import { isWorkerOn } from "@/lib/publish/ticker"
import { listAccounts } from "@/lib/social-accounts"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Publish" }

const filters: { id: PostFilter; label: string; none: string }[] = [
  { id: "all", label: "All", none: "Write a post once and send it to every account you choose." },
  { id: "drafts", label: "Drafts", none: "Nothing is waiting to be finished." },
  { id: "scheduled", label: "Scheduled", none: "Nothing is on the schedule." },
  { id: "published", label: "Published", none: "Nothing has gone out yet." },
  { id: "failed", label: "Needs attention", none: "Nothing has failed. Posts that did not reach every account show up here." },
]

/* The publisher's front page: a creator's posts, newest change first, or
   one kind of them. The heading and button are part of the static shell;
   which kind was asked for and whose posts they are come with the request,
   so the rest streams in behind the boundary. */
export default function PublishPage({ searchParams }: PageProps<"/studio/publish">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 py-8 sm:px-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Posts</h1>
        <NewPostButton />
      </div>
      <Suspense fallback={<PostListSkeleton />}>
        <Posts searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function Posts({ searchParams }: Pick<PageProps<"/studio/publish">, "searchParams">) {
  const { show } = await searchParams
  const filter = filters.find((item) => item.id === show) ?? filters[0]
  const user = await requireUser("/studio/publish")
  const [posts, accounts] = await Promise.all([listPosts(db(), user.id, filter.id), listAccounts(db(), user.id)])
  // Nothing written and nothing connected: connecting comes first.
  const starting = filter.id === "all" && posts.length === 0 && accounts.length === 0

  return (
    <>
      <nav aria-label="Which posts" className="flex flex-wrap gap-1.5">
        {filters.map((item) => (
          <Link
            key={item.id}
            href={item.id === "all" ? "/studio/publish" : `/studio/publish?show=${item.id}`}
            aria-current={item.id === filter.id ? "true" : undefined}
            className={cn(
              "border px-2.5 py-1 text-xs text-muted-foreground -outline-offset-2 outline-primary transition-colors duration-150 hover:text-foreground focus-visible:outline-2",
              "aria-[current=true]:border-primary aria-[current=true]:bg-primary/10 aria-[current=true]:font-medium aria-[current=true]:text-primary",
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      {starting ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <PlugsIcon />
            </EmptyMedia>
            <EmptyTitle>Connect an account to get started</EmptyTitle>
            <EmptyDescription>
              The studio publishes to your own social accounts. Connect one, then write a post once and send it to every account you choose.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button render={<Link href="/studio/publish/accounts" />} nativeButton={false}>
              <PlugsIcon data-icon="inline-start" />
              Connect an account
            </Button>
          </EmptyContent>
        </Empty>
      ) : posts.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <PaperPlaneTiltIcon />
            </EmptyMedia>
            <EmptyTitle>{filter.id === "all" ? "No posts yet" : `No ${filter.label.toLowerCase()} posts`}</EmptyTitle>
            <EmptyDescription>{filter.none}</EmptyDescription>
          </EmptyHeader>
          {filter.id === "all" ? (
            <EmptyContent>
              <NewPostButton />
            </EmptyContent>
          ) : null}
        </Empty>
      ) : (
        <PostList posts={posts} workerOn={isWorkerOn()} />
      )}
    </>
  )
}

function PostListSkeleton() {
  return (
    <div role="status" className="flex flex-col border">
      <span className="sr-only">Loading your posts</span>
      {[0, 1, 2].map((row) => (
        // The height of a row of the list (PostListRow), so nothing moves when the posts arrive.
        <div key={row} className="flex flex-col gap-2 border-b p-4 last:border-b-0">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-5 w-40" />
        </div>
      ))}
    </div>
  )
}
