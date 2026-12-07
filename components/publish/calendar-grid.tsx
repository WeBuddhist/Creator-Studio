"use client"

import { useSyncExternalStore } from "react"
import Link from "next/link"

import type { PostView } from "@/lib/posts"
import { cn } from "@/lib/utils"

type Props = {
  /** The month shown, as "2026-12". */
  month: string
  posts: PostView[]
}

const subscribe = () => () => {}
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" })

/** The moment a post belongs to on the calendar: when it goes out, or when it went. */
const momentOf = (post: PostView) => new Date(post.scheduledAt ?? post.publishedAt ?? post.updatedAt)

const tone: Record<PostView["status"], string> = {
  draft: "border-border",
  scheduled: "border-primary bg-primary/10",
  publishing: "border-primary bg-primary/10",
  published: "border-border bg-muted",
  partial: "border-destructive bg-destructive/10",
  failed: "border-destructive bg-destructive/10",
}

/* A month of posts, each on the day it goes out or went, in the reader's
   own time zone. Which day a moment falls on depends on that zone, which
   only the browser knows, so the server renders the empty frame and the
   browser fills it in. */
export function CalendarGrid({ month, posts }: Props) {
  const onClient = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
  const [year, monthNumber] = month.split("-").map(Number)
  const first = new Date(year, monthNumber - 1, 1)
  // Weeks start on Monday; back up to the Monday on or before the 1st.
  const start = new Date(year, monthNumber - 1, 1 - ((first.getDay() + 6) % 7))
  const days = Array.from({ length: 42 }, (_, index) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + index))
  // Five rows are enough for most months; show the sixth only when it holds part of this one.
  const shown = days[35].getMonth() === first.getMonth() ? days : days.slice(0, 35)

  const byDay = new Map<string, PostView[]>()
  if (onClient) {
    for (const post of posts) {
      const key = dayKey(momentOf(post))
      byDay.set(key, [...(byDay.get(key) ?? []), post])
    }
  }
  const today = onClient ? dayKey(new Date()) : null

  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[42rem] grid-cols-7 border-t border-l">
        {WEEKDAYS.map((weekday) => (
          <div key={weekday} className="border-r border-b px-2 py-1.5 text-xs font-medium text-muted-foreground">
            {weekday}
          </div>
        ))}
        {shown.map((day) => {
          const inMonth = day.getMonth() === first.getMonth()
          const list = (byDay.get(dayKey(day)) ?? []).sort((a, b) => momentOf(a).getTime() - momentOf(b).getTime())
          return (
            <div key={dayKey(day)} className={cn("flex min-h-28 flex-col gap-1 border-r border-b p-1.5", !inMonth && "bg-muted/40")}>
              <span
                className={cn(
                  "flex size-6 items-center justify-center text-xs tabular-nums",
                  !inMonth && "text-muted-foreground",
                  dayKey(day) === today && "bg-primary font-medium text-primary-foreground",
                )}
              >
                {day.getDate()}
              </span>
              {list.slice(0, 3).map((post) => (
                <Link
                  key={post.id}
                  href={`/studio/publish/${post.id}`}
                  className={cn(
                    "flex flex-col border-l-2 px-1.5 py-1 text-xs leading-tight -outline-offset-2 outline-primary hover:opacity-80 focus-visible:outline-2",
                    tone[post.status],
                  )}
                >
                  <span className="text-muted-foreground tabular-nums">{time.format(momentOf(post))}</span>
                  <span className="truncate">{post.body.trim() || (post.media.length > 0 ? "Media post" : "No text")}</span>
                </Link>
              ))}
              {list.length > 3 ? <span className="px-1.5 text-xs text-muted-foreground">and {list.length - 3} more</span> : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}
