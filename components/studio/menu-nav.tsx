"use client"

import { Suspense, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { studioTools } from "@/components/studio/tools"
import { cn } from "@/lib/utils"

/* The studio's menu: the tools as a column of large links beside a ruler.
   The ruler's marks swell around one row, the one under the pointer or the
   keyboard's focus, and otherwise the page you are on. So at rest it says
   where you are, and it follows you as you choose where to go.

   Which page is current comes from the URL, which under Cache Components
   is not known while the shell is prerendered for a page with a dynamic
   segment. That read sits behind its own boundary; the fallback is the
   same menu with the ruler at rest. */

const items: { id: string; name: string; href?: string }[] = [
  { id: "home", name: "Home", href: "/studio" },
  ...studioTools.map((tool) => ({ id: tool.id, name: tool.name, href: tool.href })),
]

/** One row, and the ruler's marks: four to a row, so one sits at each row's middle. */
const ROW = 60
const TICK = 15
/** A mark at rest, as a share of its full length. */
const REST = 0.55
/** How far the swell reaches either side of its centre, in pixels. */
const REACH = 20

export function MenuNav({ onNavigate }: { onNavigate: () => void }) {
  return (
    <Suspense fallback={<MenuItems pathname={null} onNavigate={onNavigate} />}>
      <CurrentMenuItems onNavigate={onNavigate} />
    </Suspense>
  )
}

function CurrentMenuItems({ onNavigate }: { onNavigate: () => void }) {
  return <MenuItems pathname={usePathname()} onNavigate={onNavigate} />
}

function isCurrent(pathname: string | null, href: string) {
  if (!pathname) return false
  // Home is only itself; a tool is itself and everything under it.
  return href === "/studio" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
}

function MenuItems({ pathname, onNavigate }: { pathname: string | null; onNavigate: () => void }) {
  const [active, setActive] = useState<number | null>(null)
  const current = items.findIndex((item) => item.href && isCurrent(pathname, item.href))
  const marked = active ?? (current === -1 ? null : current)

  return (
    <ul className="relative" style={{ height: items.length * ROW }}>
      <Ruler rows={items.length} row={marked} />
      {items.map((item, index) => (
        <li key={item.id} className="flex h-15 items-center pl-17">
          {item.href ? (
            <Link
              href={item.href}
              aria-current={index === current ? "page" : undefined}
              data-active={index === active || undefined}
              onClick={onNavigate}
              // A touch leaves no pointer behind, so only a mouse or pen marks a row.
              onPointerEnter={(event) => event.pointerType !== "touch" && setActive(index)}
              onPointerLeave={() => setActive((now) => (now === index ? null : now))}
              // Only the keyboard's focus marks a row. Opening the menu with the
              // pointer also moves focus in, and that should leave the ruler at rest.
              onFocus={(event) => event.currentTarget.matches(":focus-visible") && setActive(index)}
              onBlur={() => setActive((now) => (now === index ? null : now))}
              className="text-xl font-medium outline-offset-4 outline-primary-foreground transition-opacity duration-150 focus-visible:outline-2 data-active:opacity-60"
            >
              {item.name}
            </Link>
          ) : (
            <span aria-disabled="true" className="flex items-baseline gap-2 text-xl font-medium opacity-50">
              {item.name}
              <span className="text-xs font-normal">Soon</span>
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

/* Each mark's length is set on the mark itself, from how far it is from
   the marked row's middle, and eases to it. Only `transform` changes, so
   the swell moving from row to row costs no layout. */
function Ruler({ rows, row }: { rows: number; row: number | null }) {
  const centre = row === null ? null : row * ROW + ROW / 2
  return (
    <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-14">
      {Array.from({ length: (rows * ROW) / TICK + 1 }, (_, index) => {
        const y = index * TICK
        const swell = centre === null ? 0 : Math.exp(-(((y - centre) / REACH) ** 2))
        return (
          <span
            key={index}
            style={{ top: y, transform: `scaleX(${(REST + (1 - REST) * swell).toFixed(3)})` }}
            className={cn(
              "absolute left-0 h-px w-full origin-left bg-primary-foreground/50",
              "motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out-strong",
            )}
          />
        )
      })}
    </div>
  )
}
