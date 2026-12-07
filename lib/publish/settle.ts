import type { PostStatus, PostTargetStatus } from "@/lib/db/schema"

/* A post's status once it has started publishing is not stored
   independently: it is what its targets add up to.

   - any target still moving            → publishing
   - every target published             → published
   - all done, at least one published   → partial
   - all done, none published           → failed

   `uncertain` counts as done and not published: the worker will not touch
   it again until the creator settles it. A post with no targets cannot be
   publishing; it is treated as failed so it never hangs. */
export function derivePostStatus(targets: PostTargetStatus[]): Extract<
  PostStatus,
  "publishing" | "published" | "partial" | "failed"
> {
  if (targets.length === 0) return "failed"
  const moving = targets.some((s) => s === "pending" || s === "queued" || s === "publishing" || s === "processing")
  if (moving) return "publishing"
  const published = targets.filter((s) => s === "published").length
  if (published === targets.length) return "published"
  return published > 0 ? "partial" : "failed"
}
