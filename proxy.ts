import { NextResponse, type NextRequest } from "next/server"

import { isSessionConfigured, readSession, SESSION_COOKIE } from "@/lib/session"
import { LOGIN_PATH, loginUrl, safeReturnTo } from "@/lib/sign-in"

/* The studio needs a session before it renders; the landing page does not.

   Someone who arrives at the studio without a session goes to our /login
   page and comes back to where they were heading. Someone who already has
   a session is sent on from /login, so a stale bookmark never shows the
   sign-in page.

   This is the first check, not the only one: every page, server action and
   route handler asks lib/auth.ts again. Both ask the same function
   (readSession), so they cannot disagree. */

let warned = false

export async function proxy(request: NextRequest) {
  if (!isSessionConfigured()) {
    if (!warned) {
      warned = true
      console.warn("Firebase is not configured (see .env.example): sign-in is off.")
    }
    return NextResponse.next()
  }

  const { pathname, search, searchParams, origin } = request.nextUrl
  const session = await readSession(request.cookies.get(SESSION_COOKIE)?.value)

  if (pathname === LOGIN_PATH) {
    if (session) return NextResponse.redirect(new URL(safeReturnTo(searchParams.get("returnTo")), origin))
    return NextResponse.next()
  }

  if (!session) return NextResponse.redirect(new URL(loginUrl(pathname + search), origin))
  return NextResponse.next()
}

export const config = {
  // The sign-in page and everything under /studio. Nothing else needs to
  // know who is calling before it renders; /api asks for itself.
  matcher: ["/login", "/studio/:path*"],
}
