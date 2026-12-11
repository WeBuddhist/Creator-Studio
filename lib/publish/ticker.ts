import "server-only"

import { db } from "@/lib/db"
import { cleanUpMedia } from "@/lib/media"
import { recheckAccounts } from "@/lib/publish/recheck"
import { runDueWork } from "@/lib/publish/worker"
import { refreshExpiringTokens } from "@/lib/social-accounts"

/* The clock that drives the worker: one pass every few seconds, inside the
   web server's own process (instrumentation.ts starts it). One timer per
   process, kept on globalThis so a dev reload does not start a second.

   It runs only where PUBLISH_WORKER=on. A machine without that setting can
   still write to the database, but it never sends anything to a social
   network on a timer: a laptop pointed at the wrong database by mistake
   must not publish someone's scheduled posts. */

const INTERVAL_MS = 15_000

const HOUR_MS = 60 * 60_000

type TickerState = { timer?: ReturnType<typeof setInterval>; running: boolean; cleanedAt: number }
const state = ((globalThis as unknown as { __publishTicker?: TickerState }).__publishTicker ??= { running: false, cleanedAt: 0 })

/** One pass, unless one is already under way in this process. */
export async function tick() {
  if (state.running) return
  state.running = true
  try {
    // A pass can leave work due at once (an upload that was only opened, a
    // token that was renewed), so go round again while it does, a few times.
    for (let pass = 0; pass < 5; pass++) {
      const summary = await runDueWork(db())
      if (summary.released || summary.recovered || summary.ran) {
        console.log(
          `[publish] released ${summary.released} scheduled, recovered ${summary.recovered}, ran ${summary.ran}`,
        )
      }
      if (summary.ran === 0) break
    }
    if (Date.now() - state.cleanedAt > HOUR_MS) {
      state.cleanedAt = Date.now()
      const removed = await cleanUpMedia(db())
      if (removed) console.log(`[publish] removed ${removed} abandoned files`)
      const renewed = await refreshExpiringTokens(db())
      if (renewed) console.log(`[publish] renewed ${renewed} account sign-ins`)
      const { checked, forgotten } = await recheckAccounts(db())
      if (checked || forgotten) console.log(`[publish] checked ${checked} accounts with their network, disconnected ${forgotten}`)
    }
  } catch (error) {
    // The next pass tries again; a pass that throws must not stop the clock.
    console.error("[publish] worker pass failed:", error)
  } finally {
    state.running = false
  }
}

export function startTicker() {
  if (state.timer) return
  state.timer = setInterval(tick, INTERVAL_MS)
  // The timer alone should not keep a stopping server alive.
  state.timer.unref()
  console.log(`[publish] worker started, checking every ${INTERVAL_MS / 1000}s`)
}

/** Stops taking on new work. A pass already under way finishes; if the
    process dies under it, the lease runs out and the next worker recovers
    the target (worker.ts, recoverAbandoned). */
export function stopTicker() {
  if (!state.timer) return
  clearInterval(state.timer)
  state.timer = undefined
}

export function isWorkerOn() {
  return process.env.PUBLISH_WORKER === "on"
}
