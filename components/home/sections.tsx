import type { ReactNode } from "react"

import {
  HooksCard,
  LibraryCard,
  PassageCard,
  PublishCard,
  ScriptCard,
  SkillsCard,
  VideoCard,
} from "@/components/home/studio-cards"
import { cn } from "@/lib/utils"

const features: {
  title: string
  body: string
  className: string
  /** Wide cells show two cards, the second running off the trailing edge. */
  wide?: boolean
  visual: ReactNode
}[] = [
  {
    title: "Search the texts",
    body: "Ask in plain language and get passages from the WeBuddhist library, each with its source, ready to cite.",
    className: "lg:col-span-3",
    wide: true,
    visual: (
      <>
        <LibraryCard className="w-72 shrink-0" />
        <PassageCard className="w-72 shrink-0 max-sm:hidden" />
      </>
    ),
  },
  {
    title: "Draft the script",
    body: "Generate a script that keeps its citations, then shape the hook, the pacing and the length for each format.",
    className: "lg:col-span-3",
    wide: true,
    visual: (
      <>
        <ScriptCard className="w-72 shrink-0" />
        <HooksCard className="w-72 shrink-0 max-sm:hidden" />
      </>
    ),
  },
  {
    title: "Start from a skill",
    body: "A directory of formats made for Buddhist content, from verse explainers to guided meditations.",
    className: "lg:col-span-2",
    visual: <SkillsCard className="w-full max-w-72" />,
  },
  {
    title: "Generate the video",
    body: "Turn the script into scenes and render them with AI video, without leaving the canvas.",
    className: "lg:col-span-2",
    visual: <VideoCard className="w-full max-w-72" />,
  },
  {
    title: "Publish everywhere",
    body: "Send one post to Instagram, Facebook, Threads, YouTube, LinkedIn and Bluesky, with a caption sized for each.",
    className: "lg:col-span-2",
    visual: <PublishCard className="w-full max-w-72" />,
  },
]

export function Features() {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="border-t"
    >
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="max-w-2xl">
          <h2
            id="features-heading"
            className="text-3xl leading-[1.15] font-heading font-semibold tracking-tight text-balance sm:text-4xl"
          >
            Everything between the text and the post
          </h2>
          <p className="mt-4 text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
            Five tools share one canvas, so the source, the script and the
            finished video never drift apart.
          </p>
        </div>

        <ul className="mt-12 grid grid-cols-1 gap-px border bg-border sm:mt-16 lg:grid-cols-6">
          {features.map((feature, index) => (
            <li
              key={feature.title}
              className={cn(
                "flex min-w-0 flex-col bg-background",
                feature.className
              )}
            >
              <div
                aria-hidden="true"
                className={cn(
                  "flex h-72 items-start justify-center gap-5 overflow-hidden border-b bg-muted px-6 pt-8 [mask-image:linear-gradient(to_bottom,black_70%,transparent)]",
                  feature.wide &&
                    "sm:justify-start sm:pr-0 sm:[mask-image:linear-gradient(to_bottom,black_70%,transparent),linear-gradient(to_right,black_75%,transparent)] sm:[mask-composite:intersect]"
                )}
              >
                {feature.visual}
              </div>
              <div className="flex flex-col gap-2 p-6">
                <p className="text-xs text-muted-foreground tabular-nums">
                  {String(index + 1).padStart(2, "0")}
                </p>
                <h3 className="text-base font-medium">{feature.title}</h3>
                <p className="max-w-md text-sm leading-relaxed text-pretty text-muted-foreground">
                  {feature.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
