import { timingSafeEqual } from "node:crypto"
import type { NextRequest } from "next/server"

import { tick } from "@/lib/publish/ticker"

/* One pass of the publish worker, on request. The worker has its own clock
   (lib/publish/ticker.ts), so nothing depends on this; it is for a monitor
   that wants to make sure passes keep happening, and for running one by
   hand. It needs the deployment's CRON_SECRET:

     curl -H "Authorization: Bearer $CRON_SECRET" https://<studio>/api/cron/publish  */

function allowed(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  const given = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? ""
  if (!secret) return null
  const a = Buffer.from(secret)
  const b = Buffer.from(given)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function GET(request: NextRequest) {
  const ok = allowed(request)
  const headers = { "Cache-Control": "no-store" }
  if (ok === null) return Response.json({ error: "NOT_CONFIGURED" }, { status: 503, headers })
  if (!ok) return Response.json({ error: "UNAUTHORIZED" }, { status: 401, headers })
  await tick()
  return Response.json({ ok: true }, { headers })
}
