# To do: Publish tool

Updated 9 December 2026. Everything on this list needs you: an account, a
dashboard, or your eyes on a signed-in screen. Background for each network
is in [docs/platform-setup.md](docs/platform-setup.md), and for the bucket
and deploy in [docs/operations.md](docs/operations.md).

After changing `.env.local`, restart `npm run dev`. What you do in
`npm run dev` is real: it uses the production database and posts to real
accounts.

## Where things stand

| Network or piece | State |
| --- | --- |
| Bluesky | Connected |
| LinkedIn | App created, connected |
| S3 bucket (`buddhist-creators-studio-media`) | Created, in use |
| YouTube | Connected (Google app in Testing; own Cloud project, id `buddhist-creators-studio`) |
| Facebook Pages | Not started |
| Threads | Not started |
| Instagram | Not started |

## Done

- [x] Bluesky: app password made, account connected.
- [x] LinkedIn: developer app linked to the Buddhist Creators Page, both products added, redirect address registered, keys in `.env.local`, account connected.
- [x] S3: private bucket in Singapore, CORS rule for `http://localhost:3000`, lifecycle rule for unfinished uploads, IAM user limited to the bucket, keys and bucket name in `.env.local`, unused lines removed.
- [x] The studio has its own Postgres on Render.
- [x] YouTube: own Google Cloud project (not the main site's, which spends the same daily quota on follower counts), YouTube Data API v3 enabled, consent screen (External, Testing), both scopes, test user, web client, keys in `.env.local`, channel connected.

## Small checks on what is connected

Tick these if you have already run them.

- [ ] Bluesky: a post with a link and a #hashtag. Both should be clickable on Bluesky.
- [ ] Schedule a post for two minutes ahead. It should go out, and show in Calendar.
- [ ] LinkedIn: a post with several images.
- [ ] LinkedIn: the Page admin has opened the **Verify** link (app's Settings tab, Verify, Generate URL). Send it to them privately.
- [ ] LinkedIn: add a second person from the organisation as an admin on the app's **Team members** tab, so the app does not depend on one account.
- [ ] YouTube: a post with an MP4, a title, privacy **Private**. Publish, then check it in YouTube Studio.
- [ ] YouTube's Google Cloud project: the product is called **WeBuddhist Create**. In Google Auth Platform, **Branding**, change the app name to `WeBuddhist Create` (creators see it on Google's permission screen, and Google's review compares it with the site). Optionally rename the project too (**IAM & Admin**, **Settings**); its id `buddhist-creators-studio` cannot change and does not matter.

While the Google app is in Testing: the YouTube connection ends after seven
days (connect again when it does), every upload is locked to private, and
the project can upload about six videos a day. See "Reviews" below.

## Now: sign-in moved from Auth0 to Firebase (9 December)

The studio now signs people in with Firebase Authentication, in the
Firebase project the WeBuddhist apps share (`WeBuddhist-app`). In that
project we only **add** things. Do not change a provider, a setting or a
user that is already there. Background is in
[docs/operations.md](docs/operations.md), "Sign-in".

Done:

- [x] Firebase: Google, Apple and Phone are enabled; the studio offers Google and Apple.
- [x] Web app `WeBuddhist Create` registered; its four public values are in `.env.local`.
- [x] Service account `webuddhist-create`, role **Firebase Authentication Admin**; its email and key are in `.env.local`, and Firebase accepts them.
- [x] Code: sign-in page, session cookie, sign-out and the gate on `/studio` use Firebase. The Auth0 package, settings and docs are gone.
- [x] Database: `users.firebase_uid` added (migration `0003`, applied). The old `auth0_sub` column is kept, unused.

Still to do (you):

- [ ] Restart `npm run dev`, open the studio and **Continue with Google**, using the **same email address** you signed in with before. That is how the studio finds your row.
- [ ] Check that Accounts still shows Bluesky, LinkedIn and YouTube, and that your posts are there. If they are not, stop and tell Claude: you probably signed in with a different address.
- [ ] Sign out (foot of the menu), and confirm the studio asks you to sign in again.
- [ ] Try **Continue with Apple**. If Apple shows an error, the Firebase project's Apple provider is set up for the iOS app only: tell Claude (the button comes off until someone with the Apple developer account adds a Services ID).
- [ ] Delete the downloaded JSON key file from Downloads (and empty the Bin).
- [x] The four `AUTH0_` lines in `.env.local` are deleted, and so is the Auth0 skill in `.agents/skills`.
- [ ] Later, when nobody needs it: drop the `auth0_sub` column, and remove the studio's application from the Auth0 tenant.

## Next: the remaining networks

### 1. Meta: Facebook Pages first

One Meta developer app carries Facebook, Threads and Instagram. Facebook
works on `localhost`, so it comes first.

- [ ] Start **Meta Business Verification** for the organisation (Meta Business settings, Security centre). It takes days to weeks and blocks the reviews, so start it as soon as the app exists.
- [ ] Create one Meta developer app (type Business) under the organisation's business portfolio.
- [ ] Add **Facebook Login for Business**. Redirect URI `http://localhost:3000/api/connect/facebook/callback`.
- [ ] `.env.local`: `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` (the app's own). Restart.
- [ ] Add yourself under **App roles**.
- [ ] Studio: connect Facebook and choose a Page. Test a post with an image and one with a video.

### 2. Threads and Instagram

Both accept only `https` redirect addresses. Either run a tunnel (ngrok or
Cloudflare Tunnel), set `APP_BASE_URL` to the tunnel address and register
`<tunnel>/api/connect/<network>/callback`, or leave them until the studio
is deployed.

- [ ] **Threads**: add the "Access the Threads API" use case. `.env.local`: `THREADS_APP_ID`, `THREADS_APP_SECRET` (the Threads ones shown there).
- [ ] **Instagram**: add the Instagram product, "API setup with Instagram login". `.env.local`: `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET` (the Instagram ones shown there, not the Meta app's).
- [ ] Accept the Threads and Instagram tester invitations in those apps' own settings.
- [ ] Make sure the Instagram account is a professional one (Business or Creator).
- [ ] Test each with an image and with a video.

**Watch for download errors** on all three Meta networks: they fetch the
file from a signed S3 link, and whether they accept that is the biggest
unknown left. Tell Claude if one refuses it.

### If something fails

Tell Claude which step, and paste the error shown on the Accounts page or
on the post's page. Each network is one file to fix.

## Before launch

### Deploy

- [ ] Render: New, Web Service, this repository, in the same region as the studio's database. Enter the commands and settings from [docs/operations.md](docs/operations.md).
- [ ] Generate a **new** `TOKEN_ENCRYPTION_KEY` for production and keep a copy outside Render:
  `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`
- [ ] Point the studio's domain (create.webuddhist.com) at the service and set `APP_BASE_URL` to it.
- [ ] Set `PUBLISH_WORKER=off` in `.env.local` once Render is sending posts. Only one place may send for a database.
- [ ] Firebase: add the studio's domain under **Authentication, Settings, Authorised domains**, and put the Firebase settings on Render.
- [ ] Add the production origin to the bucket's CORS `AllowedOrigins` (exact address, `https://`, no trailing slash). Add Render's own address too if you test there first.
- [ ] Register the production redirect URIs (`<studio>/api/connect/<network>/callback`) with LinkedIn, and with Google and Meta once those apps exist.
- [ ] Set `PUBLISH_TESTER_NETWORKS` and `PUBLISH_TESTER_EMAILS` (the team's sign-in addresses) on Render.
- [ ] After the first deploy, check the logs for `[publish] worker started`, then schedule a post and watch it go out.

### Reviews (people outside the team cannot use these networks until they pass)

- [x] **Privacy policy**, **terms of service** and **data deletion instructions** are written and linked from the home page footer and the sign-in page: `/privacy`, `/terms`, `/data-deletion`. They name Dharmaduta Services LLP and `contact@dharmaduta.in` (both set in `lib/site.ts`). A test (`app/(legal)/legal.test.tsx`) keeps the sentences and links Google requires.
- [ ] Have whoever answers for the organisation read the three pages. They were written to match what the studio does, not by a lawyer.
- [ ] Make sure someone reads `contact@dharmaduta.in`. The deletion page promises a request is done within 7 days (YouTube's limit). There is no "delete my account" button or script yet: have Claude build one before the first request arrives.
- [ ] Meta: submit app review for each permission, with a screen recording per permission (connect, write, publish, show the post). Needs Business Verification done and a real API call with each permission in the last 30 days.
- [ ] As each review passes, remove that network from `PUBLISH_TESTER_NETWORKS` on Render.

#### Google (YouTube): two separate reviews, both after the deploy

Google checks the live site, so `localhost` cannot be submitted.

- [ ] Search Console (`search.google.com/search-console`), signed in as the account that owns the Cloud project: add `webuddhist.com` as a **Domain** property and verify it with the DNS record. If someone already verified it, have them add this account as an owner.
- [ ] Google Auth Platform, **Branding**: logo (square, 120 px), home page `https://create.webuddhist.com`, privacy policy `https://create.webuddhist.com/privacy`, terms `https://create.webuddhist.com/terms`, authorised domain `webuddhist.com`.
- [ ] **Clients**: a second web client `WeBuddhist Create production` with redirect URI `https://create.webuddhist.com/api/connect/youtube/callback`. Its ID and secret go on Render as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
- [ ] **Audience**: **Publish app**. From then the seven-day expiry stops; until verification passes, Google shows the "not verified" warning and allows 100 accounts in total.
- [ ] Record the demo video on the live site, in English: sign in, Connect YouTube, the whole Google consent screen with the address bar visible (it must show the client ID), then publish a video and show it in YouTube Studio. Upload it to YouTube as unlisted.
- [ ] **Data Access**: write why each scope is needed and paste the video link. Then **Verification Centre**, submit. Google replies by email, often with questions; answer quickly.
- [ ] **YouTube API audit** (`support.google.com/youtube/contact/yt_api_form`): a separate form. Until it passes, every upload stays private and the project has about six uploads a day. Ask for more quota on the same form. Needs the project number, how the studio uses the API, and screenshots or the same video.

## Decisions still open

- [ ] Should anyone with a Buddhist Creators sign-in be able to use Publish at launch, or an invited list first?
- [ ] LinkedIn sign-ins end after about two months and the studio gives no warning beforehand, so a post scheduled past that date fails. Have Claude add a notice ("LinkedIn sign-in ends in 6 days") on Accounts and in the composer?
