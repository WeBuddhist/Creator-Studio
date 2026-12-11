import type { ReactNode } from "react"
import Link from "next/link"

import { LogoMark } from "@/components/home/logo"
import { SignOut } from "@/components/studio/account"
import { Appearance } from "@/components/studio/appearance"
import { Dock } from "@/components/studio/dock"
import { legal, site } from "@/lib/site"

/* The studio's frame, from the top: a header with the name on one side and,
   on the other, who is signed in, the appearance and the way out; the page;
   a footer with the legal pages; and the dock, the way around, floating over
   the foot of it all (components/studio/dock.tsx).

   The header, the page and the footer share one column, the widest the
   studio uses, so the logo and the body have the same left edge on every
   page. */
type Props = {
  /** Who is signed in, for the header. Rendered on the server, behind its own boundary. */
  account: ReactNode
  children: ReactNode
}

export function StudioShell({ account, children }: Props) {
  return (
    <div className="flex min-h-svh flex-1 flex-col bg-background">
      <header className="mx-auto flex h-20 w-full max-w-6xl shrink-0 items-center justify-between gap-4 px-5 sm:px-8">
        <Link
          href={site.studioHref}
          aria-label={`${site.name} home`}
          className="flex shrink-0 items-center gap-2 text-sm font-semibold outline-offset-4 outline-primary focus-visible:outline-2"
        >
          <LogoMark />
          {/* On a narrow phone the name does not fit beside the controls: the mark stands for it. */}
          <span className="max-[26rem]:sr-only">{site.name}</span>
        </Link>
        {/* The account is first, so its width, which is not known until the
            session is read, never moves the controls after it. */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          {account}
          <div className="flex shrink-0 items-center gap-2">
            <Appearance />
            <SignOut />
          </div>
        </div>
      </header>

      {/* Fixed to the foot of the screen, but here in the page's order: the
          keyboard reaches the way around before the page, not after all of it. */}
      <Dock />

      {/* Where "Skip to content" lands, past the header and the dock. */}
      <div id="content" tabIndex={-1} className="flex flex-1 flex-col outline-none">
        {children}
      </div>

      {/* YouTube's rules ask that the privacy policy be within reach at all
          times, not only on the way in. The space under it is the dock's: at
          the end of the page nothing is left beneath the bar. */}
      <footer className="mx-auto w-full max-w-6xl shrink-0 px-5 pb-24 sm:px-8">
        <div className="flex flex-col gap-3 border-t py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <p>© 2026 {site.name}</p>
          <nav aria-label="Legal">
            <ul className="flex flex-wrap items-center gap-x-6 gap-y-2">
              {legal.pages.map((page) => (
                <li key={page.href}>
                  <a
                    href={page.href}
                    className="outline-offset-4 outline-primary transition-colors duration-150 hover:text-foreground focus-visible:outline-2"
                  >
                    {page.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </footer>
    </div>
  )
}
