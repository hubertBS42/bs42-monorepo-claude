import type { MetadataRoute } from "next"

import { BLOCKED_BOTS } from "@/lib/bot-rules"
import { siteUrl } from "@/lib/structured-data"

// Made again as the app runs, so the sitemap's address is the running app's STORE_AUTH_URL, not the build's
export const revalidate = 86400

// Category and brand pages with a query (filters, sorting, later pages) stay out of crawlers' way: the filters are
// links, so every combination is an address, and each already names its plain page as canonical. Products reach
// search engines through the sitemap. Next's in-app page data (`_rsc`), search results and the API aren't pages.
// The bots in BLOCKED_BOTS are turned away by proxy.ts too, for those that ignore this file.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: [...BLOCKED_BOTS], disallow: "/" },
      { userAgent: "*", allow: "/", disallow: ["/c/*?", "/b/*?", "/*?_rsc=", "/*&_rsc=", "/search", "/api/"] },
    ],
    sitemap: siteUrl("/sitemap.xml"),
  }
}
