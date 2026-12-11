import { vi } from "vitest"

import type { JobMedia, PublishJob } from "@/lib/publish/types"

/* Stand-ins for the outside world in adapter tests: a `fetch` that answers
   from a list of routes and remembers what it was asked, and a job with
   files held in memory. */

export type Seen = { method: string; url: URL; headers: Headers; body: unknown }
type Answer = Response | ((seen: Seen) => Response | Promise<Response>)

export const json = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), { ...init, headers: { "Content-Type": "application/json", ...init.headers } })

/** Routes are tried in order; the first whose text is in "METHOD url" answers. */
export function stubFetch(routes: [match: string, answer: Answer][]) {
  const seen: Seen[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const url = new URL(String(input))
      const method = init.method ?? "GET"
      let body: unknown = init.body
      if (typeof body === "string") {
        try {
          body = JSON.parse(body)
        } catch {
          // Not JSON (a form): keep the text.
        }
      } else if (body instanceof ReadableStream) {
        body = new Uint8Array(await new Response(body).arrayBuffer())
      }
      const request: Seen = { method, url, headers: new Headers(init.headers), body }
      seen.push(request)
      const route = routes.find(([match]) => `${method} ${url}`.includes(match))
      if (!route) throw new Error(`No stub for ${method} ${url}`)
      return typeof route[1] === "function" ? route[1](request) : route[1].clone()
    }),
  )
  return seen
}

export function memoryMedia(bytes: Uint8Array, over: Partial<JobMedia> = {}): JobMedia {
  return {
    id: "media-1",
    kind: "image",
    mime: "image/png",
    bytes: bytes.byteLength,
    width: 800,
    height: 600,
    durationMs: null,
    altText: null,
    filename: "file.png",
    pullUrl: async () => "https://files.example/file.png",
    read: async (range) => (range ? bytes.subarray(range.start, range.end + 1) : bytes),
    stream: async () => new Response(bytes as BodyInit).body!,
    ...over,
  }
}

export function job(over: Omit<Partial<PublishJob>, "account"> & { account?: Partial<PublishJob["account"]> } = {}): PublishJob {
  return {
    targetId: "target-1",
    body: "Hello",
    options: {},
    media: [],
    attempt: 1,
    heartbeat: async () => {},
    ...over,
    account: {
      id: "account-1",
      externalId: "did:plc:tenzin",
      handle: "tenzin.bsky.social",
      meta: {},
      accessToken: "access",
      ...over.account,
    },
  }
}

/** A token that says when it expires, as Bluesky's do. */
export const fakeJwt = (expiresAt: Date) =>
  ["h", Buffer.from(JSON.stringify({ exp: Math.floor(expiresAt.getTime() / 1000) })).toString("base64url"), "s"].join(".")
