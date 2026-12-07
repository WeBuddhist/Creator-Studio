import type { Metadata } from "next"
import { Suspense } from "react"
import { CheckCircleIcon, WarningCircleIcon } from "@phosphor-icons/react/dist/ssr"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Skeleton } from "@/components/ui/skeleton"
import { AccountsManager, type ConnectableNetwork } from "@/components/publish/accounts-manager"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { isNetworkAvailable } from "@/lib/publish/adapters"
import { allRules, networkName } from "@/lib/publish/registry"
import { ensureSandboxAccounts, listAccounts } from "@/lib/social-accounts"

export const metadata: Metadata = { title: "Accounts" }

/* What came of a visit to a network's sign-in page, by the code the
   callback put in the address. The words are all here: nothing a link
   could carry is shown as it stands. */
const problems: Record<string, string> = {
  unavailable: "That network cannot be connected here.",
  declined: "You left the network's sign-in page without allowing the studio, so nothing was connected.",
  expired: "The sign-in took too long, or was started in another window. Try again.",
  failed: "The network did not complete the sign-in. Try again.",
  no_ongoing_access: "Google did not grant ongoing access. Remove the studio under your Google account's third-party access, then connect again.",
  permission_missing: "The studio needs permission to upload videos. Connect again and leave that box ticked.",
  no_channel: "That Google account has no YouTube channel. Create one on YouTube, then connect again.",
  no_pages: "No Facebook Page was shared with the studio. Connect again and choose at least one Page you can post to.",
  not_professional: "Instagram did not complete the sign-in. The account must be a professional one (Business or Creator); a personal account can be switched in Instagram's settings.",
}

export default function AccountsPage({ searchParams }: PageProps<"/studio/publish/accounts">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 py-8 sm:px-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Accounts</h1>
        <p className="text-sm text-muted-foreground">The social accounts the studio can publish to for you. Their sign-ins are stored encrypted.</p>
      </div>
      <Suspense fallback={<Skeleton className="h-48 w-full" />}>
        <Accounts searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function Accounts({ searchParams }: Pick<PageProps<"/studio/publish/accounts">, "searchParams">) {
  const { connected, problem } = await searchParams
  const user = await requireUser("/studio/publish/accounts")
  await ensureSandboxAccounts(db(), user.id)
  const accounts = await listAccounts(db(), user.id)

  const networks: ConnectableNetwork[] = []
  const comingSoon: string[] = []
  for (const rules of allRules) {
    if (rules.connect.kind === "none") continue
    if (isNetworkAvailable(rules.id, user.email)) networks.push({ id: rules.id, name: rules.name, connect: rules.connect })
    else comingSoon.push(rules.name)
  }

  const joined = typeof connected === "string" && allRules.some((rules) => rules.id === connected) ? connected : null
  const failure = typeof problem === "string" ? (problems[problem] ?? problems.failed) : null

  return (
    <>
      {failure ? (
        <Alert variant="destructive" role="alert">
          <WarningCircleIcon />
          <AlertTitle>Not connected</AlertTitle>
          <AlertDescription>{failure}</AlertDescription>
        </Alert>
      ) : joined ? (
        <Alert role="status">
          <CheckCircleIcon />
          <AlertTitle>{networkName(joined)} is connected</AlertTitle>
          <AlertDescription>You can choose it when you write a post.</AlertDescription>
        </Alert>
      ) : null}
      <AccountsManager accounts={accounts} networks={networks} comingSoon={comingSoon} />
    </>
  )
}
