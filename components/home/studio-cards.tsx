import type { ReactNode } from "react"
import type { Icon } from "@phosphor-icons/react"
import {
  ArticleIcon,
  BooksIcon,
  CalendarBlankIcon,
  CheckIcon,
  ClockIcon,
  CompassIcon,
  FacebookLogoIcon,
  FilmSlateIcon,
  FilmStripIcon,
  InstagramLogoIcon,
  LightningIcon,
  LinkedinLogoIcon,
  MagnifyingGlassIcon,
  PaperPlaneTiltIcon,
  PlayIcon,
  QuotesIcon,
  TextAlignLeftIcon,
  ThreadsLogoIcon,
  YoutubeLogoIcon,
} from "@phosphor-icons/react/dist/ssr"

import { BrandMark } from "@/components/publish/network-brand"
import { cn } from "@/lib/utils"

/**
 * Static pictures of the studio's tools, drawn in markup so they stay sharp at
 * any zoom. They are illustrations only: every place that renders them hides
 * them from assistive technology and describes the feature in real text.
 */

type CardProps = { className?: string }

function MockCard({
  icon: Glyph,
  label,
  meta,
  className,
  children,
}: {
  icon: Icon
  label: string
  meta?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        "flex flex-col border bg-card text-xs text-card-foreground",
        className
      )}
    >
      <div className="flex h-9 shrink-0 items-center gap-2 border-b px-3">
        <Glyph className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="font-medium">{label}</span>
        {meta ? (
          <span className="ml-auto truncate pl-2 text-muted-foreground">
            {meta}
          </span>
        ) : null}
      </div>
      {children}
    </div>
  )
}

const passages = [
  {
    title: "Bodhicaryāvatāra 8.129",
    source: "Śāntideva",
    summary: "All the joy in the world comes from wishing others happy.",
  },
  {
    title: "Thirty-Seven Practices, verse 11",
    source: "Tokmé Zangpo",
    summary: "Suffering follows from wanting happiness for oneself alone.",
  },
  {
    title: "Eight Verses for Training the Mind",
    source: "Langri Thangpa",
    summary: "Holding others as dearer than oneself.",
  },
]

export function LibraryCard({ className }: CardProps) {
  return (
    <MockCard
      icon={BooksIcon}
      label="Library"
      meta="3 passages"
      className={className}
    >
      <div className="flex flex-col gap-2 p-3">
        <div className="flex h-8 items-center gap-2 border px-2.5">
          <MagnifyingGlassIcon className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate">where does happiness come from</span>
        </div>
        <div className="flex flex-col">
          {passages.map((passage, index) => (
            <div
              key={passage.title}
              className={cn(
                "flex flex-col gap-0.5 border-l-2 border-transparent py-2 pr-1 pl-2.5",
                index === 0 && "border-primary bg-primary/5"
              )}
            >
              <span className="font-medium">{passage.title}</span>
              <span className="text-muted-foreground">{passage.source}</span>
              <span className="mt-1 leading-normal">{passage.summary}</span>
            </div>
          ))}
        </div>
      </div>
    </MockCard>
  )
}

export function PassageCard({ className }: CardProps) {
  return (
    <MockCard
      icon={QuotesIcon}
      label="Passage"
      meta="Cited in script"
      className={className}
    >
      <div className="flex flex-col gap-2.5 p-3">
        <p lang="bo" className="text-sm leading-[1.9]">
          འཇིག་རྟེན་བདེ་བ་ཇི་སྙེད་པ། །
          <br />
          དེ་ཀུན་གཞན་བདེ་འདོད་ལས་བྱུང་། །
        </p>
        <p className="leading-normal">
          Whatever joy there is in this world comes from wishing others to be
          happy.
        </p>
        <p className="text-muted-foreground">
          Bodhicaryāvatāra 8.129 · Śāntideva
        </p>
      </div>
    </MockCard>
  )
}

const scriptBeats = [
  {
    label: "Hook",
    time: "0:00",
    text: "We spend our lives chasing our own happiness. Śāntideva says we have it backwards.",
  },
  {
    label: "Verse",
    time: "0:08",
    text: "“Whatever joy there is in this world comes from wishing others to be happy.”",
    cited: true,
  },
  {
    label: "Reflection",
    time: "0:22",
    text: "Think of the last time you felt truly light. Chances are, you were helping someone.",
  },
  {
    label: "Close",
    time: "0:48",
    text: "Today, try one kind act that nobody will see.",
  },
]

export function ScriptCard({ className }: CardProps) {
  return (
    <MockCard
      icon={ArticleIcon}
      label="Script"
      meta="60 sec · Reel"
      className={className}
    >
      <div className="flex flex-col gap-3 p-3">
        <p className="text-sm font-medium">Where happiness comes from</p>
        <div className="flex flex-col gap-2.5">
          {scriptBeats.map((beat) => (
            <div key={beat.label} className="flex flex-col gap-0.5">
              <div className="flex items-baseline justify-between text-muted-foreground">
                <span className="tracking-[0.05em] uppercase">
                  {beat.label}
                </span>
                <span className="tabular-nums">{beat.time}</span>
              </div>
              <p className="leading-normal">
                {beat.text}
                {beat.cited ? (
                  <span className="ml-1 bg-primary/10 px-1 font-medium text-primary">
                    1
                  </span>
                ) : null}
              </p>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between border-t pt-2.5 text-muted-foreground">
          <span>1 · Bodhicaryāvatāra 8.129</span>
          <span className="tabular-nums">148 words</span>
        </div>
      </div>
    </MockCard>
  )
}

const hooks = [
  "We spend our lives chasing our own happiness.",
  "What if the fastest way to feel better is to stop thinking about yourself?",
  "A 1,300-year-old verse about where joy really comes from.",
]

export function HooksCard({ className }: CardProps) {
  return (
    <MockCard
      icon={TextAlignLeftIcon}
      label="Hook variants"
      meta="3"
      className={className}
    >
      <div className="flex flex-col gap-1.5 p-3">
        {hooks.map((hook, index) => (
          <div
            key={hook}
            className={cn(
              "flex items-start gap-2 border px-2.5 py-2 leading-normal",
              index === 0 && "border-primary bg-primary/5"
            )}
          >
            <span
              className={cn(
                "mt-0.5 flex size-3.5 shrink-0 items-center justify-center border",
                index === 0 &&
                  "border-primary bg-primary text-primary-foreground"
              )}
            >
              {index === 0 ? <CheckIcon weight="bold" className="size-2.5" /> : null}
            </span>
            <span>{hook}</span>
          </div>
        ))}
      </div>
    </MockCard>
  )
}

const skills: { icon: Icon; name: string; detail: string }[] = [
  {
    icon: QuotesIcon,
    name: "Verse explainer",
    detail: "One verse, one idea, 60 seconds",
  },
  {
    icon: FilmStripIcon,
    name: "Dharma talk recap",
    detail: "Turn a long teaching into clips",
  },
  {
    icon: CompassIcon,
    name: "Guided meditation",
    detail: "A paced script with pauses",
  },
  {
    icon: CalendarBlankIcon,
    name: "Festival greeting",
    detail: "Losar, Saga Dawa and more",
  },
]

export function SkillsCard({ className }: CardProps) {
  return (
    <MockCard
      icon={LightningIcon}
      label="Skills"
      meta="Directory"
      className={className}
    >
      <div className="flex flex-col p-1.5">
        {skills.map((skill, index) => (
          <div
            key={skill.name}
            className={cn(
              "flex items-center gap-2.5 px-1.5 py-2",
              index === 0 && "bg-primary/5"
            )}
          >
            <span className="flex size-8 shrink-0 items-center justify-center border bg-background">
              <skill.icon className="size-4" />
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate font-medium">{skill.name}</span>
              <span className="truncate text-muted-foreground">
                {skill.detail}
              </span>
            </span>
          </div>
        ))}
      </div>
    </MockCard>
  )
}

/** An abstract frame of footage: sky, sun and two ridgelines. */
function SceneArt({
  className,
  flip = false,
  low = false,
}: {
  className?: string
  flip?: boolean
  low?: boolean
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden bg-linear-to-b from-primary/30 to-primary/5",
        className
      )}
    >
      <div className={cn("absolute inset-0", flip && "-scale-x-100")}>
        <div
          className={cn(
            "absolute left-[62%] aspect-square w-[16%] rounded-full bg-background/85",
            low ? "top-[34%]" : "top-[16%]"
          )}
        />
        <div className="absolute inset-x-0 bottom-0 h-[58%] bg-primary/35 [clip-path:polygon(0_62%,22%_20%,38%_50%,57%_6%,79%_54%,100%_32%,100%_100%,0_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-[36%] bg-primary/75 [clip-path:polygon(0_42%,18%_72%,41%_18%,63%_68%,83%_30%,100%_62%,100%_100%,0_100%)]" />
      </div>
    </div>
  )
}

export function VideoCard({ className }: CardProps) {
  return (
    <MockCard
      icon={FilmSlateIcon}
      label="Video"
      meta="9:16 · 1080p"
      className={className}
    >
      <div className="flex flex-col gap-3 p-3">
        <div className="relative">
          <SceneArt className="aspect-video" />
          <span className="absolute inset-0 m-auto flex size-9 items-center justify-center bg-background/90">
            <PlayIcon weight="fill" className="size-3.5" />
          </span>
          <span className="absolute bottom-2 left-2 bg-foreground/80 px-1.5 py-0.5 text-background tabular-nums">
            0:22
          </span>
        </div>
        <p className="leading-normal text-muted-foreground">
          Dawn light on a mountain monastery, slow push-in, prayer flags moving.
        </p>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between">
            <span>Rendering scene 3 of 5</span>
            <span className="text-muted-foreground tabular-nums">64%</span>
          </div>
          <div className="h-1 bg-muted">
            <div className="h-full w-[64%] bg-primary" />
          </div>
        </div>
      </div>
    </MockCard>
  )
}

const scenes = [
  { name: "Hook", time: "0:08" },
  { name: "Verse", time: "0:14", flip: true },
  { name: "Reflection", time: "0:26", low: true },
  { name: "Close", time: "0:12", flip: true, low: true },
]

export function StoryboardCard({ className }: CardProps) {
  return (
    <MockCard
      icon={FilmStripIcon}
      label="Storyboard"
      meta="4 scenes · 1:00"
      className={className}
    >
      <div className="grid grid-cols-4 gap-2 p-3">
        {scenes.map((scene, index) => (
          <div key={scene.name} className="flex min-w-0 flex-col gap-1.5">
            <SceneArt
              className={cn(
                "aspect-[9/16]",
                index === 2 && "outline-2 outline-offset-1 outline-primary"
              )}
              flip={scene.flip}
              low={scene.low}
            />
            <span className="truncate font-medium">{scene.name}</span>
            <span className="text-muted-foreground tabular-nums">
              {scene.time}
            </span>
          </div>
        ))}
      </div>
    </MockCard>
  )
}

const channels: { network: string; icon: Icon; name: string; status: string; ready: boolean }[] =
  [
    { network: "youtube", icon: YoutubeLogoIcon, name: "YouTube", status: "Ready", ready: true },
    { network: "instagram", icon: InstagramLogoIcon, name: "Instagram", status: "Ready", ready: true },
    { network: "facebook", icon: FacebookLogoIcon, name: "Facebook", status: "Ready", ready: true },
    { network: "threads", icon: ThreadsLogoIcon, name: "Threads", status: "Tue 9:00", ready: false },
    { network: "linkedin", icon: LinkedinLogoIcon, name: "LinkedIn", status: "Tue 9:00", ready: false },
  ]

export function PublishCard({ className }: CardProps) {
  return (
    <MockCard
      icon={PaperPlaneTiltIcon}
      label="Publish"
      meta="5 channels"
      className={className}
    >
      <div className="flex flex-col gap-2 p-3">
        <div className="flex flex-col">
          {channels.map((channel) => (
            <div key={channel.name} className="flex h-8 items-center gap-2.5">
              <BrandMark network={channel.network} icon={channel.icon} className="size-4 shrink-0" />
              <span className="font-medium">{channel.name}</span>
              <span className="ml-auto flex items-center gap-1 text-muted-foreground tabular-nums">
                {channel.ready ? (
                  <CheckIcon weight="bold" className="size-3 text-primary" />
                ) : (
                  <ClockIcon className="size-3" />
                )}
                {channel.status}
              </span>
            </div>
          ))}
        </div>
        <div className="flex h-8 items-center justify-center bg-primary font-medium text-primary-foreground">
          Publish to 5 channels
        </div>
      </div>
    </MockCard>
  )
}

export function CaptionCard({ className }: CardProps) {
  return (
    <MockCard
      icon={InstagramLogoIcon}
      label="Caption"
      meta="Instagram"
      className={className}
    >
      <div className="flex flex-col gap-2.5 p-3">
        <p className="leading-normal">
          Where does happiness actually come from? A verse from Śāntideva that
          turns the question around.
        </p>
        <p className="leading-normal text-primary">
          #dharma #buddhism #bodhicitta #dailywisdom
        </p>
        <div className="flex items-center justify-between border-t pt-2.5 text-muted-foreground">
          <span>Sized for Reels</span>
          <span className="tabular-nums">142 / 2,200</span>
        </div>
      </div>
    </MockCard>
  )
}

const week = [
  { day: "Mon", posts: 1 },
  { day: "Tue", posts: 2, today: true },
  { day: "Wed", posts: 0 },
  { day: "Thu", posts: 1 },
  { day: "Fri", posts: 1 },
  { day: "Sat", posts: 0 },
  { day: "Sun", posts: 2 },
]

export function ScheduleCard({ className }: CardProps) {
  return (
    <MockCard
      icon={CalendarBlankIcon}
      label="Schedule"
      meta="This week"
      className={className}
    >
      <div className="grid grid-cols-7 gap-px bg-border">
        {week.map((slot) => (
          <div
            key={slot.day}
            className="flex min-h-20 flex-col gap-1.5 bg-card p-2"
          >
            <span
              className={cn(
                "text-muted-foreground",
                slot.today && "font-medium text-primary"
              )}
            >
              {slot.day}
            </span>
            {Array.from({ length: slot.posts }, (_, index) => (
              <span
                key={index}
                className={cn(
                  "h-1.5",
                  index === 0 ? "bg-primary" : "bg-primary/35"
                )}
              />
            ))}
          </div>
        ))}
      </div>
    </MockCard>
  )
}
