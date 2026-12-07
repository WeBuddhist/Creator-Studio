import { FilmStripIcon, ImageIcon } from "@phosphor-icons/react/dist/ssr"

import type { MediaView } from "@/lib/media-rules"
import { cn } from "@/lib/utils"

/* One file, small. The link it is shown from is signed and private, so a
   plain <img>, not next/image, which would fetch it again from the server.
   The outline is black at a tenth, never a palette colour, so it does not
   tint the picture's edge. */
export function MediaThumb({ media, className }: { media: Pick<MediaView, "kind" | "url" | "altText" | "filename">; className?: string }) {
  const frame = cn("relative flex aspect-square items-center justify-center overflow-hidden bg-muted outline -outline-offset-1 outline-black/10", className)
  if (!media.url) {
    const Icon = media.kind === "video" ? FilmStripIcon : ImageIcon
    return (
      <div className={frame} title={media.filename}>
        <Icon className="size-6 text-muted-foreground" />
      </div>
    )
  }
  return (
    <div className={frame}>
      {media.kind === "video" ? (
        // The first frame stands in for a poster; #t nudges browsers that would show black.
        <video src={`${media.url}#t=0.1`} preload="metadata" muted playsInline className="size-full object-cover" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={media.url} alt={media.altText ?? ""} className="size-full object-cover" />
      )}
      {media.kind === "video" ? (
        <FilmStripIcon weight="fill" className="absolute right-1 bottom-1 size-4 text-white drop-shadow" />
      ) : null}
    </div>
  )
}
