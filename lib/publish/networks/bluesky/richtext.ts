/* Bluesky posts are plain text plus "facets": ranges of the text marked as
   a link, a hashtag or a mention. Without them a URL in a post is not
   clickable. Ranges count bytes of the UTF-8 text, start included, end
   excluded, which is not how JavaScript counts a string. */

export type Facet = {
  index: { byteStart: number; byteEnd: number }
  features: (
    | { $type: "app.bsky.richtext.facet#link"; uri: string }
    | { $type: "app.bsky.richtext.facet#tag"; tag: string }
    | { $type: "app.bsky.richtext.facet#mention"; did: string }
  )[]
}

const encoder = new TextEncoder()
const bytesBefore = (text: string, index: number) => encoder.encode(text.slice(0, index)).length

const LINK = /https?:\/\/[^\s<>"]+/g
// A tag starts a word, and is not only digits.
const TAG = /(^|\s)(#[^\s#]*[^\s#\d.,;:!?)\]}'"][^\s#]*)/g
const MENTION = /(^|\s)(@[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)+)/g
const TRAILING = /[.,;:!?)\]}'"]+$/

/** The handles mentioned in the text, without the @. */
export function mentionedHandles(text: string) {
  return [...text.matchAll(MENTION)].map((match) => match[2].slice(1).toLowerCase())
}

/** `dids` maps a handle to its account id; a mention with none is left as plain text. */
export function detectFacets(text: string, dids: Record<string, string> = {}): Facet[] {
  const facets: Facet[] = []
  const add = (start: number, shown: string, feature: Facet["features"][number]) =>
    facets.push({
      index: { byteStart: bytesBefore(text, start), byteEnd: bytesBefore(text, start + shown.length) },
      features: [feature],
    })

  for (const match of text.matchAll(LINK)) {
    // Punctuation that ends the sentence is not part of the address.
    const uri = match[0].replace(TRAILING, "")
    add(match.index, uri, { $type: "app.bsky.richtext.facet#link", uri })
  }
  for (const match of text.matchAll(TAG)) {
    const shown = match[2].replace(TRAILING, "")
    const tag = shown.slice(1)
    if (tag.length === 0 || tag.length > 64) continue
    add(match.index + match[1].length, shown, { $type: "app.bsky.richtext.facet#tag", tag })
  }
  for (const match of text.matchAll(MENTION)) {
    const did = dids[match[2].slice(1).toLowerCase()]
    if (did) add(match.index + match[1].length, match[2], { $type: "app.bsky.richtext.facet#mention", did })
  }
  return facets.sort((a, b) => a.index.byteStart - b.index.byteStart)
}
