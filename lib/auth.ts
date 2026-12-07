import { cache } from "react"
import { redirect } from "next/navigation"
import { connection } from "next/server"

import { getAuth0, isAuth0Configured, isUsableSession, loginUrl } from "@/lib/auth0"

/* The one place that reads the Auth0 session. Pages, server actions and
   route handlers ask here who is calling. With Cache Components on, the
   session is request data, so a component that calls these sits inside a
   <Suspense> boundary. */

export type SessionUser = {
  /** Auth0's `sub`, e.g. "google-oauth2|1234". The same value the main
      site stores in users.auth0_sub, so it is the key that joins the two. */
  sub: string
  email: string
  name: string | null
  picture: string | null
}

/** The signed-in person, or null. Deduplicated per request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // Who is calling is only known at request time. Saying so first keeps a
  // build without the Auth0 variables from prerendering "nobody is signed
  // in" into the page for everyone.
  await connection()
  if (!isAuth0Configured()) return null
  const session = await getAuth0().getSession()
  if (!session || !isUsableSession(session)) return null
  const profile = session.user
  return {
    sub: profile.sub,
    email: profile.email!.trim().toLowerCase(),
    name: profile.name ?? profile.nickname ?? null,
    picture: profile.picture ?? null,
  }
})

/** For pages: the signed-in person, or a redirect to sign in and come back. */
export async function requireUser(returnTo: string): Promise<SessionUser> {
  const user = await getSessionUser()
  if (!user) redirect(loginUrl(returnTo))
  return user
}
