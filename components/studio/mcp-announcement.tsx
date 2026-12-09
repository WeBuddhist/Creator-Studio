import type { Icon } from "@phosphor-icons/react"
import { BooksIcon, PlugsConnectedIcon, SparkleIcon } from "@phosphor-icons/react/dist/ssr"

import { cn } from "@/lib/utils"

/* The announcement on the studio's home, under the tools: the library is
   coming to whatever assistant someone already writes in, over MCP. It is
   drawn as a drafting sheet (the blueprint tokens and the `blueprint-grid`
   utility, app/globals.css), since the thing is still on the drawing board.
   It is news, not a thing to do, so it is kept quieter than what is around
   it: the paper is nearly the page's own, the words are the size and on the
   edge of everything else here, and it says "Coming soon" the way the tools
   above do and offers nothing to press. */

/* The drawing beside the words: the library, the connection, the assistant.
   The middle one is inked in, since the connection is the point. */
const parts: { icon: Icon; label: string; inked?: boolean }[] = [
  { icon: BooksIcon, label: "Library" },
  { icon: PlugsConnectedIcon, label: "MCP", inked: true },
  { icon: SparkleIcon, label: "Assistant" },
]

const note = "font-mono text-xs tracking-widest text-blueprint-ink uppercase"

export function McpAnnouncement() {
  return (
    <section
      aria-labelledby="mcp-title"
      className="relative isolate flex flex-col gap-8 border border-blueprint-line bg-blueprint p-5 sm:flex-row sm:items-center sm:justify-between sm:py-8"
    >
      <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 blueprint-grid" />

      <div className="flex flex-col gap-2">
        <p className={note}>MCP server</p>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 id="mcp-title" className="font-heading text-2xl font-semibold tracking-tight">
            WeBuddhist MCP
          </h2>
          <span className="text-xs text-muted-foreground">Coming soon</span>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-pretty text-muted-foreground">
          Connect the WeBuddhist library to the assistant you already write in, and search the texts, with their
          sources, without leaving the conversation.
        </p>
      </div>

      {/* A picture only: the heading and the line under it say it all. Each
          box sits in the middle of a wider column that holds its label, so
          the dashed line between two boxes reaches into both columns. */}
      <ol aria-hidden className="flex shrink-0 items-start self-center text-blueprint-ink">
        {parts.map((part, index) => (
          <li key={part.label} className="flex items-start">
            {index > 0 ? <span className="-mx-4 mt-6 w-14 border-t border-dashed border-blueprint-ink/60 lg:w-20" /> : null}
            <span className="flex w-20 flex-col items-center gap-2.5">
              <span
                className={cn(
                  "flex size-12 items-center justify-center border border-blueprint-ink/70",
                  part.inked ? "bg-blueprint-ink text-blueprint" : "bg-blueprint"
                )}
              >
                <part.icon className="size-6" />
              </span>
              <span className={note}>{part.label}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
