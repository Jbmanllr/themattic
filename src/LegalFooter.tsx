import { cn } from "cn"

export const LEGAL_LINKS = [
  { href: "/NOTICE", label: "Licenses & Notices" },
  { href: "/dependencies.md", label: "Dependencies" },
] as const

export function LegalFooter({ className }: { className?: string }) {
  return (
    <footer className={cn("studio-legal-footer", className)}>
      <a href={LEGAL_LINKS[0].href} target="_blank" rel="noopener noreferrer">
        {LEGAL_LINKS[0].label}
      </a>
      <span aria-hidden="true">·</span>
      <a href={LEGAL_LINKS[1].href} target="_blank" rel="noopener noreferrer">
        {LEGAL_LINKS[1].label}
      </a>
    </footer>
  )
}
