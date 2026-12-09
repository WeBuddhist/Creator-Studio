import Link from "next/link"

import { Button } from "@/components/ui/button"

/* A post's address that leads to no post of this creator's: deleted, never
   theirs, or mistyped. The page says the same for all three. */
export default function PostNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 py-8 sm:px-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-heading font-semibold tracking-tight">This post is not here</h1>
        <p className="text-sm text-pretty text-muted-foreground">
          It may have been deleted, or the link may not be complete. Posts that still exist are in the gallery.
        </p>
      </div>
      <div>
        <Button render={<Link href="/studio/publish/gallery" />} nativeButton={false}>
          Go to the gallery
        </Button>
      </div>
    </main>
  )
}
