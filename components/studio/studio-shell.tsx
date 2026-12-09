"use client"

import { useCallback, useRef, useState, type ReactNode } from "react"
import { flushSync } from "react-dom"
import Link from "next/link"
import { ListIcon } from "@phosphor-icons/react"

import { Button } from "@/components/ui/button"
import { Logo, LogoMark } from "@/components/home/logo"
import { Appearance } from "@/components/studio/appearance"
import { MenuNav } from "@/components/studio/menu-nav"
import { site } from "@/lib/site"

const MENU_ID = "studio-menu"

type Props = {
  /** Who is signed in, for the foot of the menu. Rendered on the server. */
  account: ReactNode
  children: ReactNode
}

/* The studio's frame. The page is a sheet lying on top of the menu: the
   "Menu" tab on its edge slides the sheet aside, and the menu is what was
   underneath. Nothing but the sheet moves, and it moves with `transform`
   alone, so opening the menu never lays the page out again.

   While the menu is open the page is still in view but set aside: it is
   inert, and a click anywhere on it puts it back. Escape does the same and
   returns focus to the tab that opened the menu. */
export function StudioShell({ account, children }: Props) {
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLElement>(null)
  const opener = useRef<HTMLElement | null>(null)

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false)
    if (restoreFocus) opener.current?.focus({ preventScroll: true })
  }, [])

  function toggle(trigger: HTMLElement) {
    if (open) return close(true)
    opener.current = trigger
    // The menu has to be on the page, and no longer inert, before it can take focus.
    flushSync(() => setOpen(true))
    // Into the menu, at the page you are on. Two lookups, not one selector
    // list: a list matches in document order, which is always the first link.
    const links = menu.current
    const target =
      links?.querySelector<HTMLElement>('a[aria-current="page"]') ?? links?.querySelector<HTMLElement>("a[href]")
    target?.focus({ preventScroll: true })
  }

  // Given to the scrim below, which is on the page for exactly as long as
  // the menu is open: Escape is listened for from when it appears until it
  // goes. On the window, so it works wherever focus happens to be.
  const listenForEscape = useCallback(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close(true)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [close])

  return (
    <div
      data-open={open}
      className="group/shell relative isolate flex min-h-svh flex-1 overflow-x-clip bg-background [--menu-w:min(20rem,85vw)]"
    >
      {/* The menu. Hidden outright when shut, after the sheet has finished
          sliding back over it: the change has a delay and no duration, so on
          opening it is visible at once and focus can move into it. */}
      <nav
        id={MENU_ID}
        ref={menu}
        aria-label="Studio"
        inert={!open}
        className="invisible fixed inset-y-0 left-0 flex w-(--menu-w) flex-col overflow-y-auto overscroll-contain bg-primary text-primary-foreground transition-[visibility] delay-350 duration-0 group-data-[open=true]/shell:visible group-data-[open=true]/shell:delay-0 motion-reduce:delay-0"
      >
        <div className="flex h-20 shrink-0 items-center px-8">
          <LogoMark tone="white" />
        </div>
        <div className="px-8 pt-4 pb-10">
          <MenuNav onNavigate={() => close(false)} />
        </div>
        <div className="mt-auto flex flex-col gap-8 p-8">
          <Appearance />
          {account}
        </div>
      </nav>

      {/* The sheet. Slower out than back: opening is the deliberate act. */}
      <div className="relative z-10 flex min-w-0 flex-1 bg-background transition-transform duration-350 ease-drawer group-data-[open=true]/shell:translate-x-(--menu-w) group-data-[open=true]/shell:duration-450 motion-reduce:transition-none">
        <div className="hidden w-12 shrink-0 border-r md:block">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={MENU_ID}
            onClick={(event) => toggle(event.currentTarget)}
            className="sticky top-6 mt-6 ml-1.5 flex h-28 w-[calc(100%-0.375rem)] items-center justify-center rounded-l-xl border border-r-0 text-xs font-semibold tracking-widest text-muted-foreground uppercase -outline-offset-2 outline-primary transition-colors duration-150 hover:bg-primary/10 hover:text-primary focus-visible:outline-2 aria-expanded:bg-primary/10 aria-expanded:text-primary"
          >
            {/* Set on its side, reading upwards, like the spine of a book. */}
            <span className="rotate-180 [writing-mode:vertical-rl]">Menu</span>
          </button>
        </div>

        <div className="relative flex min-w-0 flex-1 flex-col">
          {/* The logo stands on the pages' own column, not the sheet's edge:
              the widest column the studio uses, so the logo and the body
              share a left edge on the home and publish pages. */}
          <header className="mx-auto flex h-20 w-full max-w-6xl shrink-0 items-center justify-between gap-4 px-5 sm:px-8">
            <Link
              href={site.studioHref}
              aria-label={`${site.name} home`}
              onClick={() => close(false)}
              className="outline-offset-4 outline-primary focus-visible:outline-2"
            >
              <Logo />
            </Link>
            <Button
              variant="outline"
              size="sm"
              aria-expanded={open}
              aria-controls={MENU_ID}
              onClick={(event) => toggle(event.currentTarget)}
              className="md:hidden"
            >
              <ListIcon data-icon="inline-start" />
              Menu
            </Button>
          </header>
          {/* Where "Skip to content" lands, past the menu tab and the header. */}
          <div id="content" tabIndex={-1} inert={open} className="flex flex-1 flex-col outline-none">
            {children}
          </div>
          {/* For the pointer only: the keyboard has Escape and the tab. */}
          {open ? <div ref={listenForEscape} aria-hidden onClick={() => close(false)} className="absolute inset-0" /> : null}
        </div>
      </div>
    </div>
  )
}
