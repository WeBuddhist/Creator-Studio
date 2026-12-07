import "server-only"
import { createHash, randomBytes } from "node:crypto"

import { open, seal } from "@/lib/crypto"

/* The round trip to a network's own sign-in page (OAuth with PKCE).

   Before the creator leaves, a random `state` and a secret `verifier` are
   sealed into a cookie that only /api/connect can read. When the network
   sends them back, the state in the address must match the cookie's, the
   cookie must belong to the same signed-in person, and the verifier
   proves to the network that the one finishing is the one who started. */

export const ACCOUNTS_PATH = "/studio/publish/accounts"
const TEN_MINUTES = 10 * 60

export const cookieName = (network: string) => `studio_connect_${network}`

export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/api/connect",
  maxAge: TEN_MINUTES,
}

/** Where the network sends the creator back to. Must be registered with the network exactly. */
export function redirectUri(network: string) {
  const base = process.env.APP_BASE_URL
  if (!base) throw new Error("APP_BASE_URL is not set")
  return new URL(`/api/connect/${network}/callback`, base).toString()
}

type Pending = { state: string; verifier: string; userId: string; expiresAt: number }

export function begin(network: string, userId: string) {
  const state = randomBytes(24).toString("base64url")
  const verifier = randomBytes(48).toString("base64url")
  const pending: Pending = { state, verifier, userId, expiresAt: Date.now() + TEN_MINUTES * 1000 }
  return {
    state,
    codeChallenge: createHash("sha256").update(verifier).digest("base64url"),
    cookie: seal("oauth-state", JSON.stringify(pending), `connect:${network}`),
  }
}

/** The verifier, when the cookie is this person's, unexpired, and for this state. Otherwise null. */
export function finish(network: string, userId: string, cookie: string | undefined, state: string | null): string | null {
  if (!cookie || !state) return null
  try {
    const pending = JSON.parse(open("oauth-state", cookie, `connect:${network}`)) as Pending
    const matches = pending.state === state && pending.userId === userId && pending.expiresAt > Date.now()
    return matches ? pending.verifier : null
  } catch {
    return null
  }
}
