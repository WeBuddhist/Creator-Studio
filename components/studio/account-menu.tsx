"use client"

import { useRef, type ReactNode } from "react"
import { CaretDownIcon, SignOutIcon } from "@phosphor-icons/react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { LOGOUT_PATH } from "@/lib/sign-in"

/* The account in the studio's header is a button: it opens a menu, and the
   way out is in it. What the button shows (the picture, the name, the
   address) is the server's, handed in as children
   (components/studio/account.tsx).

   Signing out changes something, so it is a form and a POST, which a
   prefetch or a stray visit can never trigger. The form is beside the menu,
   not in it: the menu's items leave the page when it closes, and a form
   that has left the page cannot be sent. */
export function AccountMenu({ children }: { children: ReactNode }) {
  const signOut = useRef<HTMLFormElement>(null)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger className="flex min-w-0 cursor-pointer items-center gap-2.5 p-1 text-left outline-offset-2 outline-primary transition-colors duration-150 hover:bg-muted focus-visible:outline-2 data-popup-open:bg-muted sm:pr-2">
          {children}
          <CaretDownIcon className="size-3.5 shrink-0 text-muted-foreground max-sm:hidden" aria-hidden />
        </DropdownMenuTrigger>
        {/* Under the button's right edge, and no narrower than a phone's
            picture-only button would make it. */}
        <DropdownMenuContent align="end" className="min-w-40">
          <DropdownMenuItem onClick={() => signOut.current?.requestSubmit()}>
            <SignOutIcon />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <form ref={signOut} action={LOGOUT_PATH} method="post" hidden />
    </>
  )
}
