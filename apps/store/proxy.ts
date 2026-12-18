import { NextResponse, type NextRequest } from "next/server"

import { isBlockedBot, isScannerPath } from "@/lib/bot-rules"

// Turns away unwanted crawlers and scanners before a page is rendered, so they never reach the database (and let it
// sleep: robots.txt asks the same, but Meta's AI crawler ignored it). Reads only the request.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  // robots.txt stays readable, so polite crawlers learn they're not wanted
  if (pathname === "/robots.txt") return NextResponse.next()
  if (isScannerPath(pathname)) return new NextResponse("Not found", { status: 404 })
  if (isBlockedBot(request.headers.get("user-agent"))) return new NextResponse("Forbidden", { status: 403 })
  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|images/).*)"],
}
