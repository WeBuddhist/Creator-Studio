import { PublishNav } from "@/components/publish/publish-nav"

/* The publisher's frame inside the studio's: its three places along the
   top, the page below. */
export default function PublishLayout({ children }: LayoutProps<"/studio/publish">) {
  return (
    <div className="flex flex-1 flex-col">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <PublishNav />
      </div>
      {children}
    </div>
  )
}
