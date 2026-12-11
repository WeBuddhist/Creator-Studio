import { SignOutIcon } from "@phosphor-icons/react/dist/ssr"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { requireUser } from "@/lib/auth"
import { LOGOUT_PATH } from "@/lib/sign-in"
import { site } from "@/lib/site"

/* Who is signed in, and the way out, for the studio's header. The first
   reads the session, so the shell renders it inside a <Suspense> boundary
   with the skeleton below as the fallback; the second reads nothing and is
   on screen at once. */

function initials(name: string | null, email: string) {
  const words = (name ?? email).trim().split(/\s+/)
  return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase()
}

/* On a phone there is room for the picture only: the name and address stay
   for screen readers. */
export async function Account() {
  const user = await requireUser(site.studioHref)
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Avatar>
        {user.picture ? <AvatarImage src={user.picture} alt="" /> : null}
        <AvatarFallback className="text-xs">{initials(user.name, user.email)}</AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-col text-sm leading-tight max-sm:sr-only">
        <span className="max-w-56 truncate font-medium">{user.name ?? user.email}</span>
        {user.name ? <span className="max-w-56 truncate text-xs text-muted-foreground">{user.email}</span> : null}
      </div>
    </div>
  )
}

export function AccountSkeleton() {
  return (
    <div className="flex items-center gap-2.5">
      <Skeleton className="size-8 shrink-0 rounded-full" />
      <div className="flex flex-col gap-1.5 max-sm:hidden">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-36" />
      </div>
    </div>
  )
}

/* A form, not a link: signing out changes something, so it is a POST, which
   a prefetch or a stray visit can never trigger. Below `md` the label does
   not fit beside the rest of the header: the icon stands for it there, and
   the label stays for screen readers. The padding is forced to nothing, or
   the button's own padding for a leading icon pushes the icon off centre. */
export function SignOut() {
  return (
    <form action={LOGOUT_PATH} method="post">
      <Button type="submit" variant="outline" className="max-md:size-8 max-md:px-0!">
        <SignOutIcon data-icon="inline-start" />
        <span className="max-md:sr-only">Sign out</span>
      </Button>
    </form>
  )
}
