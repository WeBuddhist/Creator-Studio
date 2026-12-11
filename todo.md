# To do

Updated 11 December 2026.

## Meta: App Review for Facebook, Instagram and Threads

All three connect and publish from create.webuddhist.com as of
10 December 2026 (tested with a test Page, a personal Instagram account and
a personal Threads account). The Meta app `WeBuddhist Create` is attached
to the verified portfolio `dharmadutaservicesllp.tech` and is still
**Unpublished**, so only people with a role on the app can connect. App
Review is what opens it to everyone. Do not press **Publish** in Meta's
dashboard before the review request is ready.

- [ ] **Check Testing** (developers.facebook.com, the app, **Testing**), from
      11 December. `pages_manage_posts`, `instagram_basic` and
      `instagram_content_publish` were first used on 10 December and Meta
      takes up to 24 hours to count a call. They must read **Completed**
      before the request. If the two Instagram ones stay at 0, make the
      calls another way (ask Claude).
- [ ] **Record three screen videos**, one per network, Facebook set to
      English: sign in to the studio, disconnect and reconnect the network
      (so Meta's permission screen is on camera), publish a post, open it on
      the network. One video serves every permission of its network.
- [ ] **Request advanced access** for seven permissions, each with a short
      written explanation (Claude writes these) and its network's video:
      `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`,
      `instagram_basic`, `instagram_content_publish`, `threads_basic`,
      `threads_content_publish`. Meta marks `business_management` as
      required on the Facebook and Instagram use cases; if the form asks
      for it too, it needs one test call first (Graph API Explorer).
- [ ] **Submit**, then **Publish** the app once Meta approves.
- [ ] Afterwards: connect the real WeBuddhist Page and @webuddhist_ with
      the social media manager, and try an Instagram connect from someone
      who has no Meta business portfolio (Meta's screen offers to create
      one; not yet seen).

## YouTube: reply to Google, then the quota audit

Google's OAuth verification for WeBuddhist Create was submitted on
10 December 2026 (project `buddhist-creators-studio`, scopes
`youtube.upload` and `youtube.readonly`, demo video
https://youtu.be/xHE22pAOIsM). Until it passes, only webuddhist.com
accounts can connect YouTube; everyone else sees "This app is blocked".
Do not change the publishing status, user type, scopes or branding while
the review is open.

On 11 December 2026 the reviewers wrote back with two things to fix
before they continue: delete a channel's data when its owner removes
access at Google (Developer Policies III.D.2.3), and state the 30-day
refresh and 7-day deletion limits in the privacy policy (III.E.4.c and
III.E.4.g). Both are written (`lib/publish/recheck.ts`, the privacy,
terms and data deletion pages).

- [ ] **Deploy it.** Push to `main`; the deploy adds
      `social_accounts.checked_at`. Then check the logs an hour or two
      later for `[publish] checked N accounts with their network`.
- [ ] **Confirm the Google app is "In production"**, not "Testing"
      (Google Cloud, **Google Auth Platform, Audience**). In Testing every
      sign-in ends after seven days, and the studio now disconnects a
      channel whose sign-in has ended, YouTube-only drafts included.
- [ ] **Try it once**: connect a channel, then remove WeBuddhist Create at
      security.google.com/settings/security/permissions. The channel
      should leave the Accounts page within about a day (a channel is
      checked 24 hours after it was connected or last checked), or within
      the hour if a post is sent to it meanwhile.
- [ ] **Reply to Google's email** once create.webuddhist.com/privacy shows
      the new text, saying what changed (ask Claude for the reply).
- [ ] After the verification passes: **YouTube API quota extension /
      compliance audit** (`support.google.com/youtube/contact/yt_api_form`).
      Default quota allows about six uploads a day for the whole studio.
