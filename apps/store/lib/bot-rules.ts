// Crawlers that bring the shop nothing (AI training, SEO tools, foreign search engines) but crawl it around the clock,
// keeping the database awake (2026-12-18's request logs: Meta's two crawlers alone made a quarter of all requests,
// mostly at night). Search engines customers use (Google, Bing), link previews (facebookexternalhit, WhatsApp) and
// OpenAI's search bot are left alone. Each name is matched anywhere in the user agent, ignoring case.
export const BLOCKED_BOTS = [
  "meta-externalagent",
  "meta-webindexer",
  "Bytespider",
  "Baiduspider",
  "Amazonbot",
  "GPTBot",
  "ClaudeBot",
  "anthropic-ai",
  "CCBot",
  "AhrefsBot",
  "SemrushBot",
  "SERankingBacklinksBot",
  "MJ12bot",
  "DotBot",
  "DataForSeoBot",
  "BLEXBot",
  "Barkrowler",
  "PetalBot",
  "YandexBot",
  "RiverBot",
  "ShapBot",
  "HaloBot",
  "ImagesiftBot",
  "Timpibot",
  "AteveSearch",
] as const

const blockedBotPattern = new RegExp(BLOCKED_BOTS.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "i")

export const isBlockedBot = (userAgent: string | null) => !!userAgent && blockedBotPattern.test(userAgent)

// What vulnerability scanners probe for: files and admin pages of other stacks. The store has none of them, so they get
// a plain 404 before any page (and its database reads) is rendered.
const scannerPathPattern =
  /^\/(?:\.(?!well-known\/)[^/]*|wp-[^/]*|wordpress|admin|administrator|phpmyadmin|pma|cgi-bin|server-status|vendor|debug|_profiler|ipfs|xmlrpc\.php)(?:\/|$)|\/wp-(?:includes|content|admin)\/|\/id_(?:rsa|dsa|ecdsa|ed25519)|\.(?:php\d?|asp|aspx|jsp|cgi|env|ini|sql|bak|old|yml|yaml|key|pem|db|sqlite|inc|log)$/i

export const isScannerPath = (pathname: string) => scannerPathPattern.test(pathname)
