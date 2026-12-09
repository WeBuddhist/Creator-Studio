import { useId } from "react"
import type { Icon, IconWeight } from "@phosphor-icons/react"

/* Each network's own colour, by its id in lib/publish/registry.ts. Threads'
   mark is black, so it takes the page's ink. A network without a colour here
   takes the colour of the text around it. */
const colors: Record<string, string> = {
  facebook: "#0866FF",
  threads: "var(--foreground)",
  youtube: "#FF0000",
  linkedin: "#0A66C2",
  bluesky: "#1185FE",
}

/** Instagram has no single colour: its mark is this sweep, from the bottom
    left corner to the top right. */
const INSTAGRAM = ["#FFD600", "#FF7A00", "#FF0069", "#D300C5", "#7638FA"]

/**
 * A network's mark in the network's own colour. The icon is handed in, not
 * imported, so this works with either build of the icon set: the one for
 * server components and the one for client components.
 *
 * `muted` drops the colour, for an account that is no longer connected: the
 * mark then takes the colour of the text around it.
 *
 * Decorative: whoever shows it says the network's name beside it.
 */
export function BrandMark({
  network,
  icon: Mark,
  weight,
  muted,
  className,
}: {
  network: string
  icon: Icon
  weight?: IconWeight
  muted?: boolean
  className?: string
}) {
  const gradient = useId()

  if (muted) return <Mark weight={weight} aria-hidden className={className} />

  if (network === "instagram") {
    return (
      <Mark weight={weight} aria-hidden className={className} fill={`url(#${gradient})`}>
        <defs>
          {/* In the icon's own 256 by 256 box. */}
          <linearGradient id={gradient} gradientUnits="userSpaceOnUse" x1="32" y1="224" x2="224" y2="32">
            {INSTAGRAM.map((color, index) => (
              <stop key={color} offset={index / (INSTAGRAM.length - 1)} stopColor={color} />
            ))}
          </linearGradient>
        </defs>
      </Mark>
    )
  }

  return <Mark weight={weight} aria-hidden className={className} style={{ color: colors[network] }} />
}
