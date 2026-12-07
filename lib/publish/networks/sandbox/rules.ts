import { countGraphemes, validateCommon, type NetworkRules } from "@/lib/publish/types"

/* A pretend network for building and testing the publisher: it posts
   nowhere. Words in the text steer what it does (see adapter.ts). */
const base: Omit<NetworkRules, "validate"> = {
  id: "sandbox",
  name: "Sandbox",
  connect: { kind: "none" },
  maxChars: 280,
  textOnly: true,
  textRequired: false,
  media: {
    maxImages: 4,
    maxVideos: 1,
    mixed: false,
    imageMimes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
    videoMimes: ["video/mp4", "video/quicktime"],
    maxImageBytes: 20_000_000,
    maxVideoBytes: 1_000_000_000,
    maxVideoSeconds: null,
  },
  options: [],
  countText: countGraphemes,
}

export const sandboxRules: NetworkRules = { ...base, validate: (draft) => validateCommon(base, draft) }

/** What to type to make the sandbox misbehave, shown beside the composer. */
export const sandboxMarkers = [
  { marker: "[fail]", effect: "every account rejects the post" },
  { marker: "[partial]", effect: "the second account rejects it, the first takes it" },
  { marker: "[retry]", effect: "fails twice with a temporary error, then goes out" },
  { marker: "[processing]", effect: "is accepted, then takes two checks to finish" },
  { marker: "[unknown]", effect: "the attempt breaks with the outcome unknown" },
] as const
