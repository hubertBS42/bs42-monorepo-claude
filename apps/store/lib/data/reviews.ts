import "server-only"

import { unstable_cache } from "next/cache"
import { prisma } from "@workspace/db"
import { ReviewStatus } from "@workspace/db/enums"
import { cached } from "@/lib/cache"

// A product's published reviews, as its page shows them. Cached like the rest of the storefront (lib/cache.ts); the
// author's own account pages read theirs straight from the database.

export const REVIEW_SORTS = ["newest", "highest", "lowest"] as const
export type ReviewSort = (typeof REVIEW_SORTS)[number]
export const REVIEW_SORT_LABELS: Record<ReviewSort, string> = { newest: "Newest", highest: "Highest rated", lowest: "Lowest rated" }

export const REVIEWS_PAGE_SIZE = 10

// "Kwame Mensah" shows as "Kwame M.": enough to be a person, not enough to find them
export function reviewerName(name: string | null) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return "Customer"
  return parts.length === 1 ? parts[0]! : `${parts[0]} ${parts.at(-1)![0]!.toUpperCase()}.`
}

// Every published review and the ratings Product keeps, cached in one piece (lib/cache.ts) rather than per product
// and page: a crawler going from product to product would otherwise wake the database on each
const loadPublishedReviews = unstable_cache(
  async () => {
    const [reviews, products] = await Promise.all([
      prisma.review.findMany({
        where: { status: ReviewStatus.PUBLISHED },
        orderBy: { createdAt: "desc" },
        select: { id: true, productId: true, rating: true, title: true, body: true, variantLabel: true, createdAt: true, user: { select: { name: true } } },
      }),
      prisma.product.findMany({ where: { numReviews: { gt: 0 } }, select: { id: true, rating: true, numReviews: true } }),
    ])
    return {
      reviews: reviews.map(({ user, createdAt, ...review }) => ({ ...review, author: reviewerName(user.name), createdAt: createdAt.toISOString() })),
      ratings: Object.fromEntries(products.map((product) => [product.id, { average: product.rating.toFixed(1), count: product.numReviews }])),
    }
  },
  ["store-reviews"],
  cached
)

// Newest first, as loaded; the others by rating, then newest
const SORTERS: Record<ReviewSort, (a: { rating: number; createdAt: string }, b: { rating: number; createdAt: string }) => number> = {
  newest: () => 0,
  highest: (a, b) => b.rating - a.rating,
  lowest: (a, b) => a.rating - b.rating,
}

// The average and count, as Product keeps them, and how many reviews gave each rating, 5 down to 1
export async function getReviewSummary(productId: string) {
  const { reviews, ratings } = await loadPublishedReviews()
  const counts = new Map<number, number>()
  for (const review of reviews) if (review.productId === productId) counts.set(review.rating, (counts.get(review.rating) ?? 0) + 1)
  const { average, count } = ratings[productId] ?? { average: (0).toFixed(1), count: 0 }
  return { average, count, breakdown: [5, 4, 3, 2, 1].map((rating) => ({ rating, count: counts.get(rating) ?? 0 })) }
}

export type ReviewSummary = Awaited<ReturnType<typeof getReviewSummary>>

export async function getProductReviews(productId: string, sort: ReviewSort, page: number) {
  const all = (await loadPublishedReviews()).reviews.filter((review) => review.productId === productId)
  const pageCount = Math.max(1, Math.ceil(all.length / REVIEWS_PAGE_SIZE))
  const current = Math.min(Math.max(1, page), pageCount)
  // Array sort is stable, so equal ratings stay newest first
  const reviews = [...all]
    .sort(SORTERS[sort])
    .slice((current - 1) * REVIEWS_PAGE_SIZE, current * REVIEWS_PAGE_SIZE)
    .map(({ productId: _productId, ...review }) => review)
  return { total: all.length, page: current, pageCount, reviews }
}

export type ProductReview = Awaited<ReturnType<typeof getProductReviews>>["reviews"][number]

// The signed-in customer's own reviews, hidden ones included (with the reason), newest first
export async function getAccountReviews(userId: string) {
  return prisma.review.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      rating: true,
      title: true,
      body: true,
      variantLabel: true,
      status: true,
      hiddenReason: true,
      createdAt: true,
      product: { select: { id: true, name: true, slug: true, images: true } },
    },
  })
}
