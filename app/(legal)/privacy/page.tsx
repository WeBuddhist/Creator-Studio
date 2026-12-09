import type { Metadata } from "next"
import Link from "next/link"

import { Contact, ContactEmail, LegalPage, Out } from "@/components/legal/legal-page"
import { legal, site } from "@/lib/site"

export const metadata: Metadata = {
  alternates: { canonical: "/privacy" },
  title: `Privacy Policy · ${site.name}`,
  description: `What ${site.name} keeps about you, why, and how to have it removed.`,
}

/* What this page says must stay true of the code. The places it describes:
   lib/db/schema.ts (what is kept), lib/social-accounts.ts (keys, forgetting an account),
   lib/media.ts and lib/posts.ts (deleting, disconnecting), lib/session.ts (the cookie),
   lib/publish/networks/youtube/adapter.ts (what is asked of YouTube).

   The YouTube section is read by Google's reviewers. Three things in it are
   required by the YouTube API Services policies and are tested for in
   legal.test.tsx: that the studio uses YouTube API Services, the link to
   Google's privacy policy, and how to remove the studio's access. */
export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      lead={
        <>
          {site.name} is a studio for writing posts and publishing them to your own social accounts. This page says what
          it keeps about you, why, and how to have it removed.
        </>
      }
    >
      <p>
        {site.name} (“the studio”, “we”) is at <Out href={site.url}>{site.url.replace("https://", "")}</Out> and is run
        by {legal.operator}. This policy covers the studio only. The WeBuddhist apps and website have{" "}
        <Out href="https://webuddhist.com/privacy-policy">their own policy</Out>.
      </p>

      <h2 id="what-we-keep">What we keep</h2>

      <h3>Your sign-in</h3>
      <p>
        You sign in with Google or Apple, through Firebase Authentication (a Google service). From that sign-in we
        receive and keep your name, your email address and your profile picture. We also keep your time zone, which
        your browser tells us, so that schedules are shown in your own time. We never see your Google or Apple
        password.
      </p>

      <h3>The social accounts you connect</h3>
      <p>
        The studio can publish to YouTube, LinkedIn, Bluesky, Facebook Pages, Instagram and Threads. Some of these may
        not be open to everyone yet. For each account you connect we keep:
      </p>
      <ul>
        <li>the network’s id for the account, its name, handle, profile picture address and profile link;</li>
        <li>the permissions you granted;</li>
        <li>
          the access keys (tokens) the network issued, which let the studio publish for you. They are encrypted before
          they are stored.
        </li>
      </ul>
      <p>
        For Bluesky you enter an app password. The studio uses it once to sign in and keeps only the session keys
        Bluesky returns, not the password.
      </p>

      <h3>What you make</h3>
      <ul>
        <li>Your posts: the text, the settings for each network (for example a YouTube title and privacy level) and the time you scheduled them for.</li>
        <li>The images and videos you upload, with their file name, size, type and dimensions, and any description you write for them.</li>
        <li>
          A record of each post going to each account: whether it went out, when, the network’s id and link for the
          published post, and any error the network returned.
        </li>
      </ul>

      <h3>Technical records</h3>
      <p>
        Our hosting provider keeps ordinary server logs, which include your IP address and browser type, for a short
        time. The studio has no advertising and no analytics trackers.
      </p>

      <h2 id="how-we-use-it">How we use it</h2>
      <ul>
        <li>To sign you in and keep your work with your account.</li>
        <li>To publish your posts to the accounts you chose, at the time you chose.</li>
        <li>To show you what was published and what failed.</li>
        <li>To keep the studio secure and to find and fix faults.</li>
      </ul>
      <p>We do not sell your information, and we do not use it for advertising.</p>

      <h2 id="youtube">YouTube and Google</h2>
      <p>
        The studio uses <strong>YouTube API Services</strong> to connect your YouTube channel and to upload videos to
        it. By connecting a channel you also agree to the{" "}
        <Out href="https://www.youtube.com/t/terms">YouTube Terms of Service</Out>. Google’s own handling of your
        information is described in the <Out href="https://www.google.com/policies/privacy">Google Privacy Policy</Out>.
      </p>
      <p>When you connect a channel, Google asks you to grant the studio two permissions:</p>
      <ul>
        <li>
          <strong>Upload videos to your channel.</strong> Used only to upload the videos you choose to publish, with
          the title, description and privacy setting you entered.
        </li>
        <li>
          <strong>View your YouTube account.</strong> Used only to read your channel’s id, name, handle and picture, so
          the studio can show which channel is connected.
        </li>
      </ul>
      <p>
        From YouTube the studio keeps that channel information, the encrypted access keys, and the id and link of each
        video it uploaded for you. It does not read your other videos, your viewing history, your subscriptions, your
        comments or your channel’s statistics.
      </p>
      <p>
        The studio’s use of information received from Google APIs adheres to the{" "}
        <Out href="https://developers.google.com/terms/api-services-user-data-policy">
          Google API Services User Data Policy
        </Out>
        , including the Limited Use requirements. We use it only to provide the features described here. We do not
        sell it, use it for advertising, or pass it to anyone except as needed to provide those features or as the law
        requires.
      </p>
      <h3>Removing the studio’s access to YouTube</h3>
      <p>You can do this at any time, in either place or both:</p>
      <ul>
        <li>
          In the studio, open Publish, then Accounts, and choose Disconnect on the channel. The studio tells Google to
          revoke its access, and at once deletes the access keys, the channel information, and the ids and links of
          the videos it uploaded to the channel. Posts already sent stay in the studio, shown as disconnected, until
          you delete them; drafts and scheduled posts that were going only to the channel are deleted.
        </li>
        <li>
          In your Google account, open the security settings page at{" "}
          <Out href="https://security.google.com/settings/security/permissions">
            security.google.com/settings/security/permissions
          </Out>
          , choose {site.name} and remove its access.
        </li>
      </ul>
      <p>
        If you remove access in your Google account only, the studio still holds the channel information until you
        disconnect the channel in the studio or ask us to delete it: see the{" "}
        <Link href="/data-deletion">data deletion instructions</Link>. Deleting what the studio holds does not affect
        anything stored by YouTube: your channel and your videos stay as they are.
      </p>

      <h2 id="other-networks">Other networks</h2>
      <p>
        When you publish, the studio sends your post and its files to the networks you chose. From then on each network
        handles them under its own terms and privacy policy. Deleting a post in the studio does not remove what was
        already published on a network.
      </p>

      <h2 id="who-we-share-with">Who we share it with</h2>
      <p>Only the companies that the studio needs in order to work:</p>
      <ul>
        <li>Google (Firebase Authentication), and Apple if you choose it, for signing in;</li>
        <li>Render, which hosts the studio and its database;</li>
        <li>Amazon Web Services, which stores the files you upload;</li>
        <li>the social networks you connect, when you publish to them.</li>
      </ul>
      <p>
        These companies may process your information in countries other than the one you live in. We may also disclose
        information when the law requires it.
      </p>

      <h2 id="cookies">Cookies</h2>
      <p>The studio sets two cookies, both needed for it to work:</p>
      <ul>
        <li>a sign-in cookie, which lasts up to 14 days and is removed when you sign out;</li>
        <li>a cookie that lasts ten minutes while you connect a social account, so that the connection cannot be hijacked.</li>
      </ul>
      <p>
        Google’s and Apple’s sign-in windows, and the networks’ own permission pages, are run by those companies and
        may set cookies of their own.
      </p>

      <h2 id="how-long">How long we keep it</h2>
      <ul>
        <li>Your account, connected accounts, posts and files stay until you delete them or ask us to.</li>
        <li>Deleting a post removes it, its history and the files only it used, at once.</li>
        <li>A file you uploaded and then left off every post is removed automatically after a day.</li>
        <li>
          Disconnecting a social account deletes its access keys at once. For a YouTube channel it also deletes, at
          once, everything YouTube told us about the channel and the ids and links of the videos published there;
          posts already sent stay in the studio until you delete them, and drafts and scheduled posts going only to
          the channel are deleted. For other networks, the account’s name and
          the links to what you published there stay with the history of your posts until you ask us to delete them.
        </li>
        <li>Backups may hold a copy for a short time after deletion, until they are overwritten.</li>
      </ul>

      <h2 id="security">Security</h2>
      <p>
        Access keys are encrypted before they are stored. Uploaded files are kept in private storage and are shown
        through links that expire. Everything travels over an encrypted connection. No system is perfectly secure; if
        something goes wrong that affects your information, we will tell you.
      </p>

      <h2 id="your-choices">Your choices</h2>
      <p>
        You can delete posts and files and disconnect accounts yourself in the studio. You can also ask us for a copy
        of what we hold about you, to correct it, or to delete all of it: write to <ContactEmail />. Depending on where
        you live, the law may give you further rights over your information; we will honour them. The steps are on the{" "}
        <Link href="/data-deletion">data deletion</Link> page.
      </p>

      <h2 id="children">Children</h2>
      <p>
        The studio is for adults. You must be 18 or older, or the age of majority where you live, to use it. We do not
        knowingly keep information about children.
      </p>

      <h2 id="changes">Changes to this policy</h2>
      <p>
        When this policy changes, the date at the top changes with it. If a change affects how we use information we
        already hold, we will tell you by email before it takes effect.
      </p>

      <Contact />
    </LegalPage>
  )
}
