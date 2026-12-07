import { cache } from "react"
import { redirect } from "next/navigation"
import { connection } from "next/server"

import { getAuth0, isAuth0Configured, isUsableSession, loginUrl } from "@/lib/auth0"
import { db } from "@/lib/db"
import { findOrCreateUser } from "@/lib/users"

/* The one place that says who is calling. Pages, server actions and route
   handlers ask here; nothing else reads the Auth0 session or the users
   table for identity. With Cache Components on, the session is request
   data, so a component that calls these sits inside a <Suspense> boundary.

   Two layers: getSessionUser is what Auth0 says (no database), and
   getCurrentUser is that person's row in the studio's `users` table, whose
   id owns everything they make here. */

export type SessionUser = {
  /** Auth0's `sub`, e.g. "google-oauth2|1234". The same value the main
      site stores in users.auth0_sub. */
  sub: string
  email: string
  name: string | null
  picture: string | null
}

export type CurrentUser = {
  /** The studio's own id for this person: the owner key on every table. */
  id: string
  email: string
  name: string | null
  picture: string | null
  /** IANA zone, or null until the browser has told us. */
  timezone: string | null
}

/** The signed-in person as Auth0 knows them, or null. Deduplicated per request. */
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

/** The signed-in person as a row in `users`, or null when nobody is signed
    in. A first visit creates the row; later ones refresh the name, picture
    and email from Auth0. Deduplicated per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await getSessionUser()
  if (!session) return null
  const row = await findOrCreateUser(db(), session)
  return { id: row.id, email: row.email, name: row.name, picture: row.picture, timezone: row.timezone }
})

/** For pages: the current user, or a redirect to sign in and come back. */
export async function requireUser(returnTo: string): Promise<CurrentUser> {
  const user = await getCurrentUser()
  if (!user) redirect(loginUrl(returnTo))
  return user
}

export class Unauthorized extends Error {
  constructor(message = "UNAUTHENTICATED") {
    super(message)
    this.name = "Unauthorized"
  }
}

/** For server actions and route handlers: throws instead of redirecting.
    The proxy only gates pages under /studio, so every action and handler
    calls this itself. */
export async function assertUser(): Promise<CurrentUser> {
  const user = await getCurrentUser()
  if (!user) throw new Unauthorized()
  return user
}
