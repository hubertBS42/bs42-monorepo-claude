import "server-only"

import { unstable_cache } from "next/cache"
import { installationFee, loadCategoryFees } from "@workspace/commerce/installation"
import { InstallationOption } from "@workspace/db/enums"
import { prisma } from "@workspace/db"
import type { Prisma } from "@workspace/db/client"
import { cached } from "@/lib/cache"
import { loadProductCards } from "@/lib/data/product-cards"

const detailsSelect = {
  description: true,
  images: true,
  sku: true,
  barcode: true,
  weight: true,
  dimensions: true,
  categoryId: true,
  installation: true,
  installationFeeGhs: true,
  documents: { orderBy: { name: "asc" }, select: { id: true, name: true, url: true } },
  variants: { select: { id: true, sku: true, barcode: true, images: true, weight: true, dimensions: true } },
} satisfies Prisma.ProductSelect

type DetailsRow = Prisma.ProductGetPayload<{ select: typeof detailsSelect }>

const facts = (row: { sku: string | null; barcode: string | null; weight: { toString(): string } | null; dimensions: string | null }) => ({
  sku: row.sku,
  barcode: row.barcode,
  weightKg: row.weight?.toString() ?? null,
  dimensions: row.dimensions,
})

function toDetails(product: DetailsRow, categoryFees: Awaited<ReturnType<typeof loadCategoryFees>>) {
  const fee = product.installation === InstallationOption.NONE ? null : installationFee(product, categoryFees)
  return {
    description: product.description,
    // Installing one unit, in GHS before tax; null when it isn't offered
    installationFeeGhs: fee?.toFixed(2) ?? null,
    images: product.images,
    documents: product.documents,
    facts: facts(product),
    variants: Object.fromEntries(product.variants.map((variant) => [variant.id, { images: variant.images, ...facts(variant) }])),
  }
}

export type ProductDetails = ReturnType<typeof toDetails>

// Every product on sale's details, cached in one piece like the catalogue (lib/data/product-cards.ts), so a crawler
// going from product to product reads the cache
const loadAllDetails = unstable_cache(
  async (): Promise<Record<string, ProductDetails>> => {
    const ids = (await loadProductCards({ all: true })).map((card) => card.id)
    const [products, categoryFees] = await Promise.all([prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true, ...detailsSelect } }), loadCategoryFees(prisma)])
    return Object.fromEntries(products.map((product) => [product.id, toDetails(product, categoryFees)]))
  },
  ["store-product-details-all"],
  cached
)

// What only the product page shows, beyond its card (lib/data/product-cards.ts, which decides whether customers can
// see it at all). Variants are keyed by id, for the variant the page has picked.
export async function getProductDetails(productId: string): Promise<ProductDetails> {
  const details = (await loadAllDetails())[productId]
  if (details) return details
  // Only a product that went on sale since the cache was filled, before its refresh arrived
  const [product, categoryFees] = await Promise.all([prisma.product.findUniqueOrThrow({ where: { id: productId }, select: detailsSelect }), loadCategoryFees(prisma)])
  return toDetails(product, categoryFees)
}

// The description's opening lines, for the buy box's overview: each paragraph, heading or list item (and each line of
// one broken with Shift+Enter) as a line, as many as fit `maxLength` characters, at most `maxLines`. `more` when the
// description goes on.
export function summaryLines(richText: string | null, maxLength = 280, maxLines = 4): { lines: string[]; more: boolean } | null {
  if (!richText) return null
  const lines: string[] = []
  let current = ""
  const endLine = () => {
    const line = current.replace(/\s+/g, " ").trim()
    if (line) lines.push(line)
    current = ""
  }
  const walk = (node: unknown) => {
    if (typeof node !== "object" || node === null) return
    const { type, text, content } = node as { type?: unknown; text?: unknown; content?: unknown }
    if (type === "hardBreak") return endLine()
    if (typeof text === "string") current += text
    if (Array.isArray(content)) for (const child of content) walk(child)
    if (type === "paragraph" || type === "heading") endLine()
  }
  try {
    walk(JSON.parse(richText))
  } catch {
    return null
  }
  endLine()
  if (lines.length === 0) return null

  const shown: string[] = []
  let length = 0
  for (const line of lines.slice(0, maxLines)) {
    if (length + line.length > maxLength) {
      // The first line alone is too long: cut it, rather than show nothing
      if (shown.length === 0) shown.push(`${line.slice(0, maxLength - 1).trimEnd()}…`)
      break
    }
    shown.push(line)
    length += line.length
  }
  return { lines: shown, more: shown.length < lines.length || shown.at(-1)!.endsWith("…") }
}

// The description's text, for the page's meta description
export function plainText(richText: string | null, maxLength = 160) {
  if (!richText) return null
  const parts: string[] = []
  const walk = (node: unknown) => {
    if (typeof node !== "object" || node === null) return
    const { text, content } = node as { text?: unknown; content?: unknown }
    if (typeof text === "string") parts.push(text)
    if (Array.isArray(content)) for (const child of content) walk(child)
  }
  try {
    walk(JSON.parse(richText))
  } catch {
    return null
  }
  const text = parts.join(" ").replace(/\s+/g, " ").trim()
  return text.length > maxLength ? `${text.slice(0, maxLength - 1).trimEnd()}…` : text || null
}
