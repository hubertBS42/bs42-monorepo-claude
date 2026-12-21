import "server-only"

import { unstable_cache } from "next/cache"
import { prisma } from "@workspace/db"
import { cached } from "@/lib/cache"

// The product's "pairs well with" list: its own if it has one, else the nearest category's up the tree (categoryIds,
// nearest first) that has one. Ids only, in the list's order; the page loads their cards, which leaves out what isn't
// on sale. Cached like the rest of the storefront (lib/cache.ts).
// Every "pairs well with" list, cached in one piece (lib/cache.ts), in the lists' order
const loadPairings = unstable_cache(
  () =>
    prisma.productPairing.findMany({
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: { productId: true, categoryId: true, pairedProductId: true },
    }),
  ["store-pairings-all"],
  cached
)

export async function getPairedProductIds(productId: string, categoryIds: string[]): Promise<string[]> {
  const rows = await loadPairings()
  const own = rows.filter((row) => row.productId === productId)
  const list = own.length ? own : (categoryIds.map((id) => rows.filter((row) => row.categoryId === id)).find((category) => category.length) ?? [])
  return list.map((row) => row.pairedProductId).filter((id) => id !== productId)
}
