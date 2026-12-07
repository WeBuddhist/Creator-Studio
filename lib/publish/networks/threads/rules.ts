import { validateCommon, type NetworkRules } from "@/lib/publish/types"

/* Threads: 500 characters, alone or with up to ten images or one video.
   Like Instagram it fetches files from a link the studio gives it. Limits
   are from Meta's Threads posts guide. */

const EMOJI = /\p{Extended_Pictographic}/u
const utf8 = new TextEncoder()

/** Threads counts a character as one, except an emoji, which costs its length in UTF-8 bytes. */
function countThreads(text: string) {
  let count = 0
  for (const { segment } of new Intl.Segmenter("en", { granularity: "grapheme" }).segment(text)) {
    count += EMOJI.test(segment) ? utf8.encode(segment).length : [...segment].length
  }
  return count
}

const base: Omit<NetworkRules, "validate"> = {
  id: "threads",
  name: "Threads",
  connect: { kind: "oauth", intro: "You will be sent to Threads to allow the studio to publish for you." },
  maxChars: 500,
  textOnly: true,
  textRequired: false,
  media: {
    maxImages: 10,
    maxVideos: 1,
    mixed: false,
    imageMimes: ["image/jpeg", "image/png"],
    videoMimes: ["video/mp4", "video/quicktime"],
    maxImageBytes: 8_000_000,
    maxVideoBytes: 1_000_000_000,
    maxVideoSeconds: 5 * 60,
  },
  options: [],
  countText: countThreads,
}

export const threadsRules: NetworkRules = {
  ...base,
  validate(draft) {
    const issues = validateCommon(base, draft)
    const links = new Set(draft.body.match(/https?:\/\/[^\s<>"]+/g) ?? [])
    if (links.size > 5) issues.push({ level: "error", code: "links", message: "Threads allows 5 different links in a post." })
    return issues
  },
}
