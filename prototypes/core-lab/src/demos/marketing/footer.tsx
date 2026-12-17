// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.

import { showSection } from "./sections"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ZapIcon } from "lucide-react"

const navigation = [
  {
    title: "Product",
    links: [
      { label: "Features", target: "benefits" },
      { label: "Pricing", target: "pricing" },
      { label: "Demo", target: "hero" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About us", target: "metrics" },
      { label: "Blog", target: "insights" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "FAQs", target: "faq" },
      { label: "Newsletter", target: "newsletter" },
    ],
  },
  {
    title: "Customers",
    links: [{ label: "Testimonials", target: "testimonials" }],
  },
]
export function Footer() {
  return (
    <footer
      className="w-full bg-background py-12 @4xl:py-20"
      aria-label="Website footer"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 @4xl:gap-9 @4xl:px-8">
        {/* Navigation */}
        <nav
          className="grid gap-12 @2xl:grid-cols-2 @4xl:grid-cols-4 @4xl:gap-9"
          aria-label="Footer navigation"
        >
          {navigation.map((section) => (
            <div key={section.title} className="flex flex-col gap-2.5">
              <h3 className="text-sm font-medium text-muted-foreground">
                {section.title}
              </h3>
              <ul className="flex flex-col gap-3">
                {section.links.map((link) => (
                  <li key={link.label} className="text-base">
                    <Button
                      variant="link"
                      onClick={() => showSection(link.target)}
                    >
                      {link.label}
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <Separator aria-hidden="true" />

        {/* Logo, social links, and copyright */}
        <div className="flex flex-col gap-9 @2xl:flex-row @2xl:items-center @2xl:justify-between">
          <Button
            variant="ghost"
            onClick={() => showSection("home")}
            aria-label="Acme Inc. home"
            className="flex shrink-0 items-center gap-1"
          >
            <ZapIcon data-icon="inline-start" />
            <span className="text-sm font-medium whitespace-nowrap text-primary">
              Acme Inc.
            </span>
          </Button>

          <div className="flex flex-col gap-4 @2xl:flex-row @2xl:items-center">
            <p className="text-sm text-muted-foreground">
              &copy; Copyright Acme Inc. 2025. All right reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}
