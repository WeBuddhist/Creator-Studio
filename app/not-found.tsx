import type { Metadata } from "next"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { Logo } from "@/components/home/logo"
import { site } from "@/lib/site"

export const metadata: Metadata = { title: `Page not found · ${site.name}` }

/* Any address the site does not have. Next sends this file along with
   every page, so it stays a Server Component with plain links. */
export default function NotFound() {
  return (
    <>
      <header className="mx-auto flex h-16 w-full max-w-6xl shrink-0 items-center px-5 sm:px-8">
        <Link href="/" aria-label={`${site.name} home`} className="outline-offset-4 outline-primary focus-visible:outline-2">
          <Logo />
        </Link>
      </header>
      <main
        id="content"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 px-5 py-10 outline-none sm:px-8"
      >
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-heading font-semibold tracking-tight text-balance">This page does not exist</h1>
          <p className="text-base leading-relaxed text-pretty text-muted-foreground">
            The address may be mistyped, or the page may have moved. Both of these still work.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button render={<Link href="/" />} nativeButton={false}>
            Go to the home page
          </Button>
          <Button variant="outline" render={<Link href={site.studioHref} />} nativeButton={false}>
            Open the studio
          </Button>
        </div>
      </main>
    </>
  )
}
