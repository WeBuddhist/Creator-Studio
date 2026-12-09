"use client"

import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { ArrowSquareOutIcon, PlugsIcon, WarningCircleIcon } from "@phosphor-icons/react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"
import { connectedMessage } from "@/components/publish/connected-toast"
import { NetworkIcon } from "@/components/publish/network-icon"
import { connectWithCredentialsAction, disconnectAccountAction } from "@/app/studio/publish/accounts/actions"
import { getRules, networkName } from "@/lib/publish/registry"
import type { ConnectInfo } from "@/lib/publish/types"
import type { AccountView } from "@/lib/social-accounts"

export type ConnectableNetwork = { id: string; name: string; connect: ConnectInfo }

type Props = {
  accounts: AccountView[]
  /** Networks this person can connect here. */
  networks: ConnectableNetwork[]
  /** Networks the studio knows but that are not open here yet. */
  comingSoon: string[]
}

/** Where "connect" leads for a network with its own sign-in page. A plain
    link: the route is not a page and must not be prefetched. */
const startHref = (network: string) => `/api/connect/${network}/start`

export function AccountsManager({ accounts, networks, comingSoon }: Props) {
  return (
    <div className="flex flex-col gap-10">
      <section aria-labelledby="connected-heading" className="flex flex-col gap-3">
        <h2 id="connected-heading" className="text-sm font-medium">
          Connected
        </h2>
        {accounts.length === 0 ? (
          <p className="border border-dashed p-4 text-sm text-muted-foreground">No accounts yet. Connect one below to start publishing.</p>
        ) : (
          <ul className="flex flex-col border">
            {accounts.map((account) => (
              <AccountRow key={account.id} account={account} network={networks.find((network) => network.id === account.network)} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="connect-heading" className="flex flex-col gap-3">
        <h2 id="connect-heading" className="text-sm font-medium">
          Connect an account
        </h2>
        <ul className="flex flex-col gap-3">
          {networks.map((network) => (
            <li key={network.id} className="flex flex-col gap-4 border p-4">
              <div className="flex flex-col gap-1">
                <h3 className="flex items-center gap-2 text-sm font-medium">
                  <NetworkIcon network={network.id} />
                  {network.name}
                </h3>
                <p className="text-sm text-pretty text-muted-foreground">{network.connect.intro}</p>
              </div>
              {network.connect.kind === "credentials" ? (
                <CredentialsForm network={network.id} connect={network.connect} />
              ) : (
                <div>
                  <Button render={<a href={startHref(network.id)} />} nativeButton={false}>
                    <PlugsIcon data-icon="inline-start" />
                    Connect {network.name}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
        {comingSoon.length > 0 ? (
          <p className="text-xs text-muted-foreground">Not open here yet: {comingSoon.join(", ")}.</p>
        ) : null}
      </section>
    </div>
  )
}

function AccountRow({ account, network }: { account: AccountView; network: ConnectableNetwork | undefined }) {
  const [error, setError] = useState<string | null>(null)
  const disconnect = useMutation({
    mutationFn: async () => {
      const result = await disconnectAccountAction(account.id)
      if (!result.ok) throw new Error(result.message)
    },
    onError: (failure) => setError(failure.message),
  })
  const broken = account.status === "needs_reauth"

  return (
    <li className="flex flex-col gap-2 border-b p-4 last:border-b-0">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar className="size-9">
          {account.avatarUrl ? <AvatarImage src={account.avatarUrl} alt="" /> : null}
          <AvatarFallback>{account.displayName.slice(0, 1).toUpperCase()}</AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="flex items-center gap-2 text-sm font-medium">
            <span className="truncate">{account.displayName}</span>
            {broken ? <Badge variant="destructive">Needs reconnecting</Badge> : null}
          </span>
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <NetworkIcon network={account.network} className="size-3.5" />
            <span className="truncate">
              {networkName(account.network)}
              {account.handle ? ` · @${account.handle}` : ""}
            </span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          {account.profileUrl ? (
            <Button variant="ghost" size="sm" render={<a href={account.profileUrl} target="_blank" rel="noreferrer" />} nativeButton={false}>
              View
              <ArrowSquareOutIcon data-icon="inline-end" />
            </Button>
          ) : null}
          {broken && network?.connect.kind === "oauth" ? (
            <Button size="sm" render={<a href={startHref(account.network)} />} nativeButton={false}>
              Reconnect
            </Button>
          ) : null}
          <AlertDialog>
            <AlertDialogTrigger render={<Button variant="outline" size="sm" disabled={disconnect.isPending} />}>
              {disconnect.isPending ? <Spinner data-icon="inline-start" /> : null}
              Disconnect
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Disconnect {account.displayName}?</AlertDialogTitle>
                <AlertDialogDescription>
                  {getRules(account.network)?.forgetsOnDisconnect
                    ? `The studio forgets this account: its sign-in, its name and the links to what it published there. Published posts stay in the studio, shown as disconnected. Drafts and scheduled posts going only to this account are deleted; those also going elsewhere stay, without it. Everything already on ${networkName(account.network)} stays.`
                    : "The studio forgets this account's sign-in. Posts scheduled for it will not go out to it. Posts already published stay where they are."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep it</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={() => disconnect.mutate()}>
                  Disconnect
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
      {broken ? (
        <p className="text-xs text-destructive">
          {account.statusReason ?? "The network no longer accepts this sign-in."}
          {network?.connect.kind === "credentials" ? " Connect it again below with a new app password." : ""}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </li>
  )
}

function CredentialsForm({ network, connect }: { network: string; connect: Extract<ConnectInfo, { kind: "credentials" }> }) {
  const [values, setValues] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const submit = useMutation({
    mutationFn: async () => {
      const result = await connectWithCredentialsAction(network, values)
      if (!result.ok) throw new Error(result.message)
    },
    onMutate: () => setError(null),
    onError: (failure) => setError(failure.message),
    onSuccess: () => {
      // The password has done its work; do not keep it on the page.
      setValues({})
      toast.add(connectedMessage(networkName(network)))
    },
  })

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        submit.mutate()
      }}
    >
      <FieldGroup className="gap-4 sm:grid sm:grid-cols-2">
        {connect.fields.map((field) => {
          const id = `${network}-${field.name}`
          return (
            <Field key={field.name}>
              <FieldLabel htmlFor={id}>{field.label}</FieldLabel>
              <Input
                id={id}
                name={field.name}
                type={field.type}
                value={values[field.name] ?? ""}
                onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}
                placeholder={field.placeholder}
                required
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                // A password made for this app, not the account's own: keep managers from offering the wrong one.
                autoComplete={field.type === "password" ? "off" : "username"}
                aria-describedby={field.help ? `${id}-help` : undefined}
              />
              {field.help ? <FieldDescription id={`${id}-help`}>{field.help}</FieldDescription> : null}
            </Field>
          )
        })}
      </FieldGroup>
      {error ? (
        <Alert variant="destructive" role="alert">
          <WarningCircleIcon />
          <AlertTitle>Not connected</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={submit.isPending}>
          {submit.isPending ? <Spinner data-icon="inline-start" /> : <PlugsIcon data-icon="inline-start" />}
          Connect
        </Button>
        {connect.helpUrl ? (
          <a
            href={connect.helpUrl.href}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 outline-offset-4 outline-primary hover:underline focus-visible:outline-2"
          >
            {connect.helpUrl.label}
            <ArrowSquareOutIcon className="size-4" />
          </a>
        ) : null}
      </div>
    </form>
  )
}
