// Once per server: writes the storefront shows ask it to drop its cache (@workspace/commerce/storefront-refresh)
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { passStorefrontChangesOn } = await import("@workspace/commerce/storefront-refresh")
    passStorefrontChangesOn()
  }
}
