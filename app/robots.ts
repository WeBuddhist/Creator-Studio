import type { MetadataRoute } from "next"

import { site } from "@/lib/site"

/* What crawlers may read. The home page and the policies are for everyone;
   the studio and sign-in are someone's own, and /api answers only to the
   studio. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/studio", "/login", "/api/"] },
    sitemap: `${site.url}/sitemap.xml`,
  }
}
