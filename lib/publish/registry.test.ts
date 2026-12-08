import { existsSync, readdirSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

import { getAdapter } from "@/lib/publish/adapters"
import { allRules } from "@/lib/publish/registry"

/* A network is a folder under lib/publish/networks/ with two files, named
   once in each registry. This holds every network to that, so one that is
   half added (a folder nobody registered, rules without an adapter) fails
   here and not in front of a creator. */

const NETWORKS = fileURLToPath(new URL("./networks", import.meta.url))
/** Folders of code that several networks share. Not networks. */
const SHARED = ["meta"]

const folders = readdirSync(NETWORKS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !SHARED.includes(entry.name))
  .map((entry) => entry.name)
  .sort()

describe("the networks", () => {
  it("are the folders under lib/publish/networks, each named once in registry.ts", () => {
    expect(allRules.map((rules) => rules.id).sort()).toEqual(folders)
  })

  it.each(folders)("%s: rules.ts for the browser, adapter.ts for the server alone", (id) => {
    expect(existsSync(`${NETWORKS}/${id}/rules.ts`), "rules.ts").toBe(true)
    expect(readFileSync(`${NETWORKS}/${id}/adapter.ts`, "utf8"), "adapter.ts starts with server-only").toMatch(/^import "server-only"/)
  })

  it.each(allRules)("$id: its adapter is in adapters.ts and connects accounts the way its rules say", (rules) => {
    const adapter = getAdapter(rules.id)
    expect(adapter?.id).toBe(rules.id)
    expect(adapter?.connect.kind).toBe(rules.connect.kind)
  })

  it.each(allRules)("$id: refuses an empty post, and counts nothing as nothing", (rules) => {
    expect(rules.countText("")).toBe(0)
    expect(rules.validate({ body: "", media: [], options: {} }).some((issue) => issue.level === "error")).toBe(true)
  })
})
