import { validateCommon, type NetworkRules } from "@/lib/publish/types"

/* Instagram, through Meta's "Unified login" (see ./adapter.ts).
   Professional (Business or Creator) accounts only, shared through a Meta
   business portfolio chosen or made during the sign-in. A post is one JPEG, a carousel of JPEGs, or one
   video, which goes out as a Reel; there are no text-only posts. Instagram
   fetches the files itself from a link the studio gives it. Limits are
   from Meta's IG User Media reference. */
const base: Omit<NetworkRules, "validate"> = {
  id: "instagram",
  name: "Instagram",
  connect: {
    kind: "oauth",
    intro:
      "You will be sent to Meta, where you sign in with Instagram or Facebook, pick a Meta business portfolio (or make one there) and choose the account to share. The account must be a professional one (Business or Creator); a personal account can be switched in Instagram's settings.",
  },
  maxChars: 2200,
  textOnly: false,
  textRequired: false,
  media: {
    maxImages: 10,
    maxVideos: 1,
    mixed: false,
    imageMimes: ["image/jpeg"],
    videoMimes: ["video/mp4", "video/quicktime"],
    maxImageBytes: 8_000_000,
    maxVideoBytes: 300_000_000,
    maxVideoSeconds: 15 * 60,
  },
  options: [],
  countText: (text) => text.length,
}

export const instagramRules: NetworkRules = {
  ...base,
  validate(draft) {
    const issues = validateCommon(base, draft)
    if ((draft.body.match(/(^|\s)#[^\s#]+/g) ?? []).length > 30) {
      issues.push({ level: "error", code: "hashtags", message: "Instagram allows 30 hashtags in a caption." })
    }
    if ((draft.body.match(/(^|\s)@[\w.]+/g) ?? []).length > 20) {
      issues.push({ level: "error", code: "mentions", message: "Instagram allows 20 mentions in a caption." })
    }
    for (const item of draft.media) {
      if (item.kind === "image" && item.width && item.height) {
        const ratio = item.width / item.height
        // Between 4:5 (portrait) and 1.91:1 (landscape); outside it Instagram refuses or crops.
        if (ratio < 0.79 || ratio > 1.92) {
          issues.push({
            level: "warning",
            code: "aspect",
            message: "Instagram takes images between 4:5 and 1.91:1. One here is outside that and may be refused.",
          })
          break
        }
      }
      if (item.kind === "video" && item.durationMs !== null && item.durationMs < 3000) {
        issues.push({ level: "error", code: "video_short", message: "Instagram needs a video of at least 3 seconds." })
      }
    }
    return issues
  },
}
