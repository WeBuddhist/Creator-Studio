import { ImageResponse } from "next/og"
import { readFile } from "node:fs/promises"
import { join } from "node:path"

import {
  globeDots,
  SEA_TINT,
  START_LONGITUDE,
} from "@/components/home/globe-dots"
import { walkers } from "@/components/home/procession"
import { site } from "@/lib/site"

/* The picture a link to the home page shows on social networks and in
   messages: the mark, the name and the tagline over the footer's procession
   on the top of the world. Made once, at build time. The globe and the
   walkers come from the same numbers the footer draws with, so the two
   stay alike. */

export const alt = `${site.name}: ${site.tagline}`
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

/* The light theme's colours, written out: the renderer reads no CSS. */
const RED = "#e94043"
const INK = "#0a0a0a"
const GREY = "#737373"

/** The globe's radius and how far down the picture its top is. Flatter than
    the footer's globe, so the ground reaches both edges of the picture. */
const RADIUS = 1300
const LIMB = 484
/** The height of a standard figure, in pixels. */
const FIGURE = 108

const root = process.cwd()
const file = (path: string) => readFile(join(root, path))
const svg = (bytes: Uint8Array) =>
  `data:image/svg+xml;base64,${Buffer.from(bytes).toString("base64")}`

const [regular, semiBold, mark, ...figures] = await Promise.all([
  file("assets/fonts/Inter-Regular.ttf"),
  file("assets/fonts/Inter-SemiBold.ttf"),
  file("app/icon.svg"),
  ...walkers.map((walker) => file(`public/footer/${walker.name}.svg`)),
])

/** The globe's dots as one drawing, the land solid and the sea a tint. */
function globe() {
  const ground: string[] = []
  const sea: string[] = []
  globeDots(
    { ...size, radius: RADIUS, limb: LIMB, longitude: START_LONGITUDE },
    (x, y, r, onLand) => {
      ;(onLand ? ground : sea).push(
        `<circle cx="${x}" cy="${y}" r="${r.toFixed(2)}"/>`
      )
    }
  )
  const drawing =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}">` +
    `<g fill="${RED}">${ground.join("")}</g>` +
    `<g fill="${RED}" fill-opacity="${SEA_TINT}">${sea.join("")}</g>` +
    `</svg>`
  return svg(Buffer.from(drawing))
}

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          position: "relative",
          background: "#fff",
          fontFamily: "Inter",
        }}
      >
        <img
          alt=""
          src={globe()}
          width={size.width}
          height={size.height}
          style={{ position: "absolute", top: 0, left: 0 }}
        />
        {/* Each walker stands square on the curve: its feet are put on the
            globe's surface and it is turned about them. */}
        {walkers.map((walker, i) => {
          const height = FIGURE * walker.size
          const angle = (walker.at * Math.PI) / 180
          const footX = size.width / 2 + RADIUS * Math.sin(angle)
          const footY = LIMB + RADIUS * (1 - Math.cos(angle))
          return (
            <img
              key={walker.name}
              alt=""
              src={svg(figures[i])}
              width={height}
              height={height}
              style={{
                position: "absolute",
                left: footX - height / 2,
                top: footY - height * (1 - walker.sink),
                transform: `rotate(${walker.at}deg)`,
                transformOrigin: `50% ${(1 - walker.sink) * 100}%`,
              }}
            />
          )
        })}
        <img alt="" src={svg(mark)} width={72} height={72} style={{ marginTop: 92 }} />
        <div
          style={{
            marginTop: 20,
            fontSize: 84,
            fontWeight: 600,
            lineHeight: 1.1,
            letterSpacing: -2.5,
            color: INK,
          }}
        >
          {site.name}
        </div>
        <div style={{ marginTop: 12, fontSize: 32, color: GREY }}>
          {site.tagline}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Inter", data: regular, weight: 400, style: "normal" },
        { name: "Inter", data: semiBold, weight: 600, style: "normal" },
      ],
    }
  )
}
