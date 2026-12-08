"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useMutation } from "@tanstack/react-query"
import { CalendarBlankIcon, CheckIcon, PaperPlaneTiltIcon, PlugsIcon, WarningCircleIcon } from "@phosphor-icons/react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { DeletePostButton } from "@/components/publish/delete-post-button"
import { MediaTray, type TrayItem } from "@/components/publish/media-tray"
import { NetworkPanel } from "@/components/publish/network-panel"
import { ScheduleDialog } from "@/components/publish/schedule-dialog"
import {
  publishNowAction,
  saveDraftAction,
  schedulePostAction,
  type ActionResult,
  type DraftPayload,
  type WhenPayload,
} from "@/app/studio/publish/actions"
import { MAX_MEDIA_PER_POST, mediaKindOf } from "@/lib/media-rules"
import type { PostView } from "@/lib/posts"
import { getRules, networkName } from "@/lib/publish/registry"
import type { Issue, NetworkRules } from "@/lib/publish/types"
import type { AccountView } from "@/lib/social-accounts"
import { UploadError, uploadFile } from "@/lib/upload-client"
import { cn } from "@/lib/utils"

type Props = {
  post: PostView
  accounts: AccountView[]
  /** False where the deployment has no bucket yet. */
  storageReady: boolean
}

async function unwrap(result: Promise<ActionResult>) {
  const outcome = await result
  if (!outcome.ok) throw new Error(outcome.message)
}

/** A network's settings before the creator has touched them. */
const defaultsOf = (rules: NetworkRules) =>
  Object.fromEntries(rules.options.flatMap((field) => (field.type === "select" ? [[field.name, field.default]] : [])))

const AUTOSAVE_MS = 1200

/* Where a draft is written: the text and files every network shares, the
   accounts it goes to, and beside them one panel per network for what
   differs there. The draft saves itself as it changes. The same rules that
   mark a problem here run again on the server when the post is published
   or scheduled (lib/posts.ts). */
export function Composer({ post, accounts, storageReady }: Props) {
  const [body, setBody] = useState(post.body)
  const [selected, setSelected] = useState(() => new Set(post.targets.map((target) => target.accountId)))
  const [items, setItems] = useState<TrayItem[]>(() =>
    post.media.map((media) => ({ key: media.id, name: media.filename, kind: media.kind, progress: 1, media, altText: media.altText ?? "" })),
  )
  // Both keyed by network; seeded from what the draft's targets were saved with.
  const [overrides, setOverrides] = useState<Record<string, string>>(() =>
    Object.fromEntries(post.targets.flatMap((target) => (target.bodyOverride === null ? [] : [[target.network, target.bodyOverride]]))),
  )
  const [options, setOptions] = useState<Record<string, Record<string, unknown>>>(() =>
    Object.fromEntries(post.targets.map((target) => [target.network, target.options])),
  )
  const [tab, setTab] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const uploads = useRef(new Map<string, AbortController>())

  const chosen = accounts.filter((account) => selected.has(account.id) && account.status === "active")
  const ready = items.flatMap((item) => (item.media ? [{ ...item.media, altText: item.altText.trim() || null }] : []))
  const uploading = items.some((item) => !item.media && !item.error)

  // One entry per network among the chosen accounts, with what it makes of the draft.
  const networks = useMemo(() => {
    const ids = [...new Set(chosen.map((account) => account.network))]
    const empty = body.trim() === "" && ready.length === 0
    return ids.flatMap((id) => {
      const rules = getRules(id)
      if (!rules) return []
      const settings = { ...defaultsOf(rules), ...options[id] }
      const own = id in overrides ? overrides[id] : null
      const issues: Issue[] = rules
        .validate({ body: own?.trim() ? own : body, media: ready, options: settings })
        // A draft nobody has started is not "wrong" yet; the buttons simply wait.
        .filter((issue) => !(empty && (issue.code === "empty" || issue.code === "media_required")))
      return [{ id, rules, settings, own, issues, blocked: issues.some((issue) => issue.level === "error") }]
    })
    // `chosen` and `ready` are derived from these on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [body, selected, accounts, items, overrides, options])

  const payload: DraftPayload = {
    body,
    accountIds: chosen.map((account) => account.id),
    media: ready.map((media) => ({ id: media.id, altText: media.altText })),
    overrides: Object.fromEntries(networks.flatMap((network) => (network.own === null ? [] : [[network.id, network.own]]))),
    options: Object.fromEntries(networks.map((network) => [network.id, network.settings as Record<string, string>])),
  }
  const snapshot = JSON.stringify(payload)

  const save = useMutation({ mutationFn: (input: DraftPayload) => unwrap(saveDraftAction(post.id, input)) })
  const publish = useMutation({
    mutationFn: () => unwrap(publishNowAction(post.id, payload)),
    onMutate: () => setError(null),
    onError: (failure) => setError(failure.message),
  })
  const schedule = useMutation({
    mutationFn: (when: WhenPayload) => unwrap(schedulePostAction(post.id, payload, when)),
    onMutate: () => setError(null),
    onError: (failure) => setError(failure.message),
  })
  const sending = publish.isPending || schedule.isPending

  // Save the draft a moment after it stops changing. What was last saved is
  // remembered, so opening a draft and changing nothing saves nothing.
  const [saved, setSaved] = useState(snapshot)
  const { mutate: saveNow } = save
  useEffect(() => {
    if (snapshot === saved || sending) return
    const timer = setTimeout(() => {
      setSaved(snapshot)
      saveNow(JSON.parse(snapshot) as DraftPayload)
    }, AUTOSAVE_MS)
    return () => clearTimeout(timer)
  }, [snapshot, saved, sending, saveNow])

  // Leaving the page stops what is still on its way up. Given to the form
  // as its ref: what it returns runs when the form is taken off the page.
  const stopUploadsOnLeave = useCallback(() => {
    const running = uploads.current
    return () => running.forEach((upload) => upload.abort())
  }, [])

  function addFiles(files: File[]) {
    const room = MAX_MEDIA_PER_POST - items.length
    for (const file of files.slice(0, Math.max(0, room))) {
      const key = crypto.randomUUID()
      const control = new AbortController()
      uploads.current.set(key, control)
      const update = (change: Partial<TrayItem>) =>
        setItems((current) => current.map((item) => (item.key === key ? { ...item, ...change } : item)))
      setItems((current) => [...current, { key, name: file.name, kind: mediaKindOf(file.type) ?? "image", progress: 0, altText: "" }])
      uploadFile(file, (progress) => update({ progress }), control.signal)
        .then((media) => update({ media, progress: 1 }))
        .catch((failure: unknown) => {
          if (control.signal.aborted) return
          update({ error: failure instanceof UploadError ? failure.message : "The upload did not finish. Remove it and try again." })
        })
        .finally(() => uploads.current.delete(key))
    }
  }

  function removeItem(key: string) {
    uploads.current.get(key)?.abort()
    setItems((current) => current.filter((item) => item.key !== key))
  }

  function toggleAccount(id: string, on: boolean) {
    setSelected((current) => {
      const next = new Set(current)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  }

  const blocked = networks.some((network) => network.blocked)
  const something = body.trim() !== "" || ready.length > 0
  const canSend = !sending && !uploading && something && chosen.length > 0 && !blocked
  const activeTab = networks.some((network) => network.id === tab) ? tab! : networks[0]?.id
  const whyNot = sending
    ? null
    : uploading
      ? "Waiting for the uploads to finish."
      : accounts.length === 0
        ? "Connect an account to publish this."
        : chosen.length === 0
          ? "Choose at least one account."
          : !something
            ? "Write something or add a file."
            : blocked
              ? "Fix what is marked for each network first."
              : null

  return (
    <form
      ref={stopUploadsOnLeave}
      className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]"
      onSubmit={(event) => {
        event.preventDefault()
        if (canSend) publish.mutate()
      }}
    >
      <div className="flex min-w-0 flex-col gap-6">
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="post-body">Post</FieldLabel>
            <Textarea
              id="post-body"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="What do you want to share?"
              rows={8}
              aria-describedby="post-body-count"
              className="min-h-40"
            />
            <FieldDescription id="post-body-count" className="flex flex-wrap gap-x-3 gap-y-1 tabular-nums">
              {networks.length === 0 ? (
                <span>
                  {body.length.toLocaleString("en")} characters.{accounts.length === 0 ? "" : " Choose an account to see its limit."}
                </span>
              ) : (
                networks.map(({ id, rules, own }) => {
                  // A network with its own text is counted in its own panel.
                  if (own?.trim()) return <span key={id}>{rules.name}: own text</span>
                  const count = rules.countText(body)
                  return (
                    <span key={id} className={cn(count > rules.maxChars && "text-destructive")}>
                      {rules.name} {count.toLocaleString("en")} / {rules.maxChars.toLocaleString("en")}
                    </span>
                  )
                })
              )}
            </FieldDescription>
          </Field>

          <MediaTray
            items={items}
            storageReady={storageReady}
            onAdd={addFiles}
            onRemove={removeItem}
            onAltText={(key, altText) => setItems((current) => current.map((item) => (item.key === key ? { ...item, altText } : item)))}
          />

          <FieldSet>
            <FieldLegend variant="label">Publish to</FieldLegend>
            {accounts.length === 0 ? (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <PlugsIcon />
                  </EmptyMedia>
                  <EmptyTitle>Connect an account to get started</EmptyTitle>
                  <EmptyDescription>
                    The studio publishes to your own social accounts. Connect one and it appears here to choose. What you write is saved as a draft
                    meanwhile.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button render={<Link href="/studio/publish/accounts" />} nativeButton={false}>
                    <PlugsIcon data-icon="inline-start" />
                    Connect an account
                  </Button>
                </EmptyContent>
              </Empty>
            ) : (
              <FieldGroup className="gap-3">
                {accounts.map((account) => {
                  const id = `account-${account.id}`
                  const usable = account.status === "active"
                  return (
                    <Field key={account.id} orientation="horizontal" data-disabled={!usable || undefined}>
                      <Checkbox
                        id={id}
                        checked={usable && selected.has(account.id)}
                        onCheckedChange={(on) => toggleAccount(account.id, on === true)}
                        disabled={!usable}
                      />
                      <FieldLabel htmlFor={id} className="font-normal">
                        <span className="font-medium">{account.displayName}</span>
                        <span className="text-muted-foreground">
                          {networkName(account.network)}
                          {account.handle ? ` · @${account.handle}` : ""}
                          {usable ? "" : " · needs reconnecting"}
                        </span>
                      </FieldLabel>
                    </Field>
                  )
                })}
              </FieldGroup>
            )}
          </FieldSet>
        </FieldGroup>

        {error ? (
          <Alert variant="destructive" role="alert">
            <WarningCircleIcon />
            <AlertTitle>That did not work</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={!canSend}>
              {publish.isPending ? <Spinner data-icon="inline-start" /> : <PaperPlaneTiltIcon data-icon="inline-start" />}
              Publish now
            </Button>
            <ScheduleDialog
              trigger={
                <Button type="button" variant="outline" disabled={!canSend}>
                  <CalendarBlankIcon data-icon="inline-start" />
                  Schedule
                </Button>
              }
              title="Schedule this post"
              confirmLabel="Schedule"
              pending={schedule.isPending}
              onConfirm={(when) => schedule.mutate(when)}
            />
            <Button variant="ghost" render={<Link href="/studio/publish" />} nativeButton={false}>
              Back to posts
            </Button>
            <div className="ml-auto">
              <DeletePostButton
                postId={post.id}
                description="The draft and what you have written in it will be gone."
                disabled={sending}
                onError={setError}
              />
            </div>
          </div>
          <p className="flex min-h-4 items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite">
            {whyNot ??
              (save.isPending ? (
                "Saving the draft…"
              ) : save.isError ? (
                <span className="text-destructive">The draft could not be saved: {save.error.message}</span>
              ) : save.isSuccess && snapshot === saved ? (
                <>
                  <CheckIcon className="size-3.5" /> Draft saved
                </>
              ) : null)}
          </p>
        </div>
      </div>

      <aside aria-label="How it will look on each network" className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-6">
        {networks.length === 0 ? (
          <p className="border border-dashed p-4 text-sm text-muted-foreground">
            {accounts.length === 0 ? "Once an account is connected and chosen" : "Choose an account and"} its network appears here: a preview, its own
            wording if it needs one, and anything it will not accept.
          </p>
        ) : (
          <Tabs value={activeTab} onValueChange={(value) => setTab(String(value))}>
            <TabsList className="w-full">
              {networks.map(({ id, rules, blocked: stopped }) => (
                <TabsTrigger key={id} value={id}>
                  {rules.name}
                  {stopped ? <WarningCircleIcon weight="fill" className="text-destructive" aria-label="has a problem" /> : null}
                </TabsTrigger>
              ))}
            </TabsList>
            {networks.map(({ id, rules, settings, own, issues }) => (
              <TabsContent key={id} value={id} className="pt-3">
                <NetworkPanel
                  rules={rules}
                  accounts={chosen.filter((account) => account.network === id)}
                  body={body}
                  override={own}
                  options={settings}
                  media={ready}
                  issues={issues}
                  onOverride={(text) =>
                    setOverrides((current) => {
                      const next = { ...current }
                      if (text === null) delete next[id]
                      else next[id] = text
                      return next
                    })
                  }
                  onOption={(name, value) => setOptions((current) => ({ ...current, [id]: { ...current[id], [name]: value } }))}
                />
              </TabsContent>
            ))}
          </Tabs>
        )}
      </aside>
    </form>
  )
}
