import type { ReactNode } from "react"

import { legal } from "@/lib/site"

/* The frame of a legal page: its title, when it last changed, then the
   text. The text is written as plain headings, paragraphs and lists; the
   one class string below is what sets them, so the three pages read alike
   and none of them carries styling of its own. */

const text =
  "text-base leading-relaxed text-pretty " +
  "[&_h2]:mt-12 [&_h2]:scroll-mt-6 [&_h2]:text-xl [&_h2]:leading-snug [&_h2]:font-heading [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-balance " +
  "[&_h3]:mt-8 [&_h3]:font-heading [&_h3]:text-base [&_h3]:font-semibold " +
  "[&_p]:mt-4 [&_ul]:mt-4 [&_ol]:mt-4 " +
  "[&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-5 [&_ol]:pl-5 [&_li]:mt-2 [&_li]:pl-1 " +
  "[&_strong]:font-semibold " +
  "[&_a]:font-medium [&_a]:underline [&_a]:decoration-border [&_a]:underline-offset-4 [&_a]:outline-offset-4 [&_a]:outline-primary " +
  "[&_a]:transition-colors [&_a]:duration-150 [&_a:hover]:decoration-foreground [&_a:focus-visible]:outline-2 [&_a]:break-words"

export function LegalPage({ title, lead, children }: { title: string; lead: ReactNode; children: ReactNode }) {
  return (
    <article className="mx-auto w-full max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
      <header>
        <h1 className="text-3xl leading-[1.1] font-heading font-semibold tracking-tight text-balance sm:text-4xl">{title}</h1>
        <p className="mt-3 text-sm text-muted-foreground">Last updated {legal.updated}</p>
        <p className="mt-6 text-lg leading-relaxed text-pretty text-muted-foreground">{lead}</p>
      </header>
      <div className={text}>{children}</div>
    </article>
  )
}

/** A link to somewhere else. Opens in place: a policy page is not a place
    people need kept open behind them. */
export function Out({ href, children }: { href: string; children?: ReactNode }) {
  return <a href={href}>{children ?? href}</a>
}

/** The address requests go to, as a link that opens an email. */
export function ContactEmail({ subject }: { subject?: string }) {
  const href = `mailto:${legal.email}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`
  return <a href={href}>{legal.email}</a>
}

/** Who runs the studio and how to reach them: the last section of each page. */
export function Contact() {
  return (
    <>
      <h2 id="contact">Contact</h2>
      <p>
        Write to <ContactEmail />, or by post to:
      </p>
      <p>
        {legal.operator}
        <br />
        {legal.address}
      </p>
    </>
  )
}
