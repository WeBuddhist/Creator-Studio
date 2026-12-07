"use client"

import { useEffect, useRef } from "react"

import {
  LAND_COLS,
  LAND_MASK,
  LAND_NORTH,
  LAND_ROWS,
} from "@/components/home/land-mask"

/**
 * The top of a halftone globe, turning under the footer's procession.
 *
 * The globe is far larger than the footer, so only its cap shows. It turns
 * like a wheel, the ground sliding back under the walkers' feet, which is what
 * makes figures that stay in place read as walking. The dots sit on a fixed
 * grid and the world moves through them.
 *
 * Its size comes from the stage's `--r` (radius) and `--limb` (how far down
 * the stage the top of the globe sits), the same two values that place the
 * walkers, so the two always agree. Its colour is the canvas's text colour.
 *
 * With reduced motion the globe is drawn once and stays still.
 */

/** Distance between dots, in CSS pixels. */
const PITCH = 6
/** How far below the edge the dots take to reach full size. */
const EDGE = 20
/** Degrees of longitude and latitude per degree of the wheel. */
const SPREAD = 2
/** Latitude at the very edge of the globe. */
const EDGE_LATITUDE = 74
/** Longitude under the top of the globe at the start: the Himalaya. */
const START_LONGITUDE = 86
/** Degrees the wheel turns each second. */
const TURN_PER_SECOND = 0.6
/** Milliseconds between redraws. The world moves slowly; 25 a second is plenty. */
const FRAME = 40

function decodeLand() {
  const binary = atob(LAND_MASK)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** A fixed pseudo-random number in [0, 1) for a grid cell. */
function grain(column: number, row: number) {
  let hash = Math.imul(column, 374761393) ^ Math.imul(row, 668265263)
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177)
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296
}

export function FooterGlobe() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const radiusRef = useRef<HTMLSpanElement>(null)
  const limbRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const radiusRuler = radiusRef.current
    const limbRuler = limbRef.current
    const context = canvas?.getContext("2d")
    if (!canvas || !radiusRuler || !limbRuler || !context) return

    const land = decodeLand()
    const isLand = (latitude: number, longitude: number) => {
      const row = Math.floor(LAND_NORTH - latitude)
      if (row < 0 || row >= LAND_ROWS) return false
      const column =
        ((Math.floor(longitude + 180) % LAND_COLS) + LAND_COLS) % LAND_COLS
      const bit = row * LAND_COLS + column
      return (land[bit >> 3] & (128 >> (bit & 7))) !== 0
    }

    const stillQuery = window.matchMedia("(prefers-reduced-motion: reduce)")
    let width = 0
    let height = 0
    let radius = 0
    let limb = 0
    let color = ""
    let longitude = START_LONGITUDE
    let frameId = 0
    let lastTime = 0
    let visible = false

    const draw = () => {
      context.clearRect(0, 0, width, height)
      if (radius <= 0) return
      const centerX = width / 2
      const centerY = limb + radius
      const columns = Math.ceil(width / 2 / PITCH)
      const firstRow = Math.max(0, Math.floor((limb - 4) / PITCH))
      const rows = Math.ceil(height / PITCH)
      const sea = new Path2D()
      const ground = new Path2D()

      for (let row = firstRow; row < rows; row++) {
        const y = row * PITCH + PITCH / 2
        const dy = y - centerY
        for (let column = -columns; column <= columns; column++) {
          const dx = column * PITCH
          const distance = Math.hypot(dx, dy)
          const depth = radius - distance
          if (depth < -4) continue

          // Near the edge the dots thin out and shrink, so the globe ends in
          // a scatter and not a line.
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

          // Lit from the upper left: the land's dots swell toward the light.
          const light = 0.5 - (dx / radius) * 0.9 + (depth / radius) * 0.6
          const size = onLand
            ? 1.6 + Math.min(1, Math.max(0, light)) * 0.7
            : 1.8
          const x = centerX + dx
          const r = size * (0.55 + 0.45 * edge)
          const path = onLand ? ground : sea
          path.moveTo(x + r, y)
          path.arc(x, y, r, 0, Math.PI * 2)
        }
      }

      // Land is the solid tone and the sea a tint of it, so the walkers have
      // firm ground under them.
      context.fillStyle = color
      context.globalAlpha = 1
      context.fill(ground)
      context.globalAlpha = 0.26
      context.fill(sea)
    }

    const tick = (time: number) => {
      frameId = requestAnimationFrame(tick)
      if (time - lastTime < FRAME) return
      // A long gap means the tab was in the background: do not jump ahead.
      const elapsed = Math.min(time - lastTime, 100)
      lastTime = time
      longitude += (elapsed / 1000) * TURN_PER_SECOND * SPREAD
      draw()
    }

    const update = () => {
      cancelAnimationFrame(frameId)
      frameId = 0
      if (visible && !stillQuery.matches) {
        lastTime = performance.now()
        frameId = requestAnimationFrame(tick)
      }
    }

    const measure = () => {
      width = canvas.clientWidth
      height = canvas.clientHeight
      radius = radiusRuler.offsetWidth
      limb = limbRuler.offsetHeight
      color = getComputedStyle(canvas).color
      const density = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * density)
      canvas.height = Math.round(height * density)
      context.setTransform(density, 0, 0, density, 0, 0)
      draw()
    }

    const resizeObserver = new ResizeObserver(measure)
    resizeObserver.observe(canvas)
    resizeObserver.observe(radiusRuler)
    resizeObserver.observe(limbRuler)

    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      update()
    })
    intersectionObserver.observe(canvas)

    stillQuery.addEventListener("change", update)
    measure()

    return () => {
      cancelAnimationFrame(frameId)
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      stillQuery.removeEventListener("change", update)
    }
  }, [])

  return (
    <>
      <canvas ref={canvasRef} className="absolute inset-0 size-full text-primary" />
      {/* Rulers: they turn the stage's two lengths into pixels to draw with. */}
      <span ref={radiusRef} className="invisible absolute top-0 left-0 h-0 w-(--r)" />
      <span ref={limbRef} className="invisible absolute top-0 left-0 h-(--limb) w-0" />
    </>
  )
}
