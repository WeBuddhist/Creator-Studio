import type { Icon } from "@phosphor-icons/react"
import { BooksIcon, PlugsConnectedIcon, SparkleIcon } from "@phosphor-icons/react/dist/ssr"

import { cn } from "@/lib/utils"

/* The announcement on the studio's home, under the tools: the library is
   coming to whatever assistant someone already writes in, over MCP. It is
   drawn as a sheet of plain text (the blueprint tokens, in the brand's
   Deep Plum, and the `blueprint-fade` utility, app/globals.css), shaded
   the way ASCII art is, since the thing is for the terminal and the chat
   window and is still on the drawing board. It is news, not a thing to do,
   so it is kept quieter than what is around it: the paper is nearly the
   page's own, the words are the size and on the edge of everything else
   here, and it says "Coming soon" the way the tools above do and offers
   nothing to press. */

/* The shading on the sheet: a field of monospace characters, blank where
   the words are and thickening toward the drawing, the way ASCII art shades
   a picture with ` .:`. It is drawn once, from a fixed seed, so every
   render agrees on every character. At 10px the columns span more than the
   page's widest column, and the block hangs from the bottom right corner,
   so what a narrow screen cuts off is the blank side; `blueprint-fade`
   then thins whatever is left under the words. */
const COLUMNS = 220
const ROWS = 32
const shades = " .:"

/* mulberry32: small, and the same number sequence everywhere. */
function seeded(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function drawSheet() {
  const next = seeded(2026)
  const rows: string[] = []
  for (let y = 0; y < ROWS; y++) {
    let row = ""
    for (let x = 0; x < COLUMNS; x++) {
      /* Mostly across, a little down: the drawing is to the right. */
      const depth = (0.7 * x) / (COLUMNS - 1) + (0.3 * y) / (ROWS - 1)
      const shade = depth + (next() - 0.5) * 0.5
      row += shades[shade < 0.5 ? 0 : shade < 0.78 ? 1 : 2]
    }
    rows.push(row)
  }
  return rows.join("\n")
}

const sheet = drawSheet()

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
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden blueprint-fade">
        <pre className="absolute right-0 bottom-0 font-mono text-[10px] leading-3 text-blueprint-ink/40 select-none">
          {sheet}
        </pre>
      </div>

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
