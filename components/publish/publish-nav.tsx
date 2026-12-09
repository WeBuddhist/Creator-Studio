"use client"

import { Suspense } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { cn } from "@/lib/utils"

const links = [
  { href: "/studio/publish", label: "Post" },
  { href: "/studio/publish/gallery", label: "Gallery" },
  { href: "/studio/publish/accounts", label: "Accounts" },
]

/* The publisher's three places: where a post is written, the gallery of
   what has been written (as a list or on a calendar), and the accounts it
   can go to. Which is current comes from the URL, read behind its own
   boundary for the same reason as the studio menu
   (components/studio/menu-nav.tsx); the fallback is the links unmarked. */
export function PublishNav() {
  return (
    <Suspense fallback={<NavLinks pathname={null} />}>
      <CurrentNavLinks />
    </Suspense>
  )
}

function CurrentNavLinks() {
  return <NavLinks pathname={usePathname()} />
}

function NavLinks({ pathname }: { pathname: string | null }) {
  // The last that fits, so the gallery's pages are not taken for "Post"; a post's own page is.
  const current = links.findLast((link) => pathname === link.href || pathname?.startsWith(`${link.href}/`))?.href
  return (
    <nav aria-label="Publish" className="flex gap-1 border-b">
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          aria-current={link.href === current ? "page" : undefined}
          className={cn(
            "-mb-px border-b-2 border-transparent px-3 py-2 text-sm text-muted-foreground -outline-offset-2 outline-primary transition-colors duration-150 hover:text-foreground focus-visible:outline-2",
            "aria-[current=page]:border-primary aria-[current=page]:font-medium aria-[current=page]:text-foreground",
          )}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  )
}
