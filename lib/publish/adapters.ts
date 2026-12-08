import "server-only"

import { blueskyAdapter } from "@/lib/publish/networks/bluesky/adapter"
import { facebookAdapter } from "@/lib/publish/networks/facebook/adapter"
import { instagramAdapter } from "@/lib/publish/networks/instagram/adapter"
import { linkedinAdapter } from "@/lib/publish/networks/linkedin/adapter"
import { threadsAdapter } from "@/lib/publish/networks/threads/adapter"
import { youtubeAdapter } from "@/lib/publish/networks/youtube/adapter"
import type { NetworkAdapter } from "@/lib/publish/types"

/* The server half of the registry: how to sign in and post to each network. */
const all: NetworkAdapter[] = [
  instagramAdapter,
  facebookAdapter,
  threadsAdapter,
  youtubeAdapter,
  linkedinAdapter,
  blueskyAdapter,
]

const byId = new Map(all.map((adapter) => [adapter.id, adapter]))

export function getAdapter(network: string): NetworkAdapter | undefined {
  return byId.get(network)
}

const listed = (value: string | undefined) =>
  (value ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)

/* Whether this person may connect and post to this network here. Two
   things can say no: the network's keys are not set on this deployment;
   or the network is still waiting for the platform's review, in which
   case only the testers named in PUBLISH_TESTER_EMAILS may use it
   (PUBLISH_TESTER_NETWORKS lists the networks held back this way). */
export function isNetworkAvailable(network: string, email: string) {
  const adapter = byId.get(network)
  if (!adapter || !adapter.isConfigured()) return false
  if (listed(process.env.PUBLISH_TESTER_NETWORKS).includes(network)) {
    return listed(process.env.PUBLISH_TESTER_EMAILS).includes(email.toLowerCase())
  }
  return true
}

export function availableNetworks(email: string) {
  return all.map((adapter) => adapter.id).filter((id) => isNetworkAvailable(id, email))
}
