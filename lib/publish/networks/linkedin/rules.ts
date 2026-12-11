import { validateCommon, type NetworkRules } from "@/lib/publish/types"

/* LinkedIn, to a member's own profile, through the self-serve "Share on
   LinkedIn" product. Text alone, with up to twenty images, or with one
   MP4. Company pages need a separate approval from LinkedIn and are not
   offered. Media limits are from LinkedIn's Images and Videos API pages
   (which give 500 MB for video in one place and 5 GB in another; the
   lower is used). */
const base: Omit<NetworkRules, "validate"> = {
  id: "linkedin",
  name: "LinkedIn",
  connect: {
    kind: "oauth",
    intro:
      "You will be sent to LinkedIn to allow the studio to post to your own profile. LinkedIn asks you to allow it again about every two months.",
  },
  maxChars: 3000,
  textOnly: true,
  textRequired: false,
  media: {
    maxImages: 20,
    maxVideos: 1,
    mixed: false,
    imageMimes: ["image/jpeg", "image/png", "image/gif"],
    videoMimes: ["video/mp4"],
    maxImageBytes: 20_000_000,
    maxVideoBytes: 500_000_000,
    maxVideoSeconds: 30 * 60,
  },
  options: [],
  countText: (text) => text.length,
}

export const linkedinRules: NetworkRules = {
  ...base,
  validate(draft) {
    const issues = validateCommon(base, draft)
    const video = draft.media.find((item) => item.kind === "video")
    if (video && video.durationMs !== null && video.durationMs < 3000) {
      issues.push({ level: "error", code: "video_short", message: "LinkedIn needs a video of at least 3 seconds." })
    }
    return issues
  },
}
