import { Suspense } from "react"
import Link from "next/link"
import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr"

import { Skeleton } from "@/components/ui/skeleton"
import { studioTools } from "@/components/studio/tools"
import { requireUser } from "@/lib/auth"
import { site } from "@/lib/site"
import { cn } from "@/lib/utils"

/* The studio's home: the five tools, and which of them can be opened. */
export default function StudioPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-5 py-10 sm:px-8">
      <div className="flex flex-col gap-2">
        {/* The session is request data, so the greeting streams in behind a boundary. */}
        <Suspense fallback={<Skeleton className="h-8 w-64" />}>
          <Greeting />
        </Suspense>
        <p className="text-sm text-muted-foreground">
          Five tools take a teaching from the source text to every screen. Publish is the first to open.
        </p>
      </div>

      <ul className="grid grid-cols-1 gap-px border bg-border sm:grid-cols-2 lg:grid-cols-3">
        {studioTools.map((tool) => {
          const body = (
            <>
              <tool.icon className="size-5 text-primary" />
              <span className="flex items-center gap-2 text-sm font-medium">
                {tool.title}
                {tool.href ? null : <span className="text-xs font-normal text-muted-foreground">Coming soon</span>}
              </span>
              <span className="text-sm leading-relaxed text-pretty text-muted-foreground">{tool.description}</span>
              {tool.href ? (
                <span className="mt-auto flex items-center gap-1 pt-2 text-sm font-medium text-primary">
                  Open
                  <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              ) : null}
            </>
          )
          const cell = "flex h-full flex-col gap-2 bg-background p-5"
          return (
            <li key={tool.id}>
              {tool.href ? (
                <Link
                  href={tool.href}
                  className={cn(cell, "group -outline-offset-2 outline-primary hover:bg-muted/50 focus-visible:outline-2")}
                >
                  {body}
                </Link>
              ) : (
                <div className={cn(cell, "opacity-70")}>{body}</div>
              )}
            </li>
          )
        })}
        {/* Five tools leave one cell over in a grid of two or three columns; fill it, so the grid's own colour does not show as a block. */}
        <li aria-hidden className="bg-background max-sm:hidden" />
      </ul>
    </main>
  )
}

async function Greeting() {
  const user = await requireUser(site.studioHref)
  const first = user.name?.trim().split(/\s+/)[0]
  return <h1 className="text-2xl font-semibold tracking-tight">{first ? `Welcome, ${first}` : "Welcome"}</h1>
}
