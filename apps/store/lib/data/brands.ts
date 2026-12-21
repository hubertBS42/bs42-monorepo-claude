import "server-only"

import { unstable_cache } from "next/cache"
import { prisma } from "@workspace/db"
import { Status } from "@workspace/db/enums"
import { cached } from "@/lib/cache"

// Every published brand, cached in one piece (lib/cache.ts)
const loadBrands = unstable_cache(
  () =>
    prisma.brand.findMany({
      where: { status: Status.PUBLISHED },
      select: { id: true, name: true, slug: true, logo: true, description: true, website: true },
    }),
  ["store-brands"],
  cached
)

// A published brand by its slug, or null
export async function getBrand(slug: string) {
  return (await loadBrands()).find((brand) => brand.slug === slug) ?? null
}
