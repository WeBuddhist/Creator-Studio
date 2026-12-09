import type { CSSProperties } from "react"
import Image, { type StaticImageData } from "next/image"
import Link from "next/link"
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/ssr"

import { Button } from "@/components/ui/button"
import { FooterGlobe } from "@/components/home/footer-globe"
import { Logo } from "@/components/home/logo"
import { legal, site } from "@/lib/site"
import buddha from "@/public/footer/buddha.svg"
import filmmaker from "@/public/footer/filmmaker.svg"
import monk from "@/public/footer/monk.svg"
import podcaster from "@/public/footer/podcaster.svg"
import ringLight from "@/public/footer/ring-light.svg"
import snowLion from "@/public/footer/snow-lion.svg"

/**
 * The procession, front to back: the Buddha, then the people who carry the
 * teachings on, each with the tool they make things with, and the studio's
 * snow lion bringing up the rear.
 *
 * `at` is where each one stands on the globe, in degrees from its top, and
 * `size` is its height as a share of the standard figure. `sink` is the empty
 * margin under the drawing in its file, as a share of the picture's height, so
 * that feet and paws meet the ground. `delay` staggers the steps so the line
 * does not march in unison.
 */
const walkers: {
  src: StaticImageData
  at: number
  size: number
  sink: number
  delay: number
}[] = [
  { src: snowLion, at: -13.2, size: 0.86, sink: 0.14, delay: -0.3 },
  { src: podcaster, at: -8.4, size: 1, sink: 0.08, delay: -0.75 },
  { src: ringLight, at: -3.6, size: 1.04, sink: 0.08, delay: -0.15 },
  { src: filmmaker, at: 1.3, size: 1, sink: 0.08, delay: -0.6 },
  { src: monk, at: 6.2, size: 1.04, sink: 0.08, delay: -0.4 },
  { src: buddha, at: 12.4, size: 1.3, sink: 0.075, delay: 0 },
]

/* The legal pages are here by name because Google's review looks for the
   privacy policy on the home page. */
const links: { href: string; label: string; external?: boolean }[] = [
  { href: "#features", label: "Features" },
  ...legal.pages,
  { href: "https://buddhistcreators.com", label: "Buddhist Creators", external: true },
]

export function Footer() {
  return (
    <footer className="overflow-hidden border-t">
      <div className="mx-auto flex max-w-6xl flex-col items-center px-5 pt-20 text-center sm:px-8 sm:pt-28">
        <figure className="max-w-2xl">
          <blockquote className="text-2xl leading-snug font-medium tracking-tight text-balance sm:text-3xl">
            <p>
              “Go forth, monks, for the good of the many, for the happiness of
              the many, out of compassion for the world.”
            </p>
          </blockquote>
          <figcaption className="mt-4 text-sm text-muted-foreground">
            The Buddha, Mahāvagga 1.11
          </figcaption>
        </figure>
        <Button
          // A plain link, for the same reason as in the hero: the studio has
          // to load as a page.
          render={<a href={site.studioHref} />}
          nativeButton={false}
          className="mt-8 h-11 px-5 text-sm"
        >
          Take the first step
        </Button>
      </div>

      {/* The procession walking over the top of the world. A picture only. */}
      <div
        aria-hidden="true"
        className="relative mt-6 h-[calc(var(--limb)+8.5rem)] select-none [--figure:calc(var(--r)*0.095)] [--limb:calc(var(--figure)*1.4)] [--r:clamp(40rem,85vw,72rem)] sm:h-[calc(var(--limb)+13rem)] sm:[--figure:calc(var(--r)*0.11)]"
      >
        <FooterGlobe />
        {/* The centre of the globe. Each walker is turned about it, then
            pushed out to the surface, so it stands square on the curve. */}
        <div className="absolute top-[calc(var(--limb)+var(--r))] left-1/2 size-0">
          {walkers.map((walker) => (
            <div
              key={walker.src.src}
              className="absolute top-0 left-0 size-0"
              style={{
                transform: `rotate(${walker.at}deg) translateY(calc(var(--r) * -1))`,
              }}
            >
              <Image
                src={walker.src}
                alt=""
                draggable={false}
                className="absolute bottom-(--sink) left-0 size-(--size) max-w-none origin-[50%_90%] -translate-x-1/2 motion-safe:animate-walk"
                style={
                  {
                    "--size": `calc(var(--figure) * ${walker.size})`,
                    "--sink": `calc(var(--figure) * ${-walker.size * walker.sink})`,
                    animationDelay: `${walker.delay}s`,
                  } as CSSProperties
                }
              />
            </div>
          ))}
        </div>
      </div>

      <div className="relative border-t bg-background">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-6 sm:flex-row sm:items-center sm:gap-6 sm:px-8">
          <Link
            href="/"
            aria-label={`${site.name} home`}
            className="self-start outline-offset-4 outline-primary focus-visible:outline-2"
          >
            <Logo />
          </Link>
          <p className="text-sm text-muted-foreground">{site.tagline}</p>
          <nav aria-label="Footer" className="sm:ml-auto">
            <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
              {links.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="inline-flex items-center gap-1 outline-offset-4 outline-primary transition-colors duration-150 hover:text-foreground focus-visible:outline-2"
                    {...(link.external
                      ? { target: "_blank", rel: "noopener noreferrer" }
                      : null)}
                  >
                    {link.label}
                    {link.external ? (
                      <>
                        <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
                        <span className="sr-only"> (opens in a new tab)</span>
                      </>
                    ) : null}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  )
}
