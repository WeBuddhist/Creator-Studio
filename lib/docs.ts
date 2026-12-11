import { loader } from "fumadocs-core/source"
import type { Node } from "fumadocs-core/page-tree"
import { defineDocs } from "fumadocs-mdx/macro"

import { site } from "@/lib/site"

/* The docs: the MDX files under content/docs, shown under /docs.

   A page is a file, and its address is its path: content/docs/publish/
   connect/instagram.mdx is /docs/publish/connect/instagram. A folder's
   meta.json names it and puts its pages in order; a page it does not list
   is not in the menu. Adding a page is one file and one line in its
   folder's meta.json. Nothing here is fetched: the pages are compiled into
   the build (the plugin in next.config.ts) and prerendered.

   The call below is rewritten by that plugin, which is why it is a
   top-level constant with its options written out in place. */
const docs = defineDocs({
  dir: "content/docs",
  docs: {
    // Every page is in the build, so a page's text is there when it is asked for.
    async: false,
  },
})

export const DOCS_PATH = site.docsHref

export const source = loader({ baseUrl: DOCS_PATH, source: docs.toFumadocsSource() })

/** The menu, as plain data a client component can be handed. A node with
    children is a folder; its `href` is the folder's own page, where it has one. */
export type DocsNavNode = { title: string; href?: string; children?: DocsNavNode[] }

const text = (name: unknown) => (typeof name === "string" ? name : "")

function toNav(node: Node): DocsNavNode | null {
  if (node.type === "separator") return null
  if (node.type === "page") {
    return { title: text(node.name), href: node.url }
  }
  // A folder's own page is its index.mdx. A meta.json that lists "index"
  // leaves it among the children, so it is looked for there too.
  const own =
    node.index ?? node.children.find((child) => child.type === "page" && /(^|\/)index\.mdx$/.test(source.getNodePage(child)?.path ?? ""))
  return {
    title: text(node.name),
    href: own?.type === "page" ? own.url : undefined,
    children: node.children.map(toNav).filter((child) => child !== null),
  }
}

export function docsNav(): DocsNavNode[] {
  return source
    .getPageTree()
    .children.map(toNav)
    .filter((node) => node !== null)
}

/** The folders a page is in, outermost first, for its breadcrumb. A folder
    is left out of its own page's trail. */
export function docsTrail(url: string): DocsNavNode[] {
  const walk = (nodes: DocsNavNode[], above: DocsNavNode[]): DocsNavNode[] | null => {
    for (const node of nodes) {
      if (node.href === url) return above
      const found = node.children ? walk(node.children, [...above, node]) : null
      if (found) return found
    }
    return null
  }
  return walk(docsNav(), []) ?? []
}
