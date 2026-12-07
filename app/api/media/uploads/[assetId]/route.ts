import { z } from "zod"

import { answer, withUser } from "@/lib/api"
import { db } from "@/lib/db"
import { deleteAsset } from "@/lib/media"

/** Stops an upload, or removes a file that is on no post. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/media/uploads/[assetId]">) {
  return withUser(async (user) => {
    const { assetId } = await ctx.params
    await deleteAsset(db(), user.id, z.uuid().parse(assetId))
    return answer({ ok: true })
  })
}
