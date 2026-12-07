import { z } from "zod"

import { answer, withUser } from "@/lib/api"
import { db } from "@/lib/db"
import { partUrls } from "@/lib/media"

const body = z.object({ partNumbers: z.array(z.number().int().positive()).min(1).max(20) })

/** Signed addresses for the next few parts of a large upload. */
export async function POST(request: Request, ctx: RouteContext<"/api/media/uploads/[assetId]/parts">) {
  return withUser(async (user) => {
    const { assetId } = await ctx.params
    const { partNumbers } = body.parse(await request.json())
    return answer({ parts: await partUrls(db(), user.id, z.uuid().parse(assetId), partNumbers) })
  })
}
