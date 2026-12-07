import { countGraphemes, validateCommon, type NetworkRules } from "@/lib/publish/types"

/* Bluesky, from its own record definitions (app.bsky.feed.post and the
   embeds): 300 characters counted as a reader would, up to four images of
   2 MB each, or one MP4 of up to 300 MB. No app review: any account can
   be connected with an app password. */
const base: Omit<NetworkRules, "validate"> = {
  id: "bluesky",
  name: "Bluesky",
  connect: {
    kind: "credentials",
    intro:
      "Bluesky connects with an app password: a separate password you create for the studio, which you can revoke at any time. Your main password is never needed.",
    fields: [
      { name: "handle", label: "Handle", type: "text", placeholder: "you.bsky.social" },
      {
        name: "appPassword",
        label: "App password",
        type: "password",
        placeholder: "xxxx-xxxx-xxxx-xxxx",
        help: "In Bluesky: Settings, Privacy and security, App passwords, Add app password.",
      },
    ],
    helpUrl: { href: "https://bsky.app/settings/app-passwords", label: "Create an app password" },
  },
  maxChars: 300,
  textOnly: true,
  textRequired: false,
  media: {
    maxImages: 4,
    maxVideos: 1,
    mixed: false,
    imageMimes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
    videoMimes: ["video/mp4"],
    maxImageBytes: 2_000_000,
    maxVideoBytes: 300_000_000,
    maxVideoSeconds: null,
  },
  options: [],
  countText: countGraphemes,
}

export const blueskyRules: NetworkRules = { ...base, validate: (draft) => validateCommon(base, draft) }
