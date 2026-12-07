import { validateCommon, type NetworkRules } from "@/lib/publish/types"

/* Facebook Pages. The API posts to Pages a person manages, never to a
   personal profile. Text alone, with up to ten photos, or with one video;
   Facebook fetches the files from a link the studio gives it. Photo limits
   are from the Page Photos reference. */
const base: Omit<NetworkRules, "validate"> = {
  id: "facebook",
  name: "Facebook",
  connect: {
    kind: "oauth",
    intro:
      "You will be sent to Facebook to choose which of your Pages the studio may publish to. Facebook only lets apps post to Pages, not to personal profiles.",
  },
  maxChars: 63_206,
  textOnly: true,
  textRequired: false,
  media: {
    maxImages: 10,
    maxVideos: 1,
    mixed: false,
    imageMimes: ["image/jpeg", "image/png", "image/gif"],
    videoMimes: ["video/mp4", "video/quicktime"],
    maxImageBytes: 10_000_000,
    maxVideoBytes: 1_000_000_000,
    maxVideoSeconds: null,
  },
  options: [],
  countText: (text) => text.length,
}

export const facebookRules: NetworkRules = { ...base, validate: (draft) => validateCommon(base, draft) }
