import {
  LAND_COLS,
  LAND_MASK,
  LAND_NORTH,
  LAND_ROWS,
} from "@/components/home/land-mask"

/**
 * The dots of the halftone globe: where each one goes, how big it is, and
 * whether it is land or sea. Plain arithmetic, so the same globe can be
 * drawn turning on a canvas under the footer's procession
 * (components/home/footer-globe.tsx) and once, still, into the picture a
 * shared link shows (app/opengraph-image.tsx).
 *
 * The dots sit on a fixed grid and the world moves through them. Near the
 * edge they thin out and shrink, so the globe ends in a scatter and not a
 * line. The land is lit from the upper left: its dots swell toward the light.
 */

/** Distance between dots, in CSS pixels. */
export const PITCH = 6
/** How far below the edge the dots take to reach full size. */
const EDGE = 20
/** Degrees of longitude and latitude per degree of the wheel. */
export const SPREAD = 2
/** Latitude at the very edge of the globe. */
const EDGE_LATITUDE = 74
/** Longitude under the top of the globe at the start: the Himalaya. */
export const START_LONGITUDE = 86
/** The sea's dots are this much of the land's tone, so the walkers have
    firm ground under them. */
export const SEA_TINT = 0.26

let land: Uint8Array | undefined

function decodeLand() {
  const binary = atob(LAND_MASK)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function isLand(latitude: number, longitude: number) {
  land ??= decodeLand()
  const row = Math.floor(LAND_NORTH - latitude)
  if (row < 0 || row >= LAND_ROWS) return false
  const column =
    ((Math.floor(longitude + 180) % LAND_COLS) + LAND_COLS) % LAND_COLS
  const bit = row * LAND_COLS + column
  return (land[bit >> 3] & (128 >> (bit & 7))) !== 0
}

/** A fixed pseudo-random number in [0, 1) for a grid cell. */
function grain(column: number, row: number) {
  let hash = Math.imul(column, 374761393) ^ Math.imul(row, 668265263)
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177)
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296
}

export type GlobeView = {
  /** The picture, in CSS pixels. The globe's centre is at half its width. */
  width: number
  height: number
  /** The globe's radius. */
  radius: number
  /** How far down the picture the top of the globe is. */
  limb: number
  /** The longitude under the top of the globe. */
  longitude: number
}

/**
 * Calls `dot` for each dot in view with its centre, its radius and whether
 * it is land.
 */
export function globeDots(
  { width, height, radius, limb, longitude }: GlobeView,
  dot: (x: number, y: number, r: number, onLand: boolean) => void
) {
  if (radius <= 0) return
  const centerX = width / 2
  const centerY = limb + radius
  const columns = Math.ceil(width / 2 / PITCH)
  const firstRow = Math.max(0, Math.floor((limb - 4) / PITCH))
  const rows = Math.ceil(height / PITCH)

  for (let row = firstRow; row < rows; row++) {
    const y = row * PITCH + PITCH / 2
    const dy = y - centerY
    for (let column = -columns; column <= columns; column++) {
      const dx = column * PITCH
      const distance = Math.hypot(dx, dy)
      const depth = radius - distance
      if (depth < -4) continue

      const edge = Math.min(1, Math.max(0, (depth + 4) / EDGE))
      const noise = grain(column, row)
      if (edge < 1 && noise > edge * edge * 1.15) continue

      const wheel = (Math.atan2(dx, -dy) * 180) / Math.PI
      const inward =
        (Math.acos(Math.min(1, distance / radius)) * 180) / Math.PI
      const onLand = isLand(
        EDGE_LATITUDE - inward * SPREAD,
        longitude + wheel * SPREAD
      )

      const light = 0.5 - (dx / radius) * 0.9 + (depth / radius) * 0.6
      const size = onLand
        ? 1.6 + Math.min(1, Math.max(0, light)) * 0.7
        : 1.8
      dot(centerX + dx, y, size * (0.55 + 0.45 * edge), onLand)
    }
  }
}
