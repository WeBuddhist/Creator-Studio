import type { ReactNode } from "react"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { Logo } from "@/components/home/logo"
import { legal, site } from "@/lib/site"

/* The privacy policy, the terms and the deletion instructions. Public and
   the same for everyone, so they are prerendered: nothing here reads the
   session, and the proxy does not gate them. Google's and Meta's reviewers
   open these addresses signed out. */

const link = "outline-offset-4 outline-primary transition-colors duration-150 hover:text-foreground focus-visible:outline-2"

export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="flex h-16 shrink-0 items-center gap-6 border-b px-5 sm:px-8">
        <Link href="/" aria-label={`${site.name} home`} className="outline-offset-4 outline-primary focus-visible:outline-2">
          <Logo />
        </Link>
        <Button
          // A plain link, as on the home page: the studio has to load as a page.
          render={<a href={site.studioHref} />}
          nativeButton={false}
          variant="outline"
          className="ml-auto"
        >
          Open the studio
        </Button>
      </header>
      <main id="content" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <footer className="border-t">
        <nav aria-label="Legal" className="mx-auto max-w-3xl px-5 py-6 sm:px-8">
          <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <li>
              <Link href="/" className={link}>
                Home
              </Link>
            </li>
            {legal.pages.map((page) => (
              <li key={page.href}>
                <Link href={page.href} className={link}>
                  {page.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </footer>
    </>
  )
}
