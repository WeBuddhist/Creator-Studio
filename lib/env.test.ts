import { readdirSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { expect, it } from "vitest"

/* .env.example is the list of the studio's settings: what each is for is
   written there and nowhere else. This keeps it whole: every variable the
   code reads is in it, and nothing in it is read by nobody. */

const ROOT = fileURLToPath(new URL("..", import.meta.url))
/** Set by Node and Next themselves, not by whoever runs the studio. */
const NOT_SETTINGS = ["NODE_ENV", "NEXT_RUNTIME", "NEXT_PHASE"]

function sources(path: string): string[] {
  return readdirSync(`${ROOT}/${path}`, { withFileTypes: true }).flatMap((entry) => {
    const inside = `${path}/${entry.name}`
    if (entry.isDirectory()) return sources(inside)
    return /\.(ts|tsx|mjs)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [inside] : []
  })
}

it(".env.example lists exactly the settings the code reads", () => {
  const files = [
    ...["app", "lib", "components", "scripts"].flatMap(sources),
    "proxy.ts",
    "instrumentation.ts",
    "drizzle.config.ts",
    "next.config.ts",
  ]
  const read = new Set<string>()
  for (const file of files) {
    for (const [, name] of readFileSync(`${ROOT}/${file}`, "utf8").matchAll(/process\.env\.([A-Z][A-Z0-9_]*)/g)) read.add(name)
  }
  for (const name of NOT_SETTINGS) read.delete(name)

  // A setting is a line `NAME=...`, or the same commented out when it is optional.
  const listed = new Set([...readFileSync(`${ROOT}/.env.example`, "utf8").matchAll(/^#? ?([A-Z][A-Z0-9_]*)=/gm)].map(([, name]) => name))

  expect([...read].sort()).toEqual([...listed].sort())
})
