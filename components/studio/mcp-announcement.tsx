import type { Icon } from "@phosphor-icons/react"
import { BooksIcon, PlugsConnectedIcon, SparkleIcon } from "@phosphor-icons/react/dist/ssr"

import { cn } from "@/lib/utils"

/* The announcement on the studio's home, under the tools: the library is
   coming to whatever assistant someone already writes in, over MCP. It is
   drawn as a drafting sheet (the `blueprint-grid` utility, app/globals.css),
   since the thing is still on the drawing board: the sheet says "Coming
   soon" and offers nothing to press. The sheet is the same blue in the
   light and the dark appearance. */

/* The drawing under the words: the library, the connection, the assistant.
   The middle one is filled in, since the connection is the point. */
const parts: { icon: Icon; label: string; filled?: boolean }[] = [
  { icon: BooksIcon, label: "Library" },
  { icon: PlugsConnectedIcon, label: "MCP", filled: true },
  { icon: SparkleIcon, label: "Assistant" },
]

const note = "font-mono text-xs tracking-widest text-white/70 uppercase"

export function McpAnnouncement() {
  return (
    <section
      aria-labelledby="mcp-title"
      className="relative isolate flex flex-col overflow-hidden bg-blueprint blueprint-grid px-5 pt-6 pb-12 text-white sm:px-8 sm:pb-16"
    >
      {/* The sheet's own border, a little in from its edge, as on a drawing. */}
      <span aria-hidden className="pointer-events-none absolute inset-2.5 -z-10 border border-white/30" />

      <p className={cn(note, "flex items-center justify-between gap-4")}>
        <span>MCP server</span>
        <span>Coming soon</span>
      </p>

      <div className="mt-12 flex flex-col items-center text-center sm:mt-16">
        <h2
          id="mcp-title"
          className="font-heading text-4xl font-medium tracking-tighter text-balance sm:text-6xl lg:text-7xl"
        >
          WeBuddhist MCP
        </h2>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-pretty text-white/80 sm:mt-5 sm:text-lg">
          Connect the WeBuddhist library to the assistant you already write in, and search the texts, with their
          sources, without leaving the conversation.
        </p>

        {/* A picture only: the heading and the line under it say it all. Each
            box sits in the middle of a wider column that holds its label, so
            the dashed line between two boxes reaches into both columns. */}
        <ol aria-hidden className="mt-10 flex items-start justify-center sm:mt-12">
          {parts.map((part, index) => (
            <li key={part.label} className="flex items-start">
              {index > 0 ? <span className="-mx-4 mt-6 w-14 border-t border-dashed border-white/60 sm:w-32" /> : null}
              <span className="flex w-20 flex-col items-center gap-2.5">
                <span
                  className={cn(
                    "flex size-12 items-center justify-center border border-white/70",
                    part.filled ? "bg-white text-blueprint" : "bg-blueprint"
                  )}
                >
                  <part.icon className="size-6" />
                </span>
                <span className={note}>{part.label}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
