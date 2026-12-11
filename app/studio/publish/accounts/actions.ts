"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import type { ActionResult } from "@/app/studio/publish/actions"
import { assertUser } from "@/lib/auth"
import { isCryptoConfigured } from "@/lib/crypto"
import { db } from "@/lib/db"
import { disconnectAccount } from "@/lib/posts"
import { getAdapter, isNetworkAvailable } from "@/lib/publish/adapters"
import { ConnectError } from "@/lib/publish/types"
import { saveConnectedAccount } from "@/lib/social-accounts"

/* Connecting an account with credentials the network issued (Bluesky's
   app password), and disconnecting any account. Networks that send the
   creator to their own sign-in page go through /api/connect instead. */

const credentials = z.record(z.string().max(40), z.string().max(500))

export async function connectWithCredentialsAction(network: string, values: Record<string, string>): Promise<ActionResult> {
  const user = await assertUser()
  const adapter = getAdapter(network)
  if (!adapter || adapter.connect.kind !== "credentials" || !isNetworkAvailable(network)) {
    return { ok: false, message: "That network cannot be connected here." }
  }
  if (!isCryptoConfigured()) {
    return {
      ok: false,
      message: "The studio is missing its encryption key (TOKEN_ENCRYPTION_KEY), so it cannot keep an account's sign-in safely.",
    }
  }
  try {
    const account = await adapter.connect.connect(credentials.parse(values))
    await saveConnectedAccount(db(), user.id, network, account)
  } catch (error) {
    if (error instanceof ConnectError) return { ok: false, message: error.message }
    if (error instanceof z.ZodError) return { ok: false, message: "That request was not understood. Reload the page and try again." }
    throw error
  }
  refresh()
  return { ok: true }
}

export async function disconnectAccountAction(accountId: string): Promise<ActionResult> {
  const user = await assertUser()
  const parsed = z.uuid().safeParse(accountId)
  if (!parsed.success) return { ok: false, message: "That request was not understood. Reload the page and try again." }
  await disconnectAccount(db(), user.id, parsed.data)
  refresh()
  return { ok: true }
}
