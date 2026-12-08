"use client"

import { useSyncExternalStore } from "react"
import Link from "next/link"
import { CheckIcon, ClockIcon, PaperPlaneTiltIcon, PencilSimpleIcon, WarningIcon, type Icon } from "@phosphor-icons/react"

import { Skeleton } from "@/components/ui/skeleton"
import { postStatusLabel } from "@/components/publish/status"
import type { PostView } from "@/lib/posts"
import { cn } from "@/lib/utils"

type Props = {
  /** The month shown, as "2026-12". */
  month: string
  posts: PostView[]
}

const subscribe = () => () => {}
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const pad = (value: number) => String(value).padStart(2, "0")
/** A day as <time> wants it, and as the key posts are grouped by. */
const dayKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" })
/* A day in full, for a screen reader and for the list on a phone. English
   like the rest of the page, so the server and the browser write the same. */
const fullDay = new Intl.DateTimeFormat("en", { weekday: "long", day: "numeric", month: "long" })

/** The moment a post belongs to on the calendar: when it goes out, or when it went. */
const momentOf = (post: PostView) => new Date(post.scheduledAt ?? post.publishedAt ?? post.updatedAt)

/* A post's state is drawn twice, as a colour and as a mark, so it does not
   rest on telling the colours apart. The words come from status.tsx. */
const looks: Record<PostView["status"], { mark: Icon; tone: string }> = {
  draft: { mark: PencilSimpleIcon, tone: "border-border" },
  scheduled: { mark: ClockIcon, tone: "border-primary bg-primary/10" },
  publishing: { mark: PaperPlaneTiltIcon, tone: "border-primary bg-primary/10" },
  published: { mark: CheckIcon, tone: "border-border bg-muted" },
  partial: { mark: WarningIcon, tone: "border-destructive bg-destructive/10" },
  failed: { mark: WarningIcon, tone: "border-destructive bg-destructive/10" },
}

/* A month of posts, each on the day it goes out or went, in the reader's
   own time zone. Which day a moment falls on depends on that zone, which
   only the browser knows, so the server renders the empty frame and the
   browser fills it in.

   From `md` up it is a month grid. Seven columns do not fit a phone, so
   below that it is the same posts as a list of the days that have any. */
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
    const inOrder = [...posts].sort((a, b) => momentOf(a).getTime() - momentOf(b).getTime())
    for (const post of inOrder) {
      const key = dayKey(momentOf(post))
      byDay.set(key, [...(byDay.get(key) ?? []), post])
    }
  }
  const today = onClient ? dayKey(new Date()) : null
  const inMonth = (day: Date) => day.getMonth() === first.getMonth()

  return (
    <>
      <div className="border-t border-l max-md:hidden">
        {/* For the eye only: each day below says its own weekday to a screen reader. */}
        <div aria-hidden className="grid grid-cols-7">
          {WEEKDAYS.map((weekday) => (
            <div key={weekday} className="border-r border-b px-2 py-1.5 text-xs font-medium text-muted-foreground">
              {weekday}
            </div>
          ))}
        </div>
        <ol className="grid grid-cols-7">
          {shown.map((day) => {
            const key = dayKey(day)
            const list = byDay.get(key) ?? []
            return (
              <li key={key} className={cn("flex min-h-28 min-w-0 flex-col gap-1 border-r border-b p-1.5", !inMonth(day) && "bg-muted/40")}>
                <DayNumber day={day} dimmed={!inMonth(day)} isToday={key === today} />
                {list.slice(0, 3).map((post) => (
                  <PostChip key={post.id} post={post} />
                ))}
                {list.length > 3 ? <span className="px-1.5 text-xs text-muted-foreground">and {list.length - 3} more</span> : null}
              </li>
            )
          })}
        </ol>
      </div>

      <div className="md:hidden">
        {onClient ? (
          <Agenda days={shown.filter((day) => inMonth(day) && byDay.has(dayKey(day)))} byDay={byDay} today={today} />
        ) : (
          <div role="status" className="flex flex-col gap-3">
            <span className="sr-only">Loading the month</span>
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        )}
      </div>
    </>
  )
}

/** The number in a day's corner. Today's is filled, and says so. */
function DayNumber({ day, dimmed, isToday }: { day: Date; dimmed: boolean; isToday: boolean }) {
  return (
    <time
      dateTime={dayKey(day)}
      aria-current={isToday ? "date" : undefined}
      className={cn(
        "flex size-6 items-center justify-center text-xs tabular-nums",
        dimmed && "text-muted-foreground",
        isToday && "bg-primary font-semibold text-primary-foreground",
      )}
    >
      <span aria-hidden>{day.getDate()}</span>
      <span className="sr-only">
        {fullDay.format(day)}
        {isToday ? ", today" : ""}
      </span>
    </time>
  )
}

/* One post on its day: a mark for its state, the time, and how it begins.
   The state's name is always there for a screen reader, and written out
   where there is room for it (`spelled`). */
function PostChip({ post, spelled = false }: { post: PostView; spelled?: boolean }) {
  const { mark: Mark, tone } = looks[post.status]
  const status = postStatusLabel(post.status)
  return (
    <Link
      href={`/studio/publish/${post.id}`}
      className={cn(
        "flex flex-col gap-0.5 border-l-2 px-1.5 py-1 text-xs leading-tight -outline-offset-2 outline-primary hover:opacity-80 focus-visible:outline-2",
        spelled && "gap-1 px-3 py-2 text-sm",
        tone,
      )}
    >
      <span className="flex items-center gap-1 font-medium tabular-nums">
        <Mark aria-hidden weight="bold" className={cn("shrink-0", spelled ? "size-3.5" : "size-3")} />
        <span>{time.format(momentOf(post))}</span>
        <span className={spelled ? "font-normal" : "sr-only"}>
          {spelled ? "· " : ", "}
          {status}
        </span>
      </span>
      <span className="truncate">{post.body.trim() || (post.media.length > 0 ? "Media post" : "No text")}</span>
    </Link>
  )
}

/** The month on a phone: only the days with something on them, in order. */
function Agenda({ days, byDay, today }: { days: Date[]; byDay: Map<string, PostView[]>; today: string | null }) {
  if (days.length === 0) {
    return <p className="border border-dashed p-4 text-sm text-muted-foreground">Nothing is scheduled for this month, and nothing went out in it.</p>
  }
  return (
    <ol className="flex flex-col border">
      {days.map((day) => {
        const key = dayKey(day)
        return (
          <li key={key} className="flex flex-col gap-2 border-b p-4 last:border-b-0">
            <h2 className="flex items-baseline gap-2 text-sm font-medium">
              <time dateTime={key} aria-current={key === today ? "date" : undefined}>
                {fullDay.format(day)}
              </time>
              {key === today ? <span className="text-xs font-normal text-muted-foreground">Today</span> : null}
            </h2>
            <ul className="flex flex-col gap-1.5">
              {(byDay.get(key) ?? []).map((post) => (
                <li key={post.id}>
                  <PostChip post={post} spelled />
                </li>
              ))}
            </ul>
          </li>
        )
      })}
    </ol>
  )
}
