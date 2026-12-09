import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { PublishDesk } from "@/components/studio/publish-desk"
import type { PostView } from "@/lib/posts"

/* The desk on the studio's home, rendered to HTML from plausible data. It
   does not click anything. */

const post = (over: Partial<PostView>): PostView => ({
  id: "p",
  body: "A verse for the morning",
  status: "draft",
  scheduledAt: null,
  timezone: null,
  publishedAt: null,
  updatedAt: "2026-12-09T08:00:00.000Z",
  media: [],
  targets: [],
  ...over,
})

const target = (over: Partial<PostView["targets"][number]>): PostView["targets"][number] => ({
  id: "t",
  network: "bluesky",
  accountId: "a",
  accountName: "Tenzin",
  accountHandle: null,
  accountConnected: true,
  status: "pending",
  bodyOverride: null,
  options: {},
  attemptCount: 0,
  errorMessage: null,
  externalUrl: null,
  runAt: null,
  ...over,
})

describe("with nothing in hand", () => {
  const html = renderToStaticMarkup(<PublishDesk scheduled={[]} drafts={[]} attention={[]} />)

  it("says so in each panel and leads to the composer", () => {
    expect(html).toContain("No scheduled posts")
    expect(html).toContain("Nothing is on the schedule.")
    expect(html).toContain("No drafts")
    expect(html).toContain("Schedule a post")
    expect(html).toContain("Nothing is waiting to be finished.")
    expect(html).toContain("Write a post")
    expect(html).toContain('href="/studio/publish"')
  })

  it("keeps the attention panel off the page", () => {
    expect(html).not.toContain("Needs attention")
  })
})

describe("with posts in hand", () => {
  const scheduled = post({
    id: "s1",
    status: "scheduled",
    scheduledAt: "2026-12-12T10:00:00.000Z",
    targets: [target({ id: "t1" }), target({ id: "t2", network: "youtube", options: { title: "Why we sit" } })],
  })
  const draft = post({ id: "d1", body: "", media: [], targets: [] })
  const failed = post({ id: "f1", status: "partial", targets: [target({ id: "t3", status: "failed" })] })
  const html = renderToStaticMarkup(<PublishDesk scheduled={[scheduled]} drafts={[draft]} attention={[failed]} />)

  it("opens each post from its row, with its time and where it goes", () => {
    expect(html).toContain('href="/studio/publish/s1"')
    expect(html).toContain('dateTime="2026-12-12T10:00:00.000Z"')
    expect(html).toContain("Goes out")
    expect(html).toContain("Bluesky")
    expect(html).toContain("YouTube")
    // A post with a title is known by it.
    expect(html).toContain("Why we sit")
  })

  it("names an empty draft, and says how a failed post stands", () => {
    expect(html).toContain('href="/studio/publish/d1"')
    expect(html).toContain("Empty draft")
    expect(html).toContain("Needs attention")
    expect(html).toContain("Partly published")
  })

  it("leads to the calendar and to each kind in the gallery", () => {
    expect(html).toContain('href="/studio/publish/gallery/calendar"')
    expect(html).toContain('href="/studio/publish/gallery?show=drafts"')
    expect(html).toContain('href="/studio/publish/gallery?show=failed"')
  })
})
