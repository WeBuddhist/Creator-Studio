import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { Logo } from "@/components/home/logo"
import { requireUser } from "@/lib/auth"
import { LOGOUT_PATH } from "@/lib/auth0"
import { site } from "@/lib/site"

export const metadata: Metadata = {
  title: `Studio — ${site.name}`,
  robots: { index: false },
}

/* A placeholder until the studio is built: it proves the sign-in round trip
   and shows who came back from it. The proxy has already turned away anyone
   without a session; the page checks again because it is the page, not the
   proxy, that decides what a person may see. */
export default function StudioPage() {
  return (
    <main className="flex flex-1 flex-col">
      <header className="flex h-16 shrink-0 items-center px-5 sm:px-8">
        <Link
          href="/"
          aria-label={`${site.name} home`}
          className="outline-offset-4 outline-primary focus-visible:outline-2"
        >
          <Logo />
        </Link>
      </header>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-5 pb-16 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">The studio is on its way</h1>
        {/* The session is request data, so it streams in behind a boundary. */}
        <Suspense fallback={<p className="text-sm text-muted-foreground">Checking who is signed in…</p>}>
          <SignedInAs />
        </Suspense>
      </div>
    </main>
  )
}

async function SignedInAs() {
  const user = await requireUser(site.studioHref)
  return (
    <>
      <p className="text-sm text-muted-foreground">
        Signed in as {user.name ? `${user.name} (${user.email})` : user.email}
      </p>
      {/* A plain link: the SDK's route is not a page, so it must not be prefetched. */}
      <Button variant="outline" render={<a href={LOGOUT_PATH} />} nativeButton={false} className="mt-3">
        Sign out
      </Button>
    </>
  )
}
