# Operations

How to run the studio in production: one Render web service with its own
Render Postgres and its own S3 bucket. The service is set up by hand in the
Render dashboard, the same way as the main site; nothing in this repository
creates it.

Two rules that are not negotiable:

- The studio's database and bucket are its own. Never point it at the main site's.
- Exactly one environment sends posts for a given database: the one with `PUBLISH_WORKER=on`. Never set that on a laptop whose `DATABASE_URL` is production's.

## First deploy

1. In Render: New, Web Service, choose this repository. Put it in the same region as the studio's database and enter the commands under "The service".
2. Add the environment variables (the list is under "Settings").
3. Point the studio's domain at the service, and set `APP_BASE_URL` to it (with `https://`, no trailing slash).
4. In Auth0, add `<APP_BASE_URL>/auth/callback` to the allowed callback URLs and `<APP_BASE_URL>` to the allowed logout URLs.
5. Create the S3 bucket (below).
6. Register the redirect URIs with each network ([platform-setup.md](platform-setup.md)).

Saving a setting on Render redeploys the service.

## The service

| In the Render dashboard | Value |
| --- | --- |
| Build command | `npm ci && npm run build` |
| Pre-deploy command | `npm run db:migrate` |
| Start command | `npm run start` |
| Health check path | `/api/health` |
| Instances | 1 |

With the pre-deploy command set, every deploy applies new migrations
before the new version takes traffic. If it is left empty, run
`npm run db:migrate` against the production database yourself before
deploying a schema change.

The service must stay on a plan that does not sleep, with one instance.
The publish worker runs inside it; a sleeping instance misses scheduled
posts. Two instances would be safe but pointless.

## Settings

| Setting | What it is |
| --- | --- |
| `APP_BASE_URL` | The studio's public address |
| `AUTH0_*` | The same tenant as the main site, with the studio's own application |
| `DATABASE_URL` | The studio's own Postgres on Render |
| `TOKEN_ENCRYPTION_KEY` | Seals connected accounts' sign-ins. 32 random bytes, base64. See "The encryption key" |
| `PUBLISH_WORKER` | `on` in production, and nowhere else that shares its database |
| `AWS_ACCESS_KEY`, `AWS_SECRET_KEY`, `AWS_REGION`, `AWS_BUCKET_NAME` | The studio's bucket. Optional `AWS_BUCKET_OWNER` (the AWS account id) makes every request fail if the bucket belongs to anyone else |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | YouTube |
| `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` | LinkedIn. Optional `LINKEDIN_API_VERSION` (see "LinkedIn's API version") |
| `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` | Facebook Pages |
| `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET` | Instagram |
| `THREADS_APP_ID`, `THREADS_APP_SECRET` | Threads |
| `PUBLISH_TESTER_NETWORKS`, `PUBLISH_TESTER_EMAILS` | Networks only testers may use, and who the testers are. Start with `youtube,instagram,facebook,threads` (see "Opening a network to everyone") |
| `CRON_SECRET` | Lets a monitor run one worker pass: `/api/cron/publish`. A long random value you make up |

A network whose id and secret are not set does not appear in the studio.
Bluesky needs no settings.

## The bucket

A private S3 bucket used only by the studio, with an IAM user that can
reach only that bucket (`s3:PutObject`, `s3:GetObject`, `s3:DeleteObject`,
`s3:AbortMultipartUpload`, `s3:ListMultipartUploadParts` on its objects).
Block all public access; the studio hands out signed links.

CORS, so browsers can upload straight to it. Without the exposed `ETag`
large uploads fail at the last step:

```json
[
  {
    "AllowedOrigins": ["https://<the studio's domain>"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"]
  }
]
```

Add a lifecycle rule that aborts incomplete multipart uploads after a day.
The studio cleans up after itself hourly, but this catches what it cannot
see.

## Opening a network to everyone

Instagram, Facebook, Threads and YouTube each need the platform's review
before people outside the team can use them. Until then they are listed in
`PUBLISH_TESTER_NETWORKS`, and only the addresses in
`PUBLISH_TESTER_EMAILS` see them. When a review passes, remove that
network from `PUBLISH_TESTER_NETWORKS`.

The addresses are the ones people sign in to the studio with. On the
platform's side the same people must also be testers of the developer app.

## Running a migration

1. Change `lib/db/schema.ts`, then `npm run db:generate -- --name <what-changed>`.
2. Read the SQL it wrote in `drizzle/`. Apply it locally with `npm run db:migrate` and run the tests.
3. Commit and deploy. The deploy applies it (see "The service").

Never edit a migration that has been deployed; write a new one.

## The encryption key

`TOKEN_ENCRYPTION_KEY` opens every connected account's sign-in. Generate it
once per environment:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Keep a copy somewhere safe outside Render. If it is lost or changed, the
stored sign-ins cannot be opened: every post fails with "needs
reconnecting" and every creator has to connect their accounts again.
Nothing else is lost.

## LinkedIn's API version

LinkedIn's API is versioned by month and each version is retired after
about a year. The studio sends `202611` unless `LINKEDIN_API_VERSION` says
otherwise. When LinkedIn posts start failing with a version error, set it
to a current month (`YYYYMM`) and read LinkedIn's migration notes for
anything that changed in between.

## When something is wrong

| What you see | Likely cause | What to do |
| --- | --- | --- |
| Posts sit at "Publishing" or "Scheduled" past their time | The worker is not running | Check `PUBLISH_WORKER=on` and look for `[publish] worker started` in the logs after the last deploy |
| A post page says "Nothing is sending posts on this machine" | Same, as the app sees it | Same |
| An account shows "Needs reconnecting" | The network ended the sign-in (revoked, expired, password changed) | The creator connects it again; its old posts stay attached |
| Every account suddenly needs reconnecting | `TOKEN_ENCRYPTION_KEY` changed | Put the old key back |
| A target is "Unknown" | The request that makes the post broke off | The creator checks the account, then chooses "It did go out" or "Try again" |
| Uploads fail at once | The bucket's CORS does not allow the studio's origin | Fix the CORS rule |
| Large uploads fail at the end | CORS does not expose `ETag` | Add it to `ExposeHeaders` |
| Instagram, Facebook or Threads fail with a download error | The network could not fetch the file from the signed link | See "Networks that fetch files" |
| YouTube: "used up today's upload allowance" | The project's daily quota (about six uploads until Google raises it) | Wait for midnight Pacific time; ask Google for more quota after the audit |
| YouTube videos are private whatever was chosen | Google has not audited the API project | Complete the audit ([platform-setup.md](platform-setup.md)) |
| A connected YouTube channel stops working after a week | The Google app is still in "Testing" | Publish the OAuth app in Google Cloud |

The logs say what the worker did on each pass that did anything:
`[publish] released 1 scheduled, recovered 0, ran 2`.

To run a pass by hand:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://<the studio's domain>/api/cron/publish
```

### Networks that fetch files

Instagram, Facebook and Threads do not accept an upload; they download the
file from a link. The studio gives them a signed S3 link that works for two
hours. This has been tested against stand-ins, not yet against the real
networks. If a network refuses signed links, the change is in one place:
`pullUrl` in `loadJob` (`lib/publish/worker.ts`), which could instead copy
the file to a short-lived public prefix.

## What has not been proven yet

As of the first deploy, these have been exercised only against stand-in
servers and need one real run each, in this order:

1. A Bluesky post with text, with images, with a video.
2. An upload to the real bucket from a browser, small and over 32 MB.
3. A YouTube connection and upload.
4. LinkedIn: text, images, video.
5. Facebook, Instagram and Threads, each with an image and a video.

When one misbehaves, the adapter for it is one file:
`lib/publish/networks/<network>/adapter.ts`.
