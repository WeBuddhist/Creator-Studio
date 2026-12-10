# To do

Updated 10 December 2026.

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

## YouTube: two policy fixes, before the quota audit

Google's OAuth verification for WeBuddhist Create was submitted on
10 December 2026 (project `buddhist-creators-studio`, scopes
`youtube.upload` and `youtube.readonly`, demo video
https://youtu.be/xHE22pAOIsM). Until it passes, only webuddhist.com
accounts can connect YouTube; everyone else sees "This app is blocked".
Do not change the publishing status, user type, scopes or branding while
the review is open.

Meanwhile the two policy fixes are worth doing now, since the reviewers may
test the revoke path and the quota audit will ask about data refresh. Tell
Claude when to start on them.

- [ ] **Revocation from Google's side.** When Google answers `invalid_grant`
      (the creator removed the studio at security.google.com), run the same
      forget path as Disconnect instead of only marking the account "needs
      reauth". YouTube API Services Developer Policies III.D.2 item 2:
      delete within 30 days. Then correct the privacy page, which says the
      data stays until the creator disconnects.
- [ ] **30-day refresh.** A cron that, for every connected YouTube channel,
      refreshes the token and re-reads the channel snippet (name, handle,
      picture) at least every 30 days. Policy III.E.4.c, and the
      "periodically reconfirm tokens" line of III.D.2.
- [ ] After both are live: **YouTube API quota extension / compliance
      audit** (`support.google.com/youtube/contact/yt_api_form`). Default
      quota allows about six uploads a day for the whole studio.
