/**
 * The procession, front to back: the Buddha, then the people who carry the
 * teachings on, each with the tool they make things with, and the studio's
 * snow lion bringing up the rear. Each one's drawing is public/footer/<name>.svg.
 *
 * They walk over the footer's globe (components/home/footer.tsx) and stand on
 * the same globe in the picture a shared link shows (app/opengraph-image.tsx).
 *
 * `at` is where each one stands on the globe, in degrees from its top, and
 * `size` is its height as a share of the standard figure. `sink` is the empty
 * margin under the drawing in its file, as a share of the picture's height, so
 * that feet and paws meet the ground. `delay` staggers the steps so the line
 * does not march in unison.
 */
export type Walker = {
  name: "snow-lion" | "podcaster" | "ring-light" | "filmmaker" | "monk" | "buddha"
  at: number
  size: number
  sink: number
  delay: number
}

export const walkers: Walker[] = [
  { name: "snow-lion", at: -13.2, size: 0.86, sink: 0.14, delay: -0.3 },
  { name: "podcaster", at: -8.4, size: 1, sink: 0.08, delay: -0.75 },
  { name: "ring-light", at: -3.6, size: 1.04, sink: 0.08, delay: -0.15 },
  { name: "filmmaker", at: 1.3, size: 1, sink: 0.08, delay: -0.6 },
  { name: "monk", at: 6.2, size: 1.04, sink: 0.08, delay: -0.4 },
  { name: "buddha", at: 12.4, size: 1.3, sink: 0.075, delay: 0 },
]
