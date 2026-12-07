/** A publish attempt is given up after this many tries. */
export const MAX_ATTEMPTS = 5

const BASE_MS = 30_000
const CAP_MS = 15 * 60_000

/* How long to wait before trying again after attempt number `attempt`
   failed with a temporary error: 30 s, 1 min, 2 min, 4 min, capped at 15.
   When the network names its own wait, that is used instead. */
export function retryDelayMs(attempt: number, retryAfterMs?: number) {
  if (retryAfterMs !== undefined && retryAfterMs >= 0) return retryAfterMs
  return Math.min(BASE_MS * 2 ** Math.max(0, attempt - 1), CAP_MS)
}
