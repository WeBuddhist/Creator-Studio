import type { ReactNode } from "react"
import { Caveat } from "next/font/google"
import type { Icon } from "@phosphor-icons/react"
import {
  ArrowUpIcon,
  BookOpenIcon,
  CaretDownIcon,
  ChatTextIcon,
  CheckCircleIcon,
  CopyIcon,
  DotsThreeIcon,
  MagnifyingGlassIcon,
  QuotesIcon,
  TranslateIcon,
  XIcon,
} from "@phosphor-icons/react/dist/ssr"

import { cn } from "@/lib/utils"

/* The library, twice: how it is searched, and why what comes out of it can
   be trusted. Each row is a heading with a line beside it, then three tinted
   cells, each a name, a sentence and a picture.

   The pictures borrow the vocabulary of a design tool (an inspector, a
   measurement, a layers panel, a comment pin, a reviewer's handwriting, a
   pasted page) and point it at a verse instead of a button. They are drawings only,
   hidden from assistive technology: the name and the sentence say it all. */

// The reviewer's pen in the source check picture, and nothing else. Not
// preloaded: it is far below the first screen.
const pen = Caveat({ subsets: ["latin"], weight: "600", preload: false })

/** What is selected, the way a design tool marks it: a hairline in the
    brand's red, a step outside the thing itself. */
function Selected({ className, children }: { className?: string; children: ReactNode }) {
  return <span className={cn("border border-primary p-0.5", className)}>{children}</span>
}

const details = [
  ["Author", "Śāntideva"],
  ["Collection", "Tengyur"],
  ["Catalogue", "Toh 3871"],
  ["Chapter", "8 · Meditation"],
  ["Language", "Tibetan"],
  ["From", "Sanskrit"],
]

/* The inspector: a passage is selected, and the panel above it lists where
   it comes from, as an inspector lists an element's padding and type. */
function DetailsPicture() {
  return (
    <div className="flex w-full max-w-80 flex-col gap-3 text-xs">
      <div className="flex flex-col gap-2 border bg-stage-card p-3">
        <div className="flex items-baseline justify-between gap-3 font-mono">
          <span className="truncate">
            tengyur &gt; madhyamaka &gt; bodhicaryavatara
          </span>
          <span className="shrink-0 tabular-nums">8.129</span>
        </div>
        <div className="flex flex-col gap-1.5">
          {details.map(([name, value]) => (
            <div key={name} className="flex items-baseline justify-between gap-3">
              <span className="text-muted-foreground">{name}</span>
              <span className="truncate">{value}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-end gap-2">
        <Selected className="flex">
          <span className="flex h-8 items-center gap-2 bg-primary/10 px-2.5">
            <QuotesIcon weight="fill" className="size-3.5 shrink-0" />
            <span className="font-medium">Verse 8.129</span>
            <CaretDownIcon className="size-3 shrink-0 text-muted-foreground" />
          </span>
        </Selected>
        <span className="flex size-9 shrink-0 items-center justify-center border bg-stage-card">
          <CopyIcon className="size-4" />
        </span>
        <span className="flex size-9 shrink-0 items-center justify-center bg-primary text-primary-foreground">
          <ArrowUpIcon weight="bold" className="size-4" />
        </span>
      </div>
    </div>
  )
}

/* The measurement: the question and the passage it found, both selected,
   and the distance between them read off the line that joins them. The
   question says "happiness" and the verse says "joy": that is the point. */
function MatchPicture() {
  return (
    <div className="flex w-full max-w-72 flex-col items-center text-xs">
      <Selected className="flex max-w-full">
        <span className="flex h-9 min-w-0 items-center gap-2 bg-foreground px-3 font-medium text-background">
          <MagnifyingGlassIcon weight="bold" className="size-3.5 shrink-0" />
          <span className="truncate">where does happiness come from</span>
        </span>
      </Selected>
      <span className="relative h-14 w-px bg-primary">
        <span className="absolute top-1/2 left-2 -translate-y-1/2 border bg-stage-card px-1.5 py-0.5 whitespace-nowrap tabular-nums">
          96% match
        </span>
      </span>
      <Selected className="flex w-full">
        <span className="flex w-full flex-col gap-1.5 bg-stage-card p-3">
          <span className="text-sm leading-normal">
            Whatever joy there is in this world comes from wishing others to
            be happy.
          </span>
          <span className="text-muted-foreground">
            Bodhicaryāvatāra 8.129 · Śāntideva
          </span>
        </span>
      </Selected>
    </div>
  )
}

/** What the library holds against this verse: the same lines in other
    languages, and what later teachers wrote about them. */
const linked: { icon: Icon; name: string; kind: string }[] = [
  { icon: TranslateIcon, name: "English", kind: "Translation" },
  { icon: TranslateIcon, name: "Chinese", kind: "Translation" },
  { icon: ChatTextIcon, name: "Khenpo Kunpal", kind: "Commentary" },
  { icon: ChatTextIcon, name: "Gyaltsab Jé", kind: "Commentary" },
]

/* The layers panel: the root verse is selected, and under it hang the texts
   joined to it, each on its own branch of one line, as a frame's children
   hang under the frame. */
function LinkedPicture() {
  return (
    <div className="flex w-full max-w-72 flex-col text-xs">
      <Selected className="flex">
        <span className="flex w-full flex-col gap-1.5 bg-stage-card p-3">
          <span className="flex items-baseline justify-between gap-3 text-muted-foreground">
            <span className="truncate">Root text · 8.129</span>
            <span className="shrink-0 tabular-nums">{linked.length} linked</span>
          </span>
          <span lang="bo" className="text-[0.8125rem] leading-[1.9]">
            འཇིག་རྟེན་བདེ་བ་ཇི་སྙེད་པ། །
            <br />
            དེ་ཀུན་གཞན་བདེ་འདོད་ལས་བྱུང་། །
          </span>
        </span>
      </Selected>
      <div className="ml-4 flex flex-col">
        {linked.map((text, index) => (
          <div key={text.name} className="relative pt-2 pl-4">
            {/* The branch: down the trunk to this row's middle, then across.
                Every row but the last carries the trunk on past it. */}
            <span className="absolute top-0 left-0 h-6 w-4 border-b border-l border-primary" />
            {index < linked.length - 1 ? (
              <span className="absolute inset-y-0 left-0 border-l border-primary" />
            ) : null}
            <span className="flex h-8 items-center gap-2 border bg-stage-card px-2.5">
              <text.icon className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate font-medium">{text.name}</span>
              <span className="ml-auto shrink-0 pl-2 text-muted-foreground">
                {text.kind}
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* The comment pin: the number is the citation's, and the thread it opens is
   the verse itself, with a field to ask it something. */
function CitationPicture() {
  return (
    <div className="relative w-full max-w-72 pt-4 pl-4 text-xs">
      <span className="absolute top-0 left-0 flex size-8 items-center justify-center bg-primary text-sm font-semibold text-primary-foreground">
        1
      </span>
      <div className="flex flex-col border bg-stage-card">
        <div className="flex h-9 items-center justify-end gap-2.5 border-b px-3 text-muted-foreground">
          <DotsThreeIcon weight="bold" className="size-4" />
          <CheckCircleIcon className="size-4" />
          <XIcon className="size-3.5" />
        </div>
        <div className="flex flex-col gap-2.5 p-3">
          <div className="flex items-baseline justify-between gap-3 text-muted-foreground">
            <span className="truncate">Bodhicaryāvatāra</span>
            <span className="shrink-0 tabular-nums">8.129</span>
          </div>
          <p className="text-sm leading-normal">
            Whatever joy there is in this world comes from wishing others to
            be happy.
          </p>
          <div className="flex h-9 items-center gap-2 border border-primary p-0.5 pl-2.5">
            <span className="truncate text-muted-foreground">
              Ask about this verse
            </span>
            <span className="ml-auto flex h-full w-8 shrink-0 items-center justify-center bg-primary/60 text-primary-foreground">
              <ArrowUpIcon weight="bold" className="size-3.5" />
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

/** The quotes a draft leans on. Each is a box as wide as its words, measured
    at this size: change the words and the width goes with them. */
const quotes = [
  { text: "Śāntideva, 8.129", width: 116 },
  { text: "“Happiness is the path”", width: 157 },
  { text: "Tokmé Zangpo, v. 11", width: 138 },
  { text: "Langri Thangpa, v. 1", width: 138 },
]

/* The annotations: a reviewer's pen on a list of quotes. Three name their
   verse; the fourth is a line the Buddha is often given and never said, and
   the empty place under them is waiting for a real one.

   One drawing in one coordinate space, so the arrows still land on their
   boxes when the cell is narrow and the whole picture is smaller. */
function CheckPicture() {
  return (
    <svg viewBox="0 0 304 192" className="w-full max-w-80 text-xs">
      {quotes.map((quote, index) => (
        <g key={quote.text} transform={`translate(0 ${index * 40})`}>
          <rect
            x={0.5}
            y={0.5}
            width={quote.width}
            height={31}
            className="fill-stage-card stroke-border"
          />
          <text x={12} y={20} className="fill-muted-foreground">
            {quote.text}
          </text>
        </g>
      ))}
      <rect
        x={0.5}
        y={160.5}
        width={150}
        height={31}
        strokeDasharray="5 4"
        className="fill-none stroke-muted-foreground/60"
      />

      <g className={cn(pen.className, "fill-primary text-[1.375rem]")} textAnchor="middle">
        <text x={246} y={18}>
          Buddha never
        </text>
        <text x={246} y={40}>
          said this
        </text>
        <text x={244} y={120}>
          Add the source
        </text>
      </g>
      <g
        fill="none"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-primary"
      >
        <path d="M262 48C266 78 218 76 169 59" />
        <path d="M174.9 65.9 169 59l8.9-1.6" />
        <path d="M262 128c26 22-32 52-100 49" />
        <path d="M169.6 181.8 162 177l8-4.2" />
      </g>
    </svg>
  )
}

/* The pasted page: the folio the verse was taken from, framed like a
   screenshot, with the cited couplet marked and two things to do with it. */
function OriginalPicture() {
  return (
    <div className="flex w-full max-w-72 flex-col items-center gap-3 text-xs">
      <div className="w-full border bg-stage-card p-1.5">
        {/* A pecha's page: wide, with a ruled red margin. */}
        <div
          lang="bo"
          className="flex flex-col items-center gap-2 border border-primary/35 bg-foreground/5 px-3 py-4 text-center"
        >
          <span className="text-[0.625rem] text-muted-foreground">
            ༄༅། །བྱང་ཆུབ་སེམས་དཔའི་སྤྱོད་པ་ལ་འཇུག་པ།
          </span>
          <p className="text-[0.8125rem] leading-[1.9]">
            <span className="inline-block bg-primary/15 px-2">
              འཇིག་རྟེན་བདེ་བ་ཇི་སྙེད་པ། །
              <br />
              དེ་ཀུན་གཞན་བདེ་འདོད་ལས་བྱུང་། །
            </span>
            <br />
            འཇིག་རྟེན་སྡུག་བསྔལ་ཇི་སྙེད་པ། །
            <br />
            དེ་ཀུན་རང་བདེ་འདོད་ལས་བྱུང་། །
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 text-muted-foreground">
        <span className="flex h-8 items-center gap-1.5 border bg-stage-card px-2.5">
          <BookOpenIcon className="size-3.5" />
          Open text
        </span>
        <span className="flex h-8 items-center gap-1.5 border bg-stage-card px-2.5">
          <CopyIcon className="size-3.5" />
          Copy citation
        </span>
      </div>
    </div>
  )
}

type Cell = {
  title: string
  body: string
  picture: ReactNode
}

const rows: {
  id: string
  heading: string
  lede: string
  cells: Cell[]
}[] = [
  {
    id: "search",
    heading: "Search the library by meaning",
    lede: "Ask the way you would ask a teacher. The library answers with the passages themselves, and says where each one comes from.",
    cells: [
      {
        title: "Source details",
        body: "Text, author, collection and catalogue number travel with every passage.",
        picture: <DetailsPicture />,
      },
      {
        title: "Meaning match",
        body: "A question is matched on what it means, so its words need not be the verse's.",
        picture: <MatchPicture />,
      },
      {
        title: "Linked texts",
        body: "A root verse arrives with its translations and commentaries already joined to it.",
        picture: <LinkedPicture />,
      },
    ],
  },
  {
    id: "grounding",
    heading: "Grounded in the texts, not in guesswork",
    lede: "A general assistant writes about the Dharma from memory. WeBuddhist Create writes from the library, so every quoted line can be checked against its source.",
    cells: [
      {
        title: "Citations",
        body: "Each quoted line keeps a numbered link to the verse it came from.",
        picture: <CitationPicture />,
      },
      {
        title: "Source check",
        body: "A quote with no text behind it is marked before it reaches your audience.",
        picture: <CheckPicture />,
      },
      {
        title: "Original text",
        body: "Open any passage in the Tibetan it was translated from, with the lines around it.",
        picture: <OriginalPicture />,
      },
    ],
  },
]

export function Library() {
  return (
    <div className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-20 px-5 py-20 sm:gap-28 sm:px-8 sm:py-28">
        {rows.map((row) => (
          <section key={row.id} id={row.id} aria-labelledby={`${row.id}-heading`}>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between lg:gap-16">
              <h2
                id={`${row.id}-heading`}
                className="text-2xl leading-[1.2] font-heading font-semibold tracking-tight text-balance sm:text-3xl lg:shrink-0"
              >
                {row.heading}
              </h2>
              <p className="max-w-lg text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg lg:text-right">
                {row.lede}
              </p>
            </div>

            {/* Each cell is the studio floor itself, with the picture's
                cards standing on it. The sentence is darker than the muted
                grey used on the page: that grey is under 4.5:1 on the floor. */}
            <ul className="mt-10 grid grid-cols-1 gap-4 sm:mt-14 lg:grid-cols-3">
              {row.cells.map((cell) => (
                <li key={cell.title} className="flex min-w-0 flex-col bg-stage">
                  <div className="flex flex-col gap-1.5 px-6 pt-6">
                    <h3 className="text-base font-heading font-semibold tracking-tight">
                      {cell.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-pretty text-foreground/70">
                      {cell.body}
                    </p>
                  </div>
                  <div
                    aria-hidden="true"
                    className="mt-auto flex h-80 items-center justify-center overflow-hidden p-6"
                  >
                    {cell.picture}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
