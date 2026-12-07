import { NextResponse, type NextRequest } from "next/server"

import {
  getAuth0,
  isAuth0Configured,
  isUsableSession,
  LOGIN_PATH,
  loginUrl,
  quietLoginUrl,
  safeReturnTo,
} from "@/lib/auth0"

/* The Auth0 SDK's middleware serves /auth/* and keeps the session cookie
   rolling. On top of that, the studio itself needs a session before it
   renders; the landing page does not.

   Someone who arrives at the studio without a session is first sent to
   Auth0 quietly. If they are signed in on buddhistcreators.com they come
   straight back with a session; if not, the callback puts them on our
   /login page (lib/auth0.ts). Someone who already has a session is sent on
   from /login, so a stale bookmark never shows the sign-in page. */

const REQUIRES_SESSION = [/^\/studio(?:\/|$)/]

let warned = false

/** A page load, as opposed to a request the page's own script makes. Only
    a page load can follow a redirect to another site, so only it is sent
    to Auth0. Browsers say which it is; without the header, Next's own
    marker for a script request decides. */
function isPageLoad(request: NextRequest) {
  const mode = request.headers.get("sec-fetch-mode")
  if (mode) return mode === "navigate"
  return request.method === "GET" && !request.headers.has("rsc")
}

export async function proxy(request: NextRequest) {
  if (!isAuth0Configured()) {
    if (!warned) {
      warned = true
      console.warn("Auth0 is not configured (see .env.example): sign-in is off.")
    }
    return NextResponse.next()
  }

  const auth0 = getAuth0()
  const response = await auth0.middleware(request)
  const { pathname, search, searchParams, origin } = request.nextUrl

  if (pathname.startsWith("/auth")) return response

  if (pathname === LOGIN_PATH) {
    const session = await auth0.getSession(request)
    if (isUsableSession(session)) {
      return NextResponse.redirect(new URL(safeReturnTo(searchParams.get("returnTo")), origin))
    }
    return response
  }

  if (REQUIRES_SESSION.some((pattern) => pattern.test(pathname))) {
    const session = await auth0.getSession(request)
    if (isUsableSession(session)) return response
    const returnTo = pathname + search
    // No session at all: ask Auth0 quietly first. A session the studio will
    // not accept goes straight to the sign-in page; asking again would only
    // bring the same one back.
    const next = !session && isPageLoad(request) ? quietLoginUrl(returnTo) : loginUrl(returnTo)
    return NextResponse.redirect(new URL(next, origin))
  }

  return response
}

export const config = {
  matcher: [
    // Everything except Next's own assets and the public files.
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:png|jpg|jpeg|webp|svg|ico|txt|xml)$).*)",
  ],
}
