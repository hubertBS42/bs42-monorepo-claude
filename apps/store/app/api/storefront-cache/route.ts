import { revalidateTag } from "next/cache"
import { isStorefrontRefreshRequest } from "@workspace/commerce/storefront-refresh"

import { STOREFRONT_CACHE_TAG } from "@/lib/cache"

// Something the storefront shows changed: drop every cached entry and page, so the next visitor gets fresh ones
export async function POST(request: Request) {
  if (!isStorefrontRefreshRequest(request.headers.get("authorization"))) return new Response("Forbidden", { status: 403 })
  revalidateTag(STOREFRONT_CACHE_TAG, { expire: 0 })
  return new Response(null, { status: 204 })
}
