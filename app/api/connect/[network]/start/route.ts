import { cookies } from "next/headers"
import { redirect } from "next/navigation"

import { getCurrentUser } from "@/lib/auth"
import { loginUrl } from "@/lib/sign-in"
import { isCryptoConfigured } from "@/lib/crypto"
import { getAdapter, isNetworkAvailable } from "@/lib/publish/adapters"
import { ACCOUNTS_PATH, begin, cookieName, cookieOptions, redirectUri } from "@/lib/publish/oauth"

/* "Connect" for a network with its own sign-in page: remember who is
   asking, then send them there. A plain link leads here, so it works
   without script; nothing is changed by the request itself. */
export async function GET(_request: Request, ctx: RouteContext<"/api/connect/[network]/start">) {
  const user = await getCurrentUser()
  if (!user) redirect(loginUrl(ACCOUNTS_PATH))

  const { network } = await ctx.params
  const adapter = getAdapter(network)
  if (!adapter || adapter.connect.kind !== "oauth" || !isNetworkAvailable(network, user.email) || !isCryptoConfigured()) {
    redirect(`${ACCOUNTS_PATH}?problem=unavailable`)
  }

  const pending = begin(network, user.id)
  ;(await cookies()).set(cookieName(network), pending.cookie, cookieOptions)
  redirect(adapter.connect.authorizeUrl({ state: pending.state, codeChallenge: pending.codeChallenge, redirectUri: redirectUri(network) }))
}
