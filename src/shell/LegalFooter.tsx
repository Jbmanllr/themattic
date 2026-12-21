import { Fragment } from "react"
import { cn } from "cn"

export const REPO_URL = "https://github.com/Jbmanllr/themattic"
export const DOCS_URL = `${REPO_URL}/tree/main/docs`
export const CORE_QUICK_START_URL = `${REPO_URL}/blob/main/docs/quick-starts/core.md`

export const ABOUT_LINKS = [
  { href: DOCS_URL, label: "Documentation", shortLabel: "Docs" },
  { href: REPO_URL, label: "GitHub", shortLabel: "GitHub" },
  {
    href: "/NOTICE",
    label: "Licenses & Notices",
    shortLabel: "Licenses & Notices",
  },
  {
    href: "/dependencies.md",
    label: "Dependencies",
    shortLabel: "Dependencies",
  },
] as const

export function LegalFooter({ className }: { className?: string }) {
  return (
    <footer className={cn("studio-legal-footer", className)}>
      {ABOUT_LINKS.map((link, index) => (
        <Fragment key={link.href}>
          {index > 0 && <span aria-hidden="true">·</span>}
          <a href={link.href} target="_blank" rel="noopener noreferrer">
            {link.shortLabel}
          </a>
        </Fragment>
      ))}
    </footer>
  )
}
