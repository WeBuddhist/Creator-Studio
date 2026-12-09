import { Badge } from "@/components/ui/badge"
import { Spinner } from "@/components/ui/spinner"
import { postLooks, targetLooks, type StatusLook } from "@/components/publish/status-labels"
import type { PostStatus, PostTargetStatus } from "@/lib/db/schema"

/* Each status as a badge. The words come from status-labels.ts; the
   spinner is for the browser's build only, so a server component takes
   the words from there and not from here. */

export { postStatusLabel, targetStatusLabel } from "@/components/publish/status-labels"

function StatusBadge({ look }: { look: StatusLook }) {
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
