import type { MetadataRoute } from "next"

import { legal, site } from "@/lib/site"

/* The pages a search engine may list: the home page and the policies.
   Signing in and the studio are left out; app/robots.ts turns crawlers away
   from them and their pages say noindex. Nothing here changes between
   builds, so the file is made once. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: site.url, changeFrequency: "weekly", priority: 1 },
    ...legal.pages.map((page) => ({
      url: `${site.url}${page.href}`,
      changeFrequency: "monthly" as const,
      priority: 0.3,
    })),
  ]
}
