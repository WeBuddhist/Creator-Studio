import {
  ButterflyIcon,
  FacebookLogoIcon,
  GlobeIcon,
  InstagramLogoIcon,
  LinkedinLogoIcon,
  ThreadsLogoIcon,
  YoutubeLogoIcon,
  type Icon,
} from "@phosphor-icons/react"

import { cn } from "@/lib/utils"

/* Each network's own mark, by its id in lib/publish/registry.ts. Bluesky's
   is the butterfly. A network without one here gets a globe, so adding a
   network never breaks a page. */
const icons: Record<string, Icon> = {
  instagram: InstagramLogoIcon,
  facebook: FacebookLogoIcon,
  threads: ThreadsLogoIcon,
  youtube: YoutubeLogoIcon,
  linkedin: LinkedinLogoIcon,
  bluesky: ButterflyIcon,
}

/** Decorative: always shown beside the network's name, which says it. */
export function NetworkIcon({ network, className }: { network: string; className?: string }) {
  const Mark = icons[network] ?? GlobeIcon
  return <Mark weight="fill" aria-hidden className={cn("size-4 shrink-0", className)} />
}
