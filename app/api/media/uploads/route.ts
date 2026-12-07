import { z } from "zod"

import { answer, withUser } from "@/lib/api"
import { db } from "@/lib/db"
import { createUpload } from "@/lib/media"

const measure = z.number().finite().positive().max(1e9).nullish()
const body = z.object({
  filename: z.string().max(500),
  mime: z.string().max(100),
  bytes: z.number().int().positive(),
  width: measure,
  height: measure,
  durationMs: measure,
})

/** Step one of an upload: say what is coming, and be told where to send it. */
export async function POST(request: Request) {
  return withUser(async (user) => answer(await createUpload(db(), user.id, body.parse(await request.json()))))
}
