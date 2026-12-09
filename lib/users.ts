import "server-only"
import { eq } from "drizzle-orm"

import type { Db } from "@/lib/db"
import { users, type UserRow } from "@/lib/db/schema"

/** What Firebase says about the person signed in. */
export type SessionProfile = {
  /** Firebase's id for the account. */
  uid: string
  /** Trimmed and lower-cased by the caller. */
  email: string
  name: string | null
  picture: string | null
}

/* The row for a signed-in person: found, refreshed or created. A known
   Firebase id wins; failing that a known email keeps its row and takes the
   id; failing both, a new row.

   The email step is what carried everyone over from Auth0: their rows had
   no Firebase id yet, and the first sign-in through Firebase found them by
   address, so their accounts and posts stayed theirs. It is safe only
   because lib/session.ts lets nobody in without a verified address. */
export async function findOrCreateUser(db: Db, profile: SessionProfile): Promise<UserRow> {
  const { uid, email, name, picture } = profile
  return db.transaction(async (tx) => {
    const byUid = await tx.query.users.findFirst({ where: eq(users.firebaseUid, uid) })
    if (byUid) {
      if (byUid.email === email && byUid.name === name && byUid.picture === picture) return byUid
      const [updated] = await tx
        .update(users)
        .set({ email, name, picture, updatedAt: new Date() })
        .where(eq(users.id, byUid.id))
        .returning()
      return updated
    }

    const byEmail = await tx.query.users.findFirst({ where: eq(users.email, email) })
    if (byEmail) {
      const [updated] = await tx
        .update(users)
        .set({ firebaseUid: uid, name, picture, updatedAt: new Date() })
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
      .values({ firebaseUid: uid, email, name, picture })
      .onConflictDoNothing()
      .returning()
    if (created) return created
    const existing = await tx.query.users.findFirst({ where: eq(users.firebaseUid, uid) })
    if (!existing) throw new Error("users: the insert conflicted, but no row has this firebase_uid")
    return existing
  })
}

/** The creator's time zone, as their browser last reported it. */
export async function setTimezone(db: Db, userId: string, timezone: string) {
  await db.update(users).set({ timezone, updatedAt: new Date() }).where(eq(users.id, userId))
}
