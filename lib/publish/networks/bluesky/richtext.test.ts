import { describe, expect, it } from "vitest"

import { detectFacets, mentionedHandles } from "@/lib/publish/networks/bluesky/richtext"

const slice = (text: string, facet: { index: { byteStart: number; byteEnd: number } }) =>
  Buffer.from(text).subarray(facet.index.byteStart, facet.index.byteEnd).toString()

describe("Bluesky facets", () => {
  it("marks a link without the full stop that ends the sentence", () => {
    const text = "Read it at https://example.com/a?b=1."
    const [facet] = detectFacets(text)
    expect(slice(text, facet)).toBe("https://example.com/a?b=1")
    expect(facet.features[0]).toEqual({ $type: "app.bsky.richtext.facet#link", uri: "https://example.com/a?b=1" })
  })

  it("counts bytes, not characters, so text after Tibetan or an emoji still lines up", () => {
    const text = "བཀྲ་ཤིས་བདེ་ལེགས 🙏 #dharma https://example.com"
    const facets = detectFacets(text)
    expect(facets.map((facet) => slice(text, facet))).toEqual(["#dharma", "https://example.com"])
    expect(facets[0].features[0]).toEqual({ $type: "app.bsky.richtext.facet#tag", tag: "dharma" })
  })

  it("leaves numbers and a bare # alone, and takes a tag in any script", () => {
    expect(detectFacets("Verse #1 and # nothing")).toEqual([])
    const text = "#བོད་ཡིག"
    expect(slice(text, detectFacets(text)[0])).toBe(text)
  })

  it("marks a mention only when the account was found", () => {
    const text = "With @pema.bsky.social and @nobody.example.com"
    expect(mentionedHandles(text)).toEqual(["pema.bsky.social", "nobody.example.com"])
    const facets = detectFacets(text, { "pema.bsky.social": "did:plc:pema" })
    expect(facets).toHaveLength(1)
    expect(slice(text, facets[0])).toBe("@pema.bsky.social")
    expect(facets[0].features[0]).toEqual({ $type: "app.bsky.richtext.facet#mention", did: "did:plc:pema" })
  })
})
