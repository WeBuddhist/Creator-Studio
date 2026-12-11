# Architecture

How the Publish tool works. Read this before changing anything under
`lib/publish/`, `lib/posts.ts` or `lib/media.ts`.

## The pieces

```
browser ── signed PUT / parts ──▶ S3 (private bucket)
   │                                ▲ signed GET (networks that fetch)   ▲ bytes (networks we push to)
   ▼                                │                                    │
Next.js on Render (one always-on web service)
   ├─ pages and Server Actions   compose, save, publish now, schedule, retry
   ├─ Route Handlers             upload steps, network sign-in round trip, post status
   └─ publish worker             every 15 s: start due posts, send them, check on them
   ▼
Postgres (the studio's own)
```

The studio has its own database and its own bucket. It never reads or
writes the main site's.

## A post's life

A **post** is text plus optional files. It goes to one or more connected
accounts; each of those is a **target** (`post_targets`), and the targets
are what actually move.

| Post status | Meaning |
| --- | --- |
| `draft` | Being written. The only status in which it can be edited. |
| `scheduled` | Waiting for its time. Can be moved, or taken back to `draft`. |
| `publishing` | At least one target is still moving. |
| `published` / `partial` / `failed` | Every target has finished: all, some or none of them succeeded. |

The last four are never set by hand. `settlePost` (in
`lib/publish/worker.ts`) derives them from the targets.

| Target status | Meaning |
| --- | --- |
| `pending` | Chosen; the post has not started. |
| `queued` | Waiting for the worker, due at `run_at`. |
| `publishing` | A worker holds it, under a lease (`locked_until`). |
| `processing` | The network has it and is still working (video). The worker asks again at `run_at`, using `remote_handle`. |
| `published` / `failed` | Done. |
| `uncertain` | An attempt ended and nobody knows whether the post went out. |

`uncertain` is deliberate. If the request that creates a post breaks off
(a crash, a dropped connection), sending it again could post twice. So the
target stops there and the creator settles it: "It did go out" or "Try
again". Nothing is ever retried automatically unless the adapter knows the
post was not made.

Every change of a target's status is recorded in `post_target_events`.

## The worker

`runDueWork` in `lib/publish/worker.ts` is the only code that sends
anything to a network. One pass:

1. **Release**: scheduled posts whose time has come become `publishing`; their targets become `queued`.
2. **Recover**: a target still `publishing` after its lease ran out belonged to a worker that died. With a `remote_handle` it resumes; without one it becomes `uncertain`.
3. **Claim**: due targets are taken with `FOR UPDATE SKIP LOCKED`, a few at a time, one at a time per account.
4. **Run**: each goes to its network's adapter.
5. **Settle**: each post's status is worked out from its targets.

It works from the database alone, so two workers can run at once (as
happens for a moment during a deploy) without sending anything twice.

The worker's clock is `lib/publish/ticker.ts`, started by
`instrumentation.ts` inside the web server, and **only where
`PUBLISH_WORKER=on`**. A machine without that setting can use the app but
never sends anything on a timer. Once an hour the same clock removes
abandoned uploads, renews sign-ins that are close to expiring, and asks
YouTube again about each channel that is due (see "Accounts and tokens").

## Networks

A network is two files under `lib/publish/networks/<id>/`:

- `rules.ts`: what the network accepts (lengths, media, settings) and how an account is connected. Pure data and functions, imported by the browser and the server alike, so the composer and the server run the same checks.
- `adapter.ts`: how to sign in and post. Server-only.

Adding a network is those two files plus one line each in
`lib/publish/registry.ts` and `lib/publish/adapters.ts`. The composer, the
accounts page and the worker name no network; they are driven by the rules.

An adapter says how an attempt ended by what it throws
(`lib/publish/types.ts`):

| Thrown | The worker does |
| --- | --- |
| `RetryableError` | Tries again later, up to five times |
| `FatalError` | Marks the target `failed`, with the message shown to the creator |
| `ReauthError` | Marks the target `failed` and the account "needs reconnecting" (a YouTube channel is then disconnected within the hour) |
| `UnknownOutcomeError`, or anything else while publishing | Marks the target `uncertain` |

How each network takes a post:

| Network | Sign-in | How a post is made |
| --- | --- | --- |
| Bluesky | Handle and app password | Files are uploaded, then one request creates the post. Video goes through Bluesky's video service first. |
| LinkedIn | OAuth | Files are uploaded (video in parts), then one request creates the post. |
| YouTube | OAuth (Google) | A resumable upload: the session is opened, then the file is sent in 16 MiB pieces read from S3. An interrupted upload carries on where it stopped. |
| Facebook Pages | OAuth | Facebook fetches files from a signed S3 link. One request creates the post; video is then checked until ready. |
| Instagram, Threads | OAuth | A "container" is made (the network fetches the files), then published once it is ready. A container can be published only once, so this step is safe to repeat. |

## Accounts and tokens

A connected account is a row in `social_accounts`. Its tokens are sealed
with AES-256-GCM before they are stored (`lib/crypto.ts`), under a key
derived from `TOKEN_ENCRYPTION_KEY` and bound to the account's own row, so
a ciphertext copied to another row will not open. They are opened in one
place, `getFreshAccessToken`, which also renews a token that is about to
expire while holding a lock on the row.

Disconnecting an account (`disconnectAccount` in `lib/posts.ts`) always
forgets its tokens. On most networks that is all: the row stays, marked
`disconnected`, its posts keep their links, and connecting the same
account again renews the same row.

A network whose rules set `forgetsOnDisconnect` (YouTube alone) goes
further, because YouTube's developer policies require what it told the
studio to go. The row stays but is left nameless: its id at the network,
name, handle, picture, link and permissions are wiped. What happens to a
post that names it depends on whether the post has been sent:

- A draft or a scheduled post loses the account. If it was going nowhere
  else it is deleted, with the files only it used; if it also goes to
  other accounts it stays and goes out to them.
- Any other post stays, text, files and outcome, and loses only what
  YouTube said about it: the video's id and link, and the handle of an
  upload still in progress. It shows the account as disconnected
  (`accountConnected` in a post's targets; a greyed mark on the post's
  card in the gallery).

Connecting the channel again starts a new row, so those posts stay
disconnected. The adapter's `revoke` step then tells Google the grant is
over.

YouTube's policies also say what may be kept while a channel stays
connected, and `recheckAccounts` (`lib/publish/recheck.ts`) is where the
studio keeps to them. It visits each connected channel once a day
(`social_accounts.checked_at` says when it last did):

- It renews the token whatever time is left on it. That is the question
  "does the grant still stand?". When Google answers `invalid_grant` (the
  creator removed the studio at security.google.com, or the grant ended
  some other way) the channel is disconnected on the spot, by the same
  `disconnectAccount` as the creator's own button. A channel already
  marked "needs reconnecting" by a failed post goes the same way, on the
  next hourly pass. Policy III.D.2.3: delete as soon as possible, within
  30 days at most.
- It reads the channel again (the adapter's `recheck`) and writes down
  its name, handle and picture as they are now; a video that is no longer
  on YouTube loses its id and link, and its post stays. Policy III.E.4.c:
  nothing from YouTube is kept past 30 days unless it was read again.
- A channel whose check has failed for 29 days, for any reason, is
  disconnected as well: what could not be read again may not be kept.

A check that fails for a passing reason (Google down, the day's quota
used up) is logged and tried again on the next pass. Each check costs one
unit of YouTube quota, and one more for every fifty videos sent to the
channel. The privacy policy states these times; change the two together.

On the other networks, a post still scheduled for a disconnected account
stays as it is and fails when its time comes, saying the account is no
longer connected.

Networks with their own sign-in page go through `/api/connect/<network>/start`
and `/callback` (`lib/publish/oauth.ts`): a random state and a proof key
are sealed into a ten-minute cookie and checked when the creator returns.

## Uploads

Files never pass through the web server (`lib/media.ts`):

1. The browser says what it wants to upload. The server checks type, size and the creator's quota and answers with a signed address (one request up to 32 MB, otherwise parts of 8 MB).
2. The browser sends the bytes straight to S3.
3. The browser says it is done. The server reads the real size back from S3 and the type from the file's first bytes, and only then marks the file ready. A file that is not what was announced is deleted.

Width, height and duration for video come from the browser and are used
for advice only.

## Under Next.js 16 with Cache Components

- Anything that reads the session, the database, `params` or `searchParams` sits inside `<Suspense>`. The studio's frame and each page's heading are static; the rest streams in.
- `lib/auth.ts` is the one place that says who is calling. The proxy only gates pages under `/studio`, so every Server Action and Route Handler calls `assertUser` or `getCurrentUser` itself.
- Signing in: the sign-in page opens Google or Apple through Firebase in the browser and posts the ID token it gets to `/api/session`. The server swaps it for a Firebase session cookie (`lib/session.ts`), and from then on the cookie is the session. The studio's `users` row is found by Firebase's id, or failing that by verified email (`lib/users.ts`), which is how rows from the Auth0 days stayed with their owners.
- Server Actions answer with `{ ok, message }` when the creator should read why something did not happen; a thrown error reaches the browser with its message removed.
