import { ArrowSquareOutIcon, SignOutIcon } from "@phosphor-icons/react/dist/ssr"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Skeleton } from "@/components/ui/skeleton"
import { requireUser } from "@/lib/auth"
import { LOGOUT_PATH } from "@/lib/sign-in"
import { legal, site } from "@/lib/site"

/* Who is signed in, and the way out, at the foot of the menu. It reads the
   session, so the layout renders it inside a <Suspense> boundary with the
   skeleton below as the fallback. */

function initials(name: string | null, email: string) {
  const words = (name ?? email).trim().split(/\s+/)
  return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase()
}

const link =
  "flex items-center gap-2 text-sm outline-offset-4 outline-primary-foreground transition-opacity duration-150 hover:opacity-60 focus-visible:outline-2"

const small =
  "opacity-70 outline-offset-4 outline-primary-foreground transition-opacity duration-150 hover:opacity-100 focus-visible:outline-2"

export async function Account() {
  const user = await requireUser(site.studioHref)
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <Avatar className="size-9">
          {user.picture ? <AvatarImage src={user.picture} alt="" /> : null}
          <AvatarFallback className="text-foreground">{initials(user.name, user.email)}</AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-col text-sm leading-tight">
          <span className="truncate font-medium">{user.name ?? user.email}</span>
          {user.name ? <span className="truncate opacity-70">{user.email}</span> : null}
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <a href="https://buddhistcreators.com" target="_blank" rel="noreferrer" className={link}>
          <ArrowSquareOutIcon className="size-4" />
          Buddhist Creators
        </a>
        {/* YouTube's rules ask that the privacy policy be within reach at
            all times, not only on the way in. */}
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {legal.pages.map((page) => (
            <a key={page.href} href={page.href} className={small}>
              {page.label}
            </a>
          ))}
        </p>
        {/* A form, not a link: signing out changes something, so it is a
            POST, which a prefetch or a stray visit can never trigger. */}
        <form action={LOGOUT_PATH} method="post">
          <button type="submit" className={`${link} cursor-pointer`}>
            <SignOutIcon className="size-4" />
            Sign out
          </button>
        </form>
      </div>
    </div>
  )
}

export function AccountSkeleton() {
  return (
    <div className="flex items-center gap-3">
      <Skeleton className="size-9 shrink-0 rounded-full bg-primary-foreground/20" />
      <div className="flex flex-1 flex-col gap-1.5">
        <Skeleton className="h-3 w-24 bg-primary-foreground/20" />
        <Skeleton className="h-3 w-36 bg-primary-foreground/20" />
      </div>
    </div>
  )
}
