/* Runs once when the server starts. Its one job is to start the publish
   worker's clock, and only on a real Node server that has been told to
   (PUBLISH_WORKER=on): not during a build, not on a machine that is merely
   running the site. See lib/publish/ticker.ts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  if (process.env.PUBLISH_WORKER !== "on") return
  if (process.env.NEXT_PHASE === "phase-production-build") return
  const { startTicker } = await import("@/lib/publish/ticker")
  startTicker()
}
