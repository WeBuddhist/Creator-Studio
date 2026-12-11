"use client"

import { Suspense } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { LogoMark } from "@/components/home/logo"
import { studioTools } from "@/components/studio/tools"
import { site } from "@/lib/site"
import { cn } from "@/lib/utils"

/* The studio's way around: a bar floating over the foot of every page, with
   the mark, which leads home, and the five tools in the order a piece of
   work moves through them. On a phone it spans the screen with each name
   under its icon; from `sm` up it is as wide as what it holds. It is drawn
   as a plate: a frame inside a frame, the tools ruled apart with dashes.

   The page you are on is the cell with the tint, and its icon is filled. A
   tool that is not built yet is dimmed and says so when pointed at.

   Which page is current comes from the URL, which under Cache Components is
   not known while the shell is prerendered for a page with a dynamic
   segment. That read sits behind its own boundary; the fallback is the same
   bar with nothing marked. */

export function Dock() {
  return (
    <Suspense fallback={<DockItems pathname={null} />}>
      <CurrentDockItems />
    </Suspense>
  )
}

function CurrentDockItems() {
  return <DockItems pathname={usePathname()} />
}

function isCurrent(pathname: string | null, href: string) {
  if (!pathname) return false
  // Home is only itself; a tool is itself and everything under it.
  return href === site.studioHref ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
}

const cell =
  "relative flex h-12 flex-col items-center justify-center gap-0.5 px-1 text-[0.6875rem] font-medium sm:h-10 sm:flex-row sm:gap-2 sm:px-3 sm:text-sm"

const link =
  "text-muted-foreground -outline-offset-2 outline-primary transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 active:translate-y-px aria-[current=page]:bg-foreground/10 aria-[current=page]:text-foreground"

export function DockItems({ pathname }: { pathname: string | null }) {
  const home = isCurrent(pathname, site.studioHref)
  return (
    // The strip the bar floats in spans the screen but takes no clicks: only
    // the bar does. app/globals.css finds it by `data-studio-dock`, to keep
    // what the page scrolls to clear of it.
    <nav
      aria-label="Studio"
      data-studio-dock
      className="pointer-events-none fixed inset-x-2 bottom-2 z-40 flex justify-center sm:inset-x-4 sm:bottom-4"
    >
      {/* Two frames, one inside the other, with a sliver of the bar between them. */}
      <div className="pointer-events-auto w-full max-w-md border bg-popover p-1 text-popover-foreground shadow-lg sm:w-auto sm:max-w-none">
        <ul className="flex border">
          <li className="flex">
            <Link
              href={site.studioHref}
              aria-label="Home"
              aria-current={home ? "page" : undefined}
              className={cn(link, "flex w-12 items-center justify-center sm:w-10")}
            >
              <LogoMark className="size-7" />
            </Link>
          </li>
          {studioTools.map((tool, index) => {
            const current = tool.href ? isCurrent(pathname, tool.href) : false
            return (
              // A solid rule between the way home and the tools, a dashed one between one tool and the next.
              <li key={tool.id} className={cn("flex min-w-0 flex-1 border-l sm:flex-none", index > 0 && "border-dashed")}>
                {tool.href ? (
                  <Link href={tool.href} aria-current={current ? "page" : undefined} className={cn(cell, link, "w-full")}>
                    <tool.icon
                      aria-hidden
                      weight={current ? "fill" : "regular"}
                      className={cn("size-5 shrink-0 sm:size-4", current && "text-primary")}
                    />
                    {tool.name}
                  </Link>
                ) : (
                  <span aria-disabled="true" className={cn(cell, "group/soon w-full cursor-default text-muted-foreground")}>
                    {/* Each dimmed on its own, so the note above them stays at full strength. */}
                    <tool.icon aria-hidden className="size-5 shrink-0 opacity-50 sm:size-4" />
                    <span className="opacity-50">{tool.name}</span>
                    <span className="sr-only">, coming soon</span>
                    <span
                      aria-hidden
                      className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 border bg-popover px-2 py-1 text-xs font-normal whitespace-nowrap text-popover-foreground opacity-0 shadow-md transition-opacity duration-150 group-hover/soon:opacity-100"
                    >
                      Coming soon
                    </span>
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </nav>
  )
}
