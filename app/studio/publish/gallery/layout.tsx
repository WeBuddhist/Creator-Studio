import { GalleryViews } from "@/components/publish/gallery-views"
import { NewPostButton } from "@/components/publish/new-post-button"

/* The gallery's frame: its name, the switch between its two views, and the
   way to a new post. All three belong to the static shell and stay put
   while the view below changes. The frame is as wide as the publisher's
   tabs above it, so both views start and end on the same edges. */
export default function GalleryLayout({ children }: LayoutProps<"/studio/publish/gallery">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-heading font-semibold tracking-tight">Gallery</h1>
        <div className="flex flex-wrap items-center gap-3">
          <GalleryViews />
          <NewPostButton />
        </div>
      </div>
      {children}
    </main>
  )
}
