import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { describe, expect, it } from "vitest"

import { DOCS_CONNECT_PATH, connects } from "@/components/docs/networks"
import { connectProblems } from "@/lib/publish/connect-problems"
import { allRules } from "@/lib/publish/registry"
import { site } from "@/lib/site"

/* The docs are files (content/docs), and nothing compiles them here: the
   build does that. What can go wrong without the build noticing is checked
   here, from the files as text: a network or a message the docs do not
   cover, a page its folder's menu leaves out, and a link to a page or a
   heading that is not there. */

const root = join(process.cwd(), "content/docs")

/** Every file under content/docs, as a path from it. */
function files(dir = root): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : [relative(root, path)]
  })
}

const pages = files().filter((file) => file.endsWith(".mdx"))
const read = (file: string) => readFileSync(join(root, file), "utf8")

/** A page's address: publish/connect/index.mdx is /docs/publish/connect. */
const address = (file: string) => {
  const path = file.replace(/\.mdx$/, "").replace(/(^|\/)index$/, "")
  return path ? `${site.docsHref}/${path}` : site.docsHref
}

/** The id a heading is given, the way the build's slugger makes it. */
const slug = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s/g, "-")

const headings = (file: string) => [...read(file).matchAll(/^#{2,4} (.+)$/gm)].map((match) => slug(match[1]))

describe("the docs about connecting", () => {
  it("have a page and a line for every network", () => {
    const menu = JSON.parse(read("publish/connect/meta.json")).pages as string[]
    for (const rules of allRules) {
      expect(pages, `${rules.name} has no page`).toContain(`publish/connect/${rules.id}.mdx`)
      expect(menu, `${rules.name} is not in the menu`).toContain(rules.id)
      expect(connects[rules.id], `${rules.name} has no line in components/docs/networks.ts`).toBeTruthy()
    }
    expect(Object.keys(connects).sort()).toEqual(allRules.map((rules) => rules.id).sort())
    expect(address("publish/connect/index.mdx")).toBe(DOCS_CONNECT_PATH)
  })

  it("explain every message the Accounts page can show", () => {
    const troubleshooting = read("publish/connect/troubleshooting.mdx")
    for (const code of Object.keys(connectProblems)) {
      expect(troubleshooting, `no section for "${code}"`).toContain(`<Message code="${code}"`)
    }
  })

  it("only draw messages the studio has", () => {
    for (const page of pages) {
      for (const [, code] of read(page).matchAll(/<Message code="([^"]+)"/g)) {
        expect(Object.keys(connectProblems), `${page} draws "${code}"`).toContain(code)
      }
    }
  })
})

describe("the docs' menus", () => {
  const folders = files().filter((file) => file.endsWith("meta.json"))

  it("list every page in its folder, and nothing that is not there", () => {
    for (const meta of folders) {
      const folder = meta.replace(/\/?meta\.json$/, "")
      const listed = JSON.parse(read(meta)).pages as string[]
      const present = readdirSync(join(root, folder))
        .filter((name) => name !== "meta.json")
        .map((name) => name.replace(/\.mdx$/, ""))
      expect(listed.toSorted(), `content/docs/${meta}`).toEqual(present.toSorted())
    }
  })

  it("exist for every folder", () => {
    for (const page of pages) {
      const folder = page.includes("/") ? page.slice(0, page.lastIndexOf("/")) : ""
      expect(existsSync(join(root, folder, "meta.json")), `content/docs/${folder} has no meta.json`).toBe(true)
    }
  })
})

describe("links in the docs", () => {
  const byAddress = new Map(pages.map((page) => [address(page), page]))

  it("lead to pages and headings that exist", () => {
    for (const page of pages) {
      const links = [...read(page).matchAll(/(?:\]\(|href=")(\/docs[^)"\s]*)/g)].map((match) => match[1])
      for (const link of links) {
        const [path, anchor] = link.split("#")
        const target = byAddress.get(path)
        expect(target, `${page} links to ${link}`).toBeDefined()
        if (anchor && target) expect(headings(target), `${page} links to ${link}`).toContain(anchor)
      }
    }
  })

  it("give every page a title and a description", () => {
    for (const page of pages) {
      const front = read(page).match(/^---\n([\s\S]*?)\n---/)?.[1] ?? ""
      expect(front, `${page} has no title`).toMatch(/^title: .+$/m)
      expect(front, `${page} has no description`).toMatch(/^description: .+$/m)
    }
  })
})
