// Everything the storefront caches carries one tag. The console and the store's own writes empty it
// (@workspace/commerce/storefront-refresh, app/api/storefront-cache), so entries can live a day: crawlers then read
// the cache, not the database, which can sleep (Neon's free plan counts the hours it's awake).
export const STOREFRONT_CACHE_TAG = "storefront"

export const CACHE_SECONDS = 86_400

export const cached = { revalidate: CACHE_SECONDS, tags: [STOREFRONT_CACHE_TAG] }
