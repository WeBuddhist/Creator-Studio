import { AccountMenu } from "@/components/studio/account-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Skeleton } from "@/components/ui/skeleton"
import { requireUser } from "@/lib/auth"
import { site } from "@/lib/site"

/* Who is signed in, for the studio's header. It reads the session, so the
   shell renders it inside a <Suspense> boundary with the skeleton below as
   the fallback. It is also the button that opens the account's menu, where
   the way out is (components/studio/account-menu.tsx). */

function initials(name: string | null, email: string) {
  const words = (name ?? email).trim().split(/\s+/)
  return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase()
}

/* On a phone there is room for the picture only: the name and address stay
   for screen readers. Spans, not divs: all of it is inside a button. */
export async function Account() {
  const user = await requireUser(site.studioHref)
  return (
    <AccountMenu>
      <Avatar>
        {user.picture ? <AvatarImage src={user.picture} alt="" /> : null}
        <AvatarFallback className="text-xs">{initials(user.name, user.email)}</AvatarFallback>
      </Avatar>
      <span className="flex min-w-0 flex-col text-sm leading-tight max-sm:sr-only">
        <span className="max-w-56 truncate font-medium">{user.name ?? user.email}</span>
        {user.name ? <span className="max-w-56 truncate text-xs text-muted-foreground">{user.email}</span> : null}
      </span>
    </AccountMenu>
  )
}

/* The button's padding, so the picture does not move when the account arrives. */
export function AccountSkeleton() {
  return (
    <div className="flex items-center gap-2.5 p-1 sm:pr-2">
      <Skeleton className="size-8 shrink-0 rounded-full" />
      <div className="flex flex-col gap-1.5 max-sm:hidden">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-36" />
      </div>
    </div>
  )
}
