# To do: Publish tool

Everything on this list needs you: an account, a dashboard, or your eyes on
a signed-in screen. The code for all of it is written; none of it has run
against a real network yet. Details for each network are in
[docs/platform-setup.md](docs/platform-setup.md), and for the bucket and
deploy in [docs/operations.md](docs/operations.md).

After changing `.env.local`, restart `npm run dev`.

## Start first, because it is slow and needs no code

- [ ] Start **Meta Business Verification** for the organisation (Meta Business settings, Security centre). It can take days to weeks and blocks the Instagram, Facebook and Threads reviews.

## Tomorrow: prove what is already built

### 1. Commit yesterday's last batch

- [ ] Tell Claude to commit and push the 18 uncommitted changes (LinkedIn, Meta networks, docs, deploy config), in batches as before. Decide whether `todo.md` goes in the repo or stays local.

### 2. Bluesky, text only (10 minutes, needs nothing else)

- [ ] In Bluesky: Settings, Privacy and security, App passwords, Add app password.
- [ ] In the studio: Publish, Accounts. Connect with your handle and that app password.
- [ ] New post, tick Bluesky, write a line with a link and a #hashtag, **Publish now**. Check it on Bluesky: the link and the hashtag should be clickable.
- [ ] Schedule another for two minutes ahead. Check it goes out, and that it shows in Calendar.
- [ ] Try the sandbox paths once: put `[partial]`, `[retry]`, `[unknown]` in a post to the two Sandbox accounts.

### 3. The studio's own S3 bucket

- [ ] Create a new **private** bucket (not `buddhist-creators-registration`). Block all public access.
- [ ] Add this CORS rule to it:
  ```json
  [
    {
      "AllowedOrigins": ["http://localhost:3000"],
      "AllowedMethods": ["PUT"],
      "AllowedHeaders": ["*"],
      "ExposeHeaders": ["ETag"]
    }
  ]
  ```
- [ ] Add a lifecycle rule: abort incomplete multipart uploads after 1 day.
- [ ] Create an IAM user for the studio with only this policy (replace the bucket name), and make an access key for it:
  ```json
  {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Effect": "Allow",
        "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject", "s3:AbortMultipartUpload", "s3:ListMultipartUploadParts"],
        "Resource": "arn:aws:s3:::YOUR-STUDIO-BUCKET/*"
      }
    ]
  }
  ```
- [ ] In `.env.local`: set `AWS_BUCKET_NAME` to the new bucket (the old line is commented out), replace `AWS_ACCESS_KEY` and `AWS_SECRET_KEY` with the new user's, check `AWS_REGION`, and remove `AWS_BUCKET_OWNER` unless it is the same AWS account.
- [ ] Delete the unused `PRESIGNED_URL_EXPIRY_SECONDS` and `YOUTUBE_API_KEY` lines.
- [ ] In the composer: upload a small JPEG, then a video over 32 MB (that one goes up in parts). Both should show a thumbnail.
- [ ] Publish to Bluesky with an image (add a description), then with an MP4 video.

### 4. YouTube

- [ ] Google Cloud, same project as the API key: OAuth consent screen (external), scopes `youtube.upload` and `youtube.readonly`, add your Google account as a test user.
- [ ] Create an OAuth client, type **Web application**, redirect URI `http://localhost:3000/api/connect/youtube/callback`.
- [ ] In `.env.local`: `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
- [ ] Studio: Accounts, Connect YouTube. Then a post with a video, a title, privacy "Private", publish. Check it in YouTube Studio.

### 5. Report back

- [ ] For anything above that failed: tell Claude which step, and paste the error shown on the post's page. Each network is one file to fix.

## This week: the other networks

### LinkedIn

- [ ] Create a LinkedIn developer app linked to the organisation's page. Add the products **Share on LinkedIn** and **Sign In with LinkedIn using OpenID Connect**.
- [ ] Redirect URL: `http://localhost:3000/api/connect/linkedin/callback`.
- [ ] `.env.local`: `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`.
- [ ] Connect, then test text, an image, several images, and an MP4.

### Meta (Facebook Pages, Instagram, Threads)

- [ ] Create one Meta developer app (type Business) under the organisation's business portfolio.
- [ ] **Facebook**: add Facebook Login for Business. Redirect URI `http://localhost:3000/api/connect/facebook/callback`. Env: `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` (the app's own).
- [ ] **Instagram**: add the Instagram product, "API setup with Instagram login". Env: `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET` (the Instagram ones shown there, not the Meta app's).
- [ ] **Threads**: add the "Access the Threads API" use case. Env: `THREADS_APP_ID`, `THREADS_APP_SECRET`.
- [ ] Add yourself as a tester under App roles, and accept the Instagram and Threads tester invitations in those apps' settings.
- [ ] Instagram and Threads only accept `https` redirect addresses. To test them locally, run a tunnel (ngrok or Cloudflare Tunnel), set `APP_BASE_URL` to the tunnel address, and register `<tunnel>/api/connect/instagram/callback` and `<tunnel>/api/connect/threads/callback`. Or skip local and test them after deploying.
- [ ] Make sure the Instagram account is a professional one (Business or Creator).
- [ ] Test each with an image and with a video. **Watch for download errors**: these three fetch the file from a signed S3 link, and whether they accept that is the biggest unknown. Tell Claude if they refuse it.

## Before launch

### Deploy

- [ ] Check `render.yaml`: region (`singapore` is a guess) and plan names.
- [ ] Render: New, Blueprint, this repository. Fill in the settings it asks for.
- [ ] Generate a **new** `TOKEN_ENCRYPTION_KEY` for production and keep a copy outside Render:
  `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`
- [ ] Point the studio's domain (studio.buddhistcreators.com) at the service and set `APP_BASE_URL` to it.
- [ ] Auth0: add `<studio>/auth/callback` to allowed callback URLs and `<studio>` to allowed logout URLs.
- [ ] Add the production origin to the bucket's CORS `AllowedOrigins`.
- [ ] Register the production redirect URIs with Google, LinkedIn and Meta (`<studio>/api/connect/<network>/callback`).
- [ ] Set `PUBLISH_TESTER_EMAILS` to the team's sign-in addresses.
- [ ] After the first deploy, check the logs for `[publish] worker started`, then schedule a post and watch it go out.

### Reviews (people outside the team cannot use these networks until they pass)

- [ ] Write and publish a **privacy policy** and **data deletion instructions** for the studio. Both Google and Meta ask for them.
- [ ] Google: publish the OAuth app and pass verification (short video of the consent screen and an upload).
- [ ] Google: submit the YouTube API compliance audit, and ask for more quota on the same form. Until it passes, uploads are locked private and limited to about six a day.
- [ ] Meta: submit app review for each permission, with a screen recording per permission (connect, write, publish, show the post). Needs Business Verification done and a real API call with each permission in the last 30 days.
- [ ] As each review passes, remove that network from `PUBLISH_TESTER_NETWORKS` on Render.

### Decisions still open

- [ ] Separate Render Postgres for the studio (recommended), or a second database on the main site's instance to save money for now?
- [ ] Should anyone with a Buddhist Creators sign-in be able to use Publish at launch, or an invited list first?
