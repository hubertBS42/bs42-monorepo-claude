export function capitalizeWord(value: string): string {
  const [firstLetter, ...remainingLetters] = value
  if (!firstLetter) return ""

  return `${firstLetter.toUpperCase()}${remainingLetters.join("").toLowerCase()}`
}

// A web address shown as its site's name ("alibaba.com"), for links people type in: shop addresses carry long
// tracking parameters. Anything that isn't an address comes back as it is.
export function siteName(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return url
  }
}
