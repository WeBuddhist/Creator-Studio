import Image from "next/image"

import logoMark from "@/public/logo-mark.png"
import { cn } from "@/lib/utils"
import { site } from "@/lib/site"

/**
 * The snow lion mark, from the WeBuddhist Buddhist-Creator-Web repository.
 * Always decorative: the name beside it, or the link's label, says what it is.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <Image
      src={logoMark}
      alt=""
      width={36}
      height={36}
      loading="eager"
      className={cn("size-9 shrink-0", className)}
    />
  )
}

export function Logo() {
  return (
    <span className="flex items-center gap-2 text-sm font-semibold">
      <LogoMark />
      {site.name}
    </span>
  )
}
