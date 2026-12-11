import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import DataDeletionPage from "@/app/(legal)/data-deletion/page"
import PrivacyPage from "@/app/(legal)/privacy/page"
import TermsPage from "@/app/(legal)/terms/page"
import { Footer } from "@/components/home/footer"
import { legal } from "@/lib/site"

/* Google reviews the studio's YouTube access against these pages. Each
   check below is a sentence or a link its policies require; a rewrite that
   drops one would fail the review, or lose an approval already given.
   Sources: the YouTube API Services Terms of Service and Developer
   Policies, and Google's OAuth verification requirements. */

// The footer's procession is drawn from image files, which only the app's
// own build knows how to read. The links are what is being checked.
vi.mock("next/image", () => ({ default: () => null }))

const privacy = renderToStaticMarkup(<PrivacyPage />)
const terms = renderToStaticMarkup(<TermsPage />)
const deletion = renderToStaticMarkup(<DataDeletionPage />)

describe("the privacy policy", () => {
  it("says the studio uses YouTube API Services", () => {
    expect(privacy).toContain("YouTube API Services")
  })

  it("links to Google's privacy policy", () => {
    expect(privacy).toContain('href="https://www.google.com/policies/privacy"')
  })

  it("says how to remove the studio's access in the Google account", () => {
    expect(privacy).toContain('href="https://security.google.com/settings/security/permissions"')
    expect(privacy).toContain("Disconnect")
  })

  it("deletes what it holds once access is removed at Google, with nothing more asked of the user", () => {
    expect(privacy).toContain("You do not need to disconnect the channel in the studio")
    expect(privacy).toContain("always within 30 calendar days of your removing access")
    // What Google's reviewers turned down in December 2026.
    expect(privacy).not.toContain("the studio still holds the channel information until")
  })

  it("keeps nothing from YouTube past 30 days unrefreshed, and carries out a deletion request within 7", () => {
    expect(privacy).toContain("never kept for more than 30 calendar days without being refreshed or deleted")
    expect(privacy).toContain(`within ${legal.deletionDays} calendar days of your request`)
    expect(privacy).not.toContain("connected accounts, posts and files stay until")
    expect(legal.deletionDays).toBeLessThanOrEqual(7)
  })

  it("commits to Google's Limited Use requirements", () => {
    expect(privacy).toContain('href="https://developers.google.com/terms/api-services-user-data-policy"')
    expect(privacy).toContain("Limited Use")
  })

  it("points to the deletion instructions and names who to write to", () => {
    expect(privacy).toContain('href="/data-deletion"')
    expect(privacy).toContain(`mailto:${legal.email}`)
    expect(privacy).toContain(legal.operator)
  })
})

describe("the terms of service", () => {
  it("say users agree to the YouTube Terms of Service, with the link", () => {
    expect(terms).toContain("you agree to be bound by the YouTube Terms of Service")
    expect(terms).toContain('href="https://www.youtube.com/t/terms"')
  })

  it("say access can be taken back at Google as well as in the studio", () => {
    expect(terms).toContain('href="https://security.google.com/settings/security/permissions"')
  })

  it("link to the privacy policy", () => {
    expect(terms).toContain('href="/privacy"')
  })
})

describe("the data deletion page", () => {
  it("says where to write and how long it takes", () => {
    expect(deletion).toContain(`mailto:${legal.email}`)
    expect(deletion).toContain(`within ${legal.deletionDays} calendar days`)
  })

  it("says how to remove access at Google, and that doing so is enough", () => {
    expect(deletion).toContain('href="https://security.google.com/settings/security/permissions"')
    expect(deletion).toContain("That is enough on its own")
  })
})

describe("the home page", () => {
  it("links to all three pages from its footer", () => {
    const footer = renderToStaticMarkup(<Footer />)
    for (const page of legal.pages) expect(footer).toContain(`href="${page.href}"`)
  })
})
