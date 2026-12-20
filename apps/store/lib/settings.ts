import "server-only"

import { unstable_cache } from "next/cache"
import { getPricingContext } from "@workspace/commerce/exchange-rates"
import { loadInstallationAreas } from "@workspace/commerce/installation"
import { prisma, readAppSettings, resolveStoreName } from "@workspace/db"
import { cached } from "@/lib/cache"

// The storefront's own caches, emptied when the console saves settings or a rate (lib/cache.ts)
export const getAppSettings = unstable_cache(readAppSettings, ["store-app-settings"], cached)

export async function getStoreName() {
  return resolveStoreName(await getAppSettings())
}

// What shown prices need: the GHS rate and the tax rate (null when tax is off), as strings so they can be cached. Null
// when there's no rate recent enough to sell at; the storefront then shows no prices, as an order would be refused.
export interface ShelfPricing {
  exchangeRate: string
  taxRate: string | null
}

export const getShelfPricing = unstable_cache(
  async (): Promise<ShelfPricing | null> => {
    const context = await getPricingContext()
    return context && { exchangeRate: context.rate.rate, taxRate: context.tax?.rate.toString() ?? null }
  },
  ["store-shelf-pricing"],
  cached
)

// The free-delivery threshold (GHS), for the product page's delivery note; null when every order pays the fee
export const getFreeDeliveryFrom = unstable_cache(
  async () => {
    const settings = await prisma.deliverySettings.findUnique({ where: { id: "singleton" }, select: { freeDeliveryFromGhs: true } })
    return settings?.freeDeliveryFromGhs?.toFixed(2) ?? null
  },
  ["store-free-delivery-from"],
  cached
)

// Where installers work, for the product page and checkout's notes. Checkout checks the address against the database.
export const getInstallationAreas = unstable_cache(() => loadInstallationAreas(prisma), ["store-installation-areas"], cached)

// The Terms and Privacy pages the platform writes in the console's Settings, with when each last changed (a string, so
// it can be cached). A page without text is null: it 404s, and nothing links to it.
export interface LegalPage {
  content: string
  updatedAt: string
}

export interface LegalPages {
  terms: LegalPage | null
  privacy: LegalPage | null
}

export const getLegalPages = unstable_cache(
  async (): Promise<LegalPages> => {
    const row = await prisma.legalPages.findUnique({ where: { id: "singleton" } })
    // Only what's published: a draft is the console's until then
    const page = (published: boolean | undefined, content: string | null | undefined, updatedAt: Date | null | undefined) =>
      published && content && updatedAt ? { content, updatedAt: updatedAt.toISOString() } : null
    return { terms: page(row?.termsPublished, row?.termsOfService, row?.termsUpdatedAt), privacy: page(row?.privacyPublished, row?.privacyPolicy, row?.privacyUpdatedAt) }
  },
  ["store-legal-pages"],
  cached
)
