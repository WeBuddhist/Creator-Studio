"use client"

import { useSyncExternalStore } from "react"

const format = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" })
const subscribe = () => () => {}

/* A moment, written in the reader's own time zone and locale. The server
   knows neither, so it renders nothing and the browser fills it in; the
   <time> element carries the exact value either way. */
export function LocalTime({ iso, className }: { iso: string; className?: string }) {
  const text = useSyncExternalStore(
    subscribe,
    () => format.format(new Date(iso)),
    () => "",
  )
  return (
    <time dateTime={iso} className={className}>
      {text}
    </time>
  )
}
