import { Badge } from "@/components/ui/badge"
import { Spinner } from "@/components/ui/spinner"
import type { PostStatus, PostTargetStatus } from "@/lib/db/schema"

/* How each status reads to a creator. Types only from the schema, so this
   is safe in the browser. */

type Look = { label: string; variant: "default" | "secondary" | "destructive" | "outline"; busy?: boolean }

const postLooks: Record<PostStatus, Look> = {
  draft: { label: "Draft", variant: "outline" },
  scheduled: { label: "Scheduled", variant: "secondary" },
  publishing: { label: "Publishing", variant: "secondary", busy: true },
  published: { label: "Published", variant: "default" },
  partial: { label: "Partly published", variant: "destructive" },
  failed: { label: "Failed", variant: "destructive" },
}

const targetLooks: Record<PostTargetStatus, Look> = {
  pending: { label: "Not started", variant: "outline" },
  queued: { label: "Waiting", variant: "secondary", busy: true },
  publishing: { label: "Sending", variant: "secondary", busy: true },
  processing: { label: "Processing", variant: "secondary", busy: true },
  published: { label: "Published", variant: "default" },
  failed: { label: "Failed", variant: "destructive" },
  uncertain: { label: "Unknown", variant: "destructive" },
}

function StatusBadge({ look }: { look: Look }) {
  return (
    <Badge variant={look.variant}>
      {look.busy ? <Spinner data-icon="inline-start" /> : null}
      {look.label}
    </Badge>
  )
}

export function PostStatusBadge({ status }: { status: PostStatus }) {
  return <StatusBadge look={postLooks[status]} />
}

export function TargetStatusBadge({ status }: { status: PostTargetStatus }) {
  return <StatusBadge look={targetLooks[status]} />
}

export function postStatusLabel(status: PostStatus) {
  return postLooks[status].label
}

export function targetStatusLabel(status: PostTargetStatus) {
  return targetLooks[status].label
}
