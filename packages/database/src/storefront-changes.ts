// The storefront caches what it shows (products, listings, prices, settings) for a day, so crawlers don't keep the
// database awake. Writes to the tables behind it are reported here, and each app passes them on to the storefront
// (`onStorefrontDataChange`, registered in the apps' instrumentation.ts), which then drops its cache. Scripts register
// nothing: after one changes the catalogue, the storefront catches up when its cache expires.

const STOREFRONT_MODELS = new Set([
  "AppSettings",
  "DeliverySettings",
  "DeliveryRate",
  "InstallationSettings",
  "InstallationArea",
  "LegalPages",
  "BlogPost",
  "ExchangeRate",
  "Brand",
  "Category",
  "CategorySpec",
  "CategorySpecOption",
  "Product",
  "ProductSpecValue",
  "ProductDocument",
  "ProductPairing",
  "VariantOption",
  "VariantOptionValue",
  "ProductVariant",
  "ProductVariantValue",
  "StoreListing",
  "StoreListingVariant",
  // Open purchase orders give the "Due w/c" lines
  "PurchaseOrder",
  "PurchaseOrderItem",
  "Review",
  // A suspended store's listings leave the storefront
  "Organization",
  "PickupLocation",
  "PickupSupplier",
  "BranchMembership",
])

const WRITES = new Set(["create", "createMany", "createManyAndReturn", "update", "updateMany", "updateManyAndReturn", "upsert", "delete", "deleteMany"])

export const isStorefrontWrite = (model: string | undefined, operation: string) => !!model && STOREFRONT_MODELS.has(model) && WRITES.has(operation)

type Listener = () => void

// On globalThis, like the client itself, so a reloaded module in development keeps the apps' listeners
const globalForListeners = globalThis as unknown as { storefrontChangeListeners?: Set<Listener> }
const listeners = (globalForListeners.storefrontChangeListeners ??= new Set())

export function onStorefrontDataChange(listener: Listener) {
  listeners.add(listener)
}

// Called as a write's query returns, which inside a transaction is before it commits: listeners wait before acting
export function reportStorefrontChange() {
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // A listener never fails the write
    }
  }
}
