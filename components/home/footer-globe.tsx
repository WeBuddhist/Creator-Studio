"use client"

import { useEffect, useRef } from "react"

import { globeDots, SEA_TINT, SPREAD, START_LONGITUDE } from "@/components/home/globe-dots"

/**
 * The top of a halftone globe, turning under the footer's procession.
 *
 * The globe is far larger than the footer, so only its cap shows. It turns
 * like a wheel, the ground sliding back under the walkers' feet, which is what
 * makes figures that stay in place read as walking. Where each dot goes is
 * worked out in components/home/globe-dots.ts, which the shared link's
 * picture draws from too.
 *
 * Its size comes from the stage's `--r` (radius) and `--limb` (how far down
 * the stage the top of the globe sits), the same two values that place the
 * walkers, so the two always agree. Its colour is the canvas's text colour.
 *
 * With reduced motion the globe is drawn once and stays still.
 */

/** Degrees the wheel turns each second. */
const TURN_PER_SECOND = 0.6
/** Milliseconds between redraws. The world moves slowly; 25 a second is plenty. */
const FRAME = 40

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
      const sea = new Path2D()
      const ground = new Path2D()
      globeDots({ width, height, radius, limb, longitude }, (x, y, r, onLand) => {
        const path = onLand ? ground : sea
        path.moveTo(x + r, y)
        path.arc(x, y, r, 0, Math.PI * 2)
      })

      // Land is the solid tone and the sea a tint of it.
      context.fillStyle = color
      context.globalAlpha = 1
      context.fill(ground)
      context.globalAlpha = SEA_TINT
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
