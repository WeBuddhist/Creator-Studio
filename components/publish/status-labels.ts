import type { PostStatus, PostTargetStatus } from "@/lib/db/schema"

/* How each status reads to a creator: the words alone, with nothing drawn,
   so a server component can use them as well as the badges in status.tsx.
   Types only from the schema, so this is safe in the browser too. */

export type StatusLook = { label: string; variant: "default" | "secondary" | "destructive" | "outline"; busy?: boolean }

export const postLooks: Record<PostStatus, StatusLook> = {
  draft: { label: "Draft", variant: "outline" },
  scheduled: { label: "Scheduled", variant: "secondary" },
  publishing: { label: "Publishing", variant: "secondary", busy: true },
  published: { label: "Published", variant: "default" },
  partial: { label: "Partly published", variant: "destructive" },
  failed: { label: "Failed", variant: "destructive" },
}

export const targetLooks: Record<PostTargetStatus, StatusLook> = {
  pending: { label: "Not started", variant: "outline" },
  queued: { label: "Waiting", variant: "secondary", busy: true },
  publishing: { label: "Sending", variant: "secondary", busy: true },
  processing: { label: "Processing", variant: "secondary", busy: true },
  published: { label: "Published", variant: "default" },
  failed: { label: "Failed", variant: "destructive" },
  uncertain: { label: "Unknown", variant: "destructive" },
}

export function postStatusLabel(status: PostStatus) {
  return postLooks[status].label
}

export function targetStatusLabel(status: PostTargetStatus) {
  return targetLooks[status].label
}
