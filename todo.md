# To do

Updated 10 December 2026.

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
