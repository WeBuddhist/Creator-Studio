import "server-only"
import { eq } from "drizzle-orm"

import type { Db } from "@/lib/db"
import { users, type UserRow } from "@/lib/db/schema"

/** What Auth0 says about the person signed in. */
export type SessionProfile = {
  sub: string
  /** Trimmed and lower-cased by the caller. */
  email: string
  name: string | null
  picture: string | null
}

/* The row for a signed-in person: found, refreshed or created. The same
   rules as the main site's getCurrentUser, so one person is one owner on
   both: a known `sub` wins; failing that a known email keeps its row and
   takes the new `sub` (the same person arriving through another
   connection); failing both, a new row. */
export async function findOrCreateUser(db: Db, profile: SessionProfile): Promise<UserRow> {
  const { sub, email, name, picture } = profile
  return db.transaction(async (tx) => {
    const bySub = await tx.query.users.findFirst({ where: eq(users.auth0Sub, sub) })
    if (bySub) {
      if (bySub.email === email && bySub.name === name && bySub.picture === picture) return bySub
      const [updated] = await tx
        .update(users)
        .set({ email, name, picture, updatedAt: new Date() })
        .where(eq(users.id, bySub.id))
        .returning()
      return updated
    }

    const byEmail = await tx.query.users.findFirst({ where: eq(users.email, email) })
    if (byEmail) {
      const [updated] = await tx
        .update(users)
        .set({ auth0Sub: sub, name, picture, updatedAt: new Date() })
        .where(eq(users.id, byEmail.id))
        .returning()
      return updated
    }

    // A first visit arrives as several requests at once (the page and what
    // it prefetches), and each of them gets this far. The unique indexes let
    // one insert through; the others insert nothing and read the row the
    // first one wrote, which they can see because they waited for it to
    // commit.
    const [created] = await tx
      .insert(users)
      .values({ auth0Sub: sub, email, name, picture })
      .onConflictDoNothing()
      .returning()
    if (created) return created
    const existing = await tx.query.users.findFirst({ where: eq(users.auth0Sub, sub) })
    if (!existing) throw new Error("users: the insert conflicted, but no row has this auth0_sub")
    return existing
  })
}

/** The creator's time zone, as their browser last reported it. */
export async function setTimezone(db: Db, userId: string, timezone: string) {
  await db.update(users).set({ timezone, updatedAt: new Date() }).where(eq(users.id, userId))
}
