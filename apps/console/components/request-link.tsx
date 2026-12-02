import { ExternalLink } from "lucide-react"
import { siteName } from "@workspace/utils/text"

// A link someone typed in (a product request's shop page), shown as the site's name: shop addresses carry long
// tracking parameters. The whole address is in its tooltip.
export default function RequestLink({ href }: { href: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" title={href} className="inline-flex items-center gap-1 font-medium underline underline-offset-4">
      {siteName(href)}
      <ExternalLink className="size-3.5" aria-hidden />
    </a>
  )
}
