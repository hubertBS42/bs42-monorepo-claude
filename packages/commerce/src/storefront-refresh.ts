import "server-only"

import { createHmac, timingSafeEqual } from "node:crypto"
import { authURLs } from "@workspace/auth/constants"
import { onStorefrontDataChange } from "@workspace/db"

// The storefront keeps what it shows cached for a day; a write to the tables behind it (storefront-changes.ts in
// @workspace/db) asks it to drop the cache, through its STOREFRONT_REFRESH_PATH route. Both apps call
// passStorefrontChangesOn once, from instrumentation.ts.

export const STOREFRONT_REFRESH_PATH = "/api/storefront-cache"

// Signed with the auth secret both apps share, so nobody else can empty the cache
function refreshToken() {
  const secret = process.env.BETTER_AUTH_SECRET
  if (!secret) throw new Error("BETTER_AUTH_SECRET is required")
  return createHmac("sha256", secret).update("storefront-refresh").digest("base64url")
}

export function isStorefrontRefreshRequest(authorization: string | null) {
  const expected = `Bearer ${refreshToken()}`
  return !!authorization && authorization.length === expected.length && timingSafeEqual(Buffer.from(authorization), Buffer.from(expected))
}

// A write inside a transaction is reported before it commits, so the storefront is asked soon after the last write,
// for quick edits, and again once any transaction holding it must have ended (they time out at 30 seconds).
const QUICK_MS = 3_000
const SURE_MS = 35_000

function askStorefront() {
  fetch(new URL(STOREFRONT_REFRESH_PATH, authURLs.store), { method: "POST", headers: { authorization: `Bearer ${refreshToken()}` } }).catch((error) =>
    console.error("Couldn't refresh the storefront's cache", error)
  )
}

export function passStorefrontChangesOn() {
  let quick: ReturnType<typeof setTimeout> | undefined
  let sure: ReturnType<typeof setTimeout> | undefined
  onStorefrontDataChange(() => {
    clearTimeout(quick)
    clearTimeout(sure)
    quick = setTimeout(askStorefront, QUICK_MS)
    sure = setTimeout(askStorefront, SURE_MS)
  })
}
