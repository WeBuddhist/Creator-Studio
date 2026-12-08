# To do: Publish tool

Updated 8 December 2026. Everything on this list needs you: an account, a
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
| YouTube | **Waiting**: a problem with the Google account |
| Facebook Pages | Not started |
| Threads | Not started |
| Instagram | Not started |

## Done

- [x] Bluesky: app password made, account connected.
- [x] LinkedIn: developer app linked to the Buddhist Creators Page, both products added, redirect address registered, keys in `.env.local`, account connected.
- [x] S3: private bucket in Singapore, CORS rule for `http://localhost:3000`, lifecycle rule for unfinished uploads, IAM user limited to the bucket, keys and bucket name in `.env.local`, unused lines removed.
- [x] The studio has its own Postgres on Render.

## Small checks on what is connected

Tick these if you have already run them.

- [ ] Bluesky: a post with a link and a #hashtag. Both should be clickable on Bluesky.
- [ ] Schedule a post for two minutes ahead. It should go out, and show in Calendar.
- [ ] LinkedIn: a post with several images.
- [ ] LinkedIn: the Page admin has opened the **Verify** link (app's Settings tab, Verify, Generate URL). Send it to them privately.
- [ ] LinkedIn: add a second person from the organisation as an admin on the app's **Team members** tab, so the app does not depend on one account.

## Next: the remaining networks

### 1. YouTube (waiting on the Google account)

Use a Google account that should own this for the organisation. For
testing you also need a Google account with a YouTube channel; it can be
the same one.

- [ ] Sort out the Google account problem.
- [ ] `console.cloud.google.com`: pick or create the project (`Buddhist Creators Studio`).
- [ ] **APIs & Services, Library**: enable **YouTube Data API v3**.
- [ ] **OAuth consent screen** (Google Auth Platform), **Get started**: app name `Buddhist Creators Studio`, support email, audience **External**, contact email.
- [ ] **Data Access, Add or remove scopes**: tick `.../auth/youtube.upload` and `.../auth/youtube.readonly`, then Update and Save.
- [ ] **Audience**: leave it at **Testing**, and add the Google account you will connect under **Test users**.
- [ ] **Clients, Create client**: type **Web application**, no JavaScript origins, redirect URI `http://localhost:3000/api/connect/youtube/callback`. Copy the client ID and secret at once.
- [ ] `.env.local`: `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Restart.
- [ ] Studio: Accounts, **Connect YouTube**. Continue past Google's "not verified" warning and tick **both** permission boxes.
- [ ] A post with an MP4, a title, privacy **Private**. Publish, then check it in YouTube Studio.

While the Google app is in Testing: the connection ends after seven days,
every upload is locked to private, and the project can upload about six
videos a day. Verification and the audit (under "Reviews") lift all three.

### 2. Meta: Facebook Pages first

One Meta developer app carries Facebook, Threads and Instagram. Facebook
works on `localhost`, so it comes first.

- [ ] Start **Meta Business Verification** for the organisation (Meta Business settings, Security centre). It takes days to weeks and blocks the reviews, so start it as soon as the app exists.
- [ ] Create one Meta developer app (type Business) under the organisation's business portfolio.
- [ ] Add **Facebook Login for Business**. Redirect URI `http://localhost:3000/api/connect/facebook/callback`.
- [ ] `.env.local`: `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` (the app's own). Restart.
- [ ] Add yourself under **App roles**.
- [ ] Studio: connect Facebook and choose a Page. Test a post with an image and one with a video.

### 3. Threads and Instagram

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
- [ ] Point the studio's domain (studio.buddhistcreators.com) at the service and set `APP_BASE_URL` to it.
- [ ] Set `PUBLISH_WORKER=off` in `.env.local` once Render is sending posts. Only one place may send for a database.
- [ ] Auth0: add `<studio>/auth/callback` to allowed callback URLs and `<studio>` to allowed logout URLs.
- [ ] Add the production origin to the bucket's CORS `AllowedOrigins` (exact address, `https://`, no trailing slash). Add Render's own address too if you test there first.
- [ ] Register the production redirect URIs (`<studio>/api/connect/<network>/callback`) with LinkedIn, and with Google and Meta once those apps exist.
- [ ] Set `PUBLISH_TESTER_NETWORKS` and `PUBLISH_TESTER_EMAILS` (the team's sign-in addresses) on Render.
- [ ] After the first deploy, check the logs for `[publish] worker started`, then schedule a post and watch it go out.

### Reviews (people outside the team cannot use these networks until they pass)

- [ ] Write and publish a **privacy policy** and **data deletion instructions** for the studio. Both Google and Meta ask for them.
- [ ] Google: publish the OAuth app and pass verification (short video of the consent screen and an upload).
- [ ] Google: submit the YouTube API compliance audit, and ask for more quota on the same form.
- [ ] Meta: submit app review for each permission, with a screen recording per permission (connect, write, publish, show the post). Needs Business Verification done and a real API call with each permission in the last 30 days.
- [ ] As each review passes, remove that network from `PUBLISH_TESTER_NETWORKS` on Render.

## Decisions still open

- [ ] Should anyone with a Buddhist Creators sign-in be able to use Publish at launch, or an invited list first?
- [ ] LinkedIn sign-ins end after about two months and the studio gives no warning beforehand, so a post scheduled past that date fails. Have Claude add a notice ("LinkedIn sign-in ends in 6 days") on Accounts and in the composer?
