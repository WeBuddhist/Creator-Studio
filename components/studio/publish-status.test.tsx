import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { ConnectBanner, PublishingBanner } from "@/components/studio/publish-status"
import type { AccountView } from "@/lib/social-accounts"

/* The banner on the studio's home, in each of its states, rendered to
   HTML from plausible data. It does not click anything. */

const account = (over: Partial<AccountView>): AccountView => ({
  id: "a",
  network: "bluesky",
  displayName: "Tenzin",
  handle: "tenzin.bsky.social",
  avatarUrl: null,
  profileUrl: null,
  status: "active",
  statusReason: null,
  ...over,
})

describe("with no account connected", () => {
  const html = renderToStaticMarkup(<ConnectBanner networks={["youtube", "bluesky"]} />)

  it("asks for one and leads to the accounts page", () => {
    expect(html).toContain("Connect a social account")
    expect(html).toContain('href="/studio/publish/accounts"')
    expect(html).toContain("Connect an account")
  })

  it("names each network it shows the mark of", () => {
    expect(html).toContain("YouTube")
    expect(html).toContain("Bluesky")
    expect(html).not.toContain("Instagram")
  })
})

describe("with accounts connected", () => {
  const accounts = [account({}), account({ id: "y", network: "youtube", displayName: "Dharma Talks", handle: "dharmatalks" })]

  it("counts the accounts and names each one, with the next post on the schedule", () => {
    const next = { id: "p1", scheduledAt: "2026-12-12T10:00:00.000Z", timezone: "Asia/Kolkata" }
    const html = renderToStaticMarkup(<PublishingBanner accounts={accounts} schedule={{ count: 3, next }} />)
    expect(html).toContain("Publishing to 2 accounts")
    expect(html).toContain("Tenzin on Bluesky")
    expect(html).toContain("Dharma Talks on YouTube")
    expect(html).toContain('href="/studio/publish/p1"')
    expect(html).toContain('dateTime="2026-12-12T10:00:00.000Z"')
    expect(html).toContain("2 more are scheduled")
    expect(html).toContain("New post")
    expect(html).toContain("Manage accounts")
  })

  it("says when nothing is scheduled, and counts one account in the singular", () => {
    const html = renderToStaticMarkup(<PublishingBanner accounts={[account({})]} schedule={{ count: 0, next: null }} />)
    expect(html).toContain("Publishing to 1 account")
    expect(html).toContain("Nothing is on the schedule.")
  })

  it("says which account needs reconnecting", () => {
    const broken = [...accounts, account({ id: "l", network: "linkedin", displayName: "Dharma Notes", status: "needs_reauth" })]
    const html = renderToStaticMarkup(<PublishingBanner accounts={broken} schedule={{ count: 0, next: null }} />)
    expect(html).toContain("Dharma Notes on LinkedIn needs reconnecting.")
  })

  it("shows five faces and counts the rest", () => {
    const many = Array.from({ length: 7 }, (_, index) => account({ id: `a${index}`, displayName: `Account ${index}` }))
    const html = renderToStaticMarkup(<PublishingBanner accounts={many} schedule={{ count: 0, next: null }} />)
    expect(html).toContain("Publishing to 7 accounts")
    expect(html).toContain("Account 4 on Bluesky")
    expect(html).not.toContain("Account 5 on Bluesky")
    expect(html).toContain("+2")
  })
})
