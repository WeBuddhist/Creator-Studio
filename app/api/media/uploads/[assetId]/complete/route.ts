import { z } from "zod"

import { answer, withUser } from "@/lib/api"
import { db } from "@/lib/db"
import { completeUpload } from "@/lib/media"

const body = z.object({
  parts: z
    .array(z.object({ partNumber: z.number().int().positive(), etag: z.string().min(1).max(200) }))
    .max(10_000)
    .optional(),
})

/** The last step: the bytes are in; check them and call the file ready. */
export async function POST(request: Request, ctx: RouteContext<"/api/media/uploads/[assetId]/complete">) {
  return withUser(async (user) => {
    const { assetId } = await ctx.params
    const { parts } = body.parse(await request.json().catch(() => ({})))
    return answer({ media: await completeUpload(db(), user.id, z.uuid().parse(assetId), parts) })
  })
}
