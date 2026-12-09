import { cookies } from "next/headers"

import { isFromThisSite, SESSION_COOKIE, sessionCookieOptions } from "@/lib/session"

/* Ends the session: the "Sign out" form posts here. It drops the studio's
   cookie and nothing more. The person's Firebase account is shared with
   the WeBuddhist apps, and signing out of the studio must not sign them
   out there (lib/session.ts).

   Open to anyone on purpose: signing out needs no proof of who you are,
   only that our own page asked. */
export async function POST(request: Request) {
  if (!isFromThisSite(request)) return new Response(null, { status: 403 })
  ;(await cookies()).set(SESSION_COOKIE, "", sessionCookieOptions(0))
  // 303: the browser follows with a GET, to the landing page.
  return new Response(null, { status: 303, headers: { Location: "/" } })
}
