import type { Icon } from "@phosphor-icons/react"
import {
  ButterflyIcon,
  FacebookLogoIcon,
  GlobeIcon,
  InstagramLogoIcon,
  LinkedinLogoIcon,
  ThreadsLogoIcon,
  YoutubeLogoIcon,
} from "@phosphor-icons/react/dist/ssr"

import { BrandMark } from "@/components/publish/network-brand"
import { cn } from "@/lib/utils"

/* Each network's mark, by its id, in the build for server components. The
   same list as network-icon.tsx keeps for the browser; the colour comes
   from network-brand.tsx either way. */
const marks: Record<string, Icon> = {
  instagram: InstagramLogoIcon,
  facebook: FacebookLogoIcon,
  threads: ThreadsLogoIcon,
  youtube: YoutubeLogoIcon,
  linkedin: LinkedinLogoIcon,
  bluesky: ButterflyIcon,
}

/** Decorative: whoever shows it says the network's name beside it, in
    sight or for a screen reader. `muted` greys it, for an account that is
    no longer connected. */
export function NetworkMark({ network, muted, className }: { network: string; muted?: boolean; className?: string }) {
  return (
    <BrandMark
      network={network}
      icon={marks[network] ?? GlobeIcon}
      weight="fill"
      muted={muted}
      className={cn("shrink-0", muted && "text-muted-foreground opacity-60", className)}
    />
  )
}
