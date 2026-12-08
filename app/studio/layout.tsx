import type { Metadata } from "next"
import { Suspense } from "react"

import { QueryProvider } from "@/components/query-provider"
import { Account, AccountSkeleton } from "@/components/studio/account"
import { StudioShell } from "@/components/studio/studio-shell"
import { site } from "@/lib/site"

export const metadata: Metadata = {
  title: { default: `Studio · ${site.name}`, template: `%s · ${site.name}` },
  robots: { index: false },
}

/* The studio's frame: the page as a sheet, with the menu underneath it
   (components/studio/studio-shell.tsx). Nothing here reads the session, so
   the frame is part of the static shell and is on screen at once; the
   account at the foot of the menu and each page stream in behind their own
   boundaries. The proxy has already turned away anyone without a session,
   and every page checks again. */
export default function StudioLayout({ children }: LayoutProps<"/studio">) {
  return (
    <QueryProvider>
      <StudioShell
        account={
          <Suspense fallback={<AccountSkeleton />}>
            <Account />
          </Suspense>
        }
      >
        {children}
      </StudioShell>
    </QueryProvider>
  )
}
