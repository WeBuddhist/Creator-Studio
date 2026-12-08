"use client"

import { ErrorScreen } from "@/components/error-screen"

/* For anything outside the studio's own boundary (app/studio/error.tsx):
   the home page, the sign-in page, and the studio's frame itself. */
export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorScreen id="content" error={error} retry={retry} back={{ href: "/", label: "Go to the home page" }} />
}
