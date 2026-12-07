import { NextResponse } from "next/server"
import { Auth0Client } from "@auth0/nextjs-auth0/server"

/* One Auth0 client for the proxy, server components, server actions and
   route handlers. It points at the same Auth0 tenant as buddhistcreators.com,
   so an account there is the same account here, with the same `sub`.

   Built on first use rather than at import, so a build or a dev server
   without the Auth0 variables still starts.

   Required env: AUTH0_DOMAIN, AUTH0_CLIENT_ID, AUTH0_CLIENT_SECRET,
   AUTH0_SECRET (openssl rand -hex 32), APP_BASE_URL. The SDK mounts
   /auth/login, /auth/logout, /auth/callback and /auth/profile itself.

   Each site keeps its own session cookie, so signing in has two steps:

   1. The proxy first asks Auth0 quietly (prompt=none). Someone already
      signed in on buddhistcreators.com comes straight back with a session
      and never sees a sign-in screen.
   2. Anyone Auth0 does not recognise lands on our own /login page, whose
      buttons open Google or Apple directly, so Auth0's hosted chooser
      never shows. */

let client: Auth0Client | undefined

/** Our sign-in page. */
export const LOGIN_PATH = "/login"

/** Where sign-in lands when nothing says otherwise. */
export const DEFAULT_RETURN_TO = "/studio"

export const LOGOUT_PATH = "/auth/logout"

/** Auth0 connection names, the same two the main site enables. Social
    only: a first sign-in creates the account, so there is no sign-up step,
    and every account carries a verified email. */
export const CONNECTIONS = {
  google: "google-oauth2",
  apple: "apple",
} as const

/** What Auth0 answers when a quiet sign-in finds nobody to sign in. That
    is the ordinary case for a new visitor, not a failure to report. */
const NOBODY_SIGNED_IN = new Set(["login_required", "interaction_required", "consent_required"])

/** Whether the Auth0 variables are present. The proxy lets every request
    through without them, so the public pages run in a fresh checkout. */
export function isAuth0Configured() {
  return !!(
    process.env.AUTH0_DOMAIN &&
    process.env.AUTH0_CLIENT_ID &&
    process.env.AUTH0_CLIENT_SECRET &&
    process.env.AUTH0_SECRET &&
    process.env.APP_BASE_URL
  )
}

export function getAuth0(): Auth0Client {
  client ??= new Auth0Client({
    domain: process.env.AUTH0_DOMAIN,
    clientId: process.env.AUTH0_CLIENT_ID,
    clientSecret: process.env.AUTH0_CLIENT_SECRET,
    secret: process.env.AUTH0_SECRET,
    appBaseUrl: process.env.APP_BASE_URL,
    authorizationParameters: {
      scope: "openid profile email",
    },
    signInReturnToPath: DEFAULT_RETURN_TO,
    /* Where the callback goes next. A sign-in that worked goes where the
       person was heading. One that did not goes to our sign-in page rather
       than the SDK's bare error text: silently when Auth0 simply had nobody
       to sign in, with a note when a real attempt fell through. */
    async onCallback(error, ctx) {
      const base = ctx.appBaseUrl ?? process.env.APP_BASE_URL
      const returnTo = returnPath(ctx.returnTo, base)
      if (!error) return NextResponse.redirect(new URL(returnTo, base))

      const code = (error.cause as { code?: string } | undefined)?.code
      const failed = !(code && NOBODY_SIGNED_IN.has(code))
      return NextResponse.redirect(new URL(loginUrl(returnTo, { failed }), base))
    },
  })
  return client
}

/** A returnTo we are willing to send someone to: a path on this site.
    Anything else (an absolute URL, a protocol-relative one, nothing at all)
    falls back to the default, so the query string can never become an open
    redirect. The sign-in page itself is never a destination. */
export function safeReturnTo(value: string | string[] | null | undefined): string {
  const path = Array.isArray(value) ? value[0] : value
  if (!path || !path.startsWith("/") || path.startsWith("//") || /[\\\r\n]/.test(path)) {
    return DEFAULT_RETURN_TO
  }
  if (path === LOGIN_PATH || path.startsWith(`${LOGIN_PATH}?`)) return DEFAULT_RETURN_TO
  return path
}

/** The SDK hands the callback a returnTo that may be a full URL on this
    site. This reduces it to a safe path. */
function returnPath(value: string | undefined, base: string | undefined) {
  if (!value || !base) return safeReturnTo(value)
  try {
    const url = new URL(value, base)
    if (url.origin !== new URL(base).origin) return DEFAULT_RETURN_TO
    return safeReturnTo(url.pathname + url.search)
  } catch {
    return DEFAULT_RETURN_TO
  }
}

/** Our sign-in page, which comes back to `path`. `failed` adds the note
    that the last attempt did not finish. */
export function loginUrl(path: string = DEFAULT_RETURN_TO, { failed = false } = {}) {
  const params = new URLSearchParams({ returnTo: safeReturnTo(path) })
  if (failed) params.set("failed", "1")
  return `${LOGIN_PATH}?${params}`
}

/** The SDK's sign-in endpoint for one provider. The SDK forwards every
    query parameter except returnTo to Auth0, so `connection` skips Auth0's
    chooser and opens that provider. */
export function providerLoginUrl(returnTo: string, connection: string) {
  return `/auth/login?${new URLSearchParams({ returnTo: safeReturnTo(returnTo), connection })}`
}

/** The SDK's sign-in endpoint, asked quietly: Auth0 answers at once, with
    a session if it knows the person and with login_required if not. */
export function quietLoginUrl(returnTo: string) {
  return `/auth/login?${new URLSearchParams({ returnTo: safeReturnTo(returnTo), prompt: "none" })}`
}

/** Whether a session is one the studio accepts. Same rule as the main
    site: an address that Auth0 says is unverified does not count. The proxy
    and lib/auth.ts share this so they can never disagree and bounce a
    person between the studio and the sign-in page. */
export function isUsableSession(
  session: { user?: { sub?: string; email?: string; email_verified?: boolean } } | null | undefined
) {
  const user = session?.user
  return !!user?.sub && !!user.email && user.email_verified !== false
}
