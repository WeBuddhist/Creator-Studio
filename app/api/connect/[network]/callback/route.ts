import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import type { NextRequest } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { loginUrl } from "@/lib/sign-in"
import { db } from "@/lib/db"
import { getAdapter, isNetworkAvailable } from "@/lib/publish/adapters"
import { ACCOUNTS_PATH, cookieName, cookieOptions, finish, redirectUri } from "@/lib/publish/oauth"
import { ConnectError } from "@/lib/publish/types"
import { saveConnectedAccount } from "@/lib/social-accounts"

/* Where a network sends the creator back after its sign-in page. The
   request is only acted on when it matches the visit that started it
   (lib/publish/oauth.ts). What happened is said on the accounts page: a
   short code in the address, never the network's own words. */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/connect/[network]/callback">) {
  const user = await getCurrentUser()
  if (!user) redirect(loginUrl(ACCOUNTS_PATH))

  const { network } = await ctx.params
  const adapter = getAdapter(network)
  const params = request.nextUrl.searchParams
  const jar = await cookies()
  const verifier = finish(network, user.id, jar.get(cookieName(network))?.value, params.get("state"))
  // One use: whatever happens next, this visit is over.
  jar.set(cookieName(network), "", { ...cookieOptions, maxAge: 0 })

  if (!adapter || adapter.connect.kind !== "oauth" || !isNetworkAvailable(network, user.email)) {
    redirect(`${ACCOUNTS_PATH}?problem=unavailable`)
  }
  // The creator pressed "cancel" on the network's page.
  if (params.get("error")) redirect(`${ACCOUNTS_PATH}?problem=${params.get("error") === "access_denied" ? "declined" : "failed"}`)
  const code = params.get("code")
  if (!verifier || !code) redirect(`${ACCOUNTS_PATH}?problem=expired`)

  let problem: string | null = null
  try {
    const accounts = await adapter.connect.exchange({ code, codeVerifier: verifier, redirectUri: redirectUri(network) })
    for (const account of accounts) await saveConnectedAccount(db(), user.id, network, account)
  } catch (error) {
    if (!(error instanceof ConnectError)) console.error(`[connect] ${network} failed:`, error)
    // Only a code travels in the address; the accounts page has the words for it.
    problem = error instanceof ConnectError ? error.code : "failed"
  }
  redirect(problem ? `${ACCOUNTS_PATH}?problem=${problem}` : `${ACCOUNTS_PATH}?connected=${network}`)
}
